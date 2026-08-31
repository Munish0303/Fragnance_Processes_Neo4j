// What a visitor's Cypher is allowed to cost. The write-keyword guard in
// lib/cypherSafety.js blocks mutation; this bounds *reads*, which on a free
// -tier instance are the cheaper thing to get wrong — `MATCH (a),(b),(c)` on
// an 80-node graph is a million rows that hammer the database and then lock up
// the force-graph renderer drawing them.
//
// Every limit lives here, read from the environment at call time so tuning the
// deployment is one env var and a test can set a deliberately low cap rather
// than needing a genuinely huge result.

export const DEFAULT_MAX_NODES = 1500;
export const DEFAULT_MAX_RELATIONSHIPS = 4000;
export const DEFAULT_QUERY_TIMEOUT_MS = 10_000;

// A bound that was exceeded, carrying which one so the route can give it its
// own status and the UI its own message — never a generic 500, and never a
// silently truncated success pretending to be the whole answer.
export class QueryBoundsError extends Error {
  constructor(limit, message) {
    super(message);
    this.name = 'QueryBoundsError';
    this.limit = limit; // 'nodes' | 'relationships' | 'timeout'
  }
}

// Junk, zero and negatives fall back to the default: a mistyped env var must
// not silently remove a bound.
function positiveInt(raw, fallback) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

export function queryBounds() {
  return {
    maxNodes: positiveInt(process.env.QUERY_MAX_NODES, DEFAULT_MAX_NODES),
    maxRelationships: positiveInt(process.env.QUERY_MAX_RELATIONSHIPS, DEFAULT_MAX_RELATIONSHIPS),
    timeoutMs: positiveInt(process.env.QUERY_TIMEOUT_MS, DEFAULT_QUERY_TIMEOUT_MS),
  };
}

// Returns the graph unchanged, or throws. Deliberately not a truncation: a
// visitor who asked for a million rows should be told so, not handed the first
// thousand as though that were the answer.
export function enforceGraphBounds(graph, bounds = queryBounds()) {
  const nodes = graph?.nodes?.length || 0;
  const links = graph?.links?.length || 0;
  if (nodes > bounds.maxNodes) {
    throw new QueryBoundsError(
      'nodes',
      `Result too large: ${nodes} nodes exceeds the limit of ${bounds.maxNodes}.`
    );
  }
  if (links > bounds.maxRelationships) {
    throw new QueryBoundsError(
      'relationships',
      `Result too large: ${links} relationships exceeds the limit of ${bounds.maxRelationships}.`
    );
  }
  return graph;
}

// The timeout is enforced by the database itself via the transaction's
// configured timeout, so an over-long query is cancelled server-side rather
// than abandoned by a racing timer while it keeps running. That cancellation
// comes back as one of these two codes; everything else is somebody else's
// problem — a syntax error stays a bad query, a connection failure stays
// degradation (see classifyDriverError in lib/dataSource.js).
// `Terminated` is included because a transaction killed part-way through by
// its own timeout can surface as termination rather than as a timeout; without
// it the visitor would be told their query was malformed, which is exactly the
// confusion these distinct messages exist to prevent.
const TIMEOUT_CODES = new Set([
  'Neo.ClientError.Transaction.TransactionTimedOut',
  'Neo.ClientError.Transaction.TransactionTimedOutClientConfiguration',
  'Neo.ClientError.Transaction.Terminated',
  'Neo.ClientError.Transaction.TransactionTerminated',
]);

export function asQueryBoundsError(error) {
  if (error instanceof QueryBoundsError) return error;
  const code = typeof error?.code === 'string' ? error.code : '';
  if (TIMEOUT_CODES.has(code)) {
    return new QueryBoundsError('timeout', 'The query took too long and was cancelled.');
  }
  return null;
}

// One phrasing of each bound, so every route reports them identically.
const BOUND_RESPONSES = {
  nodes: { status: 413, error: 'Result too large — that query returns more nodes than this demo will draw. Add a LIMIT and try again.' },
  relationships: { status: 413, error: 'Result too large — that query returns more relationships than this demo will draw. Add a LIMIT and try again.' },
  timeout: { status: 504, error: 'Query timed out — it took too long to run. Try narrowing the pattern or adding a LIMIT.' },
};

export function boundsErrorResponse(error) {
  const { status, error: message } = BOUND_RESPONSES[error.limit];
  return { status, error: message, limit: error.limit };
}
