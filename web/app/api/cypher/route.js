import { NextResponse } from 'next/server';
import { readQuery, extractGraph } from '../../../lib/neo4j';
import { sampleCypher } from '../../../lib/sample';
import { isForbiddenCypher } from '../../../lib/cypherSafety';
import { readWithFallback, sourced } from '../../../lib/dataSource';
import {
  asQueryBoundsError,
  boundsErrorResponse,
  enforceGraphBounds,
  queryBounds,
} from '../../../lib/queryBounds';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const { query, params } = body || {};
  if (!query || !query.trim()) {
    return NextResponse.json({ error: 'query required' }, { status: 400 });
  }
  if (isForbiddenCypher(query)) {
    return NextResponse.json(
      { error: 'Only read-only queries are allowed.' },
      { status: 403 }
    );
  }

  // This is the public arbitrary-Cypher path, and also how a saved query runs,
  // so bounding it here bounds both — a seeded query with a visitor-supplied
  // parameter can return just as much as a hand-written one.
  const bounds = queryBounds();

  try {
    const result = await readWithFallback({
      // Passed straight through as driver params — never interpolated into the query text.
      live: async () => enforceGraphBounds(
        extractGraph(await readQuery(query, params || {}, { timeout: bounds.timeoutMs })),
        bounds
      ),
      // Not bounded: the fallback is a fixed 17-node graph that cannot cost
      // anything, and turning a degraded answer into a 413 would report the
      // visitor's query as the problem when the database being asleep is.
      sample: () => sampleCypher(query),
    });
    return NextResponse.json(sourced(result));
  } catch (e) {
    // A bound being hit is its own answer, with its own status and a
    // machine-readable `limit` — not a 500, and not a truncated success.
    const bound = asQueryBoundsError(e);
    if (bound) {
      const { status, error, limit } = boundsErrorResponse(bound);
      return NextResponse.json({ error, limit }, { status });
    }
    // Only request-attributable failures reach here — readWithFallback has
    // already degraded anything caused by the connection. A malformed query is
    // the user's, so it keeps its 400 rather than being answered from sample.
    return NextResponse.json({ error: String(e.message || e) }, { status: 400 });
  }
}
