// The single seam deciding what backs a request: live Neo4j, or the built-in
// sample graph. Every API route reads and writes through here, so the
// live-vs-sample rule exists in exactly one place and cannot drift across the
// six routes the way it did when each carried its own `usingSample()` prologue.
//
// Two classes of failure, deliberately kept apart:
//   * infrastructure — the database could not answer at all: degrade to sample
//   * query          — the request itself was bad: propagate, because answering
//                      a malformed query from sample data would be a lie
//
// Reasons are machine-readable strings so callers (and the degraded banner)
// can distinguish "never configured" from "configured but asleep".
// Every reason string is minted here — 'unconfigured', 'writes-disabled',
// 'query-failed' and the unreachable set below — so no route invents its own.

// Infrastructure reasons. Anything in here means the live database is not
// reachable right now and the deployment is expected to recover on its own.
export const UNREACHABLE_REASONS = Object.freeze([
  'service-unavailable',
  'session-expired',
  'connection-refused',
  'connection-timeout',
  'authentication-rejected',
]);

// A live connection needs all three credentials. A half-filled environment is
// unconfigured — serve sample — never "configured" that crashes on first query.
export function isConfigured() {
  const { NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD } = process.env;
  return Boolean(NEO4J_URI && NEO4J_USER && NEO4J_PASSWORD);
}

// Saved-query writes are gated by environment, and the gate is off unless a
// deployment explicitly opts in: a public URL must not be an open write
// endpoint into the live database just because nobody set a variable. The UI
// reflects this flag, but the enforcement is here and in `attemptWrite`.
export function savedQueryWritesEnabled() {
  const flag = process.env.ALLOW_SAVED_QUERY_WRITES;
  return typeof flag === 'string' && /^(true|1|on|yes)$/i.test(flag.trim());
}

// Returns an infrastructure reason, or null when the error is attributable to
// the request rather than the connection. The one place this judgement is made.
export function classifyDriverError(error) {
  if (!error || typeof error !== 'object') return null;
  const code = typeof error.code === 'string' ? error.code : '';
  const message = typeof error.message === 'string' ? error.message : '';

  // The two codes Aura raises when it refuses our credentials.
  if (code === 'Neo.ClientError.Security.Unauthorized'
   || code === 'Neo.ClientError.Security.AuthenticationRateLimit') return 'authentication-rejected';

  // Any other `Neo.` code is the database answering and rejecting the request:
  // a syntax error, a constraint violation, a transaction timeout, a forbidden
  // operation. It reached the database, so it is not a degradation — and
  // TransactionTimedOut in particular must not be read as a connection timeout;
  // asQueryBoundsError in lib/queryBounds.js picks those out downstream, which
  // is a separate question (was a bound hit?) from the one asked here (is the
  // database reachable?).
  if (code.startsWith('Neo.')) return null;

  // Below here the database could not be reached at all. Socket-level failures
  // are checked first: they are more specific than the `ServiceUnavailable`
  // the driver wraps most of them in.
  if (code === 'ECONNREFUSED' || /ECONNREFUSED/.test(message)) return 'connection-refused';
  if (code === 'ETIMEDOUT' || /ETIMEDOUT|acquisition timed out|connection timed out/i.test(message)) {
    return 'connection-timeout';
  }
  if (code === 'ServiceUnavailable') return 'service-unavailable';
  if (code === 'SessionExpired') return 'session-expired';

  return null;
}

// Read through the seam: runs `live` when configured, falls back to `sample`
// when it isn't or when the database could not answer. Returns
// { data, source: 'live'|'sample', reason }. Rethrows request-attributable
// errors — answering a malformed query from sample data would be a lie.
export async function readWithFallback({ live, sample }) {
  if (!isConfigured()) {
    return { data: sample(), source: 'sample', reason: 'unconfigured' };
  }
  try {
    return { data: await live(), source: 'live', reason: null };
  } catch (e) {
    const reason = classifyDriverError(e);
    if (!reason) throw e;
    console.warn(`[dataSource] degraded to sample graph: ${reason}`);
    return { data: sample(), source: 'sample', reason };
  }
}

// Read that must NOT degrade. The keep-alive ping is the case this exists for:
// its whole job is to prove the live database answered, so a sample-graph
// answer would be a false success — the instance would sleep its way to
// deletion while the cron reported ok. Failure is reported as
// { ok: false, reason } rather than thrown, because the caller's job is to
// report an outcome, not to distinguish an exception from an answer. That is
// also why a query error becomes 'query-failed' here instead of propagating:
// there is no user query to blame, only a ping that did not come back.
export async function readLiveOnly(live) {
  if (!isConfigured()) return { ok: false, reason: 'unconfigured' };
  try {
    return { ok: true, data: await live(), reason: null };
  } catch (e) {
    return { ok: false, reason: classifyDriverError(e) || 'query-failed' };
  }
}

// Write through the seam. Writes never degrade — there is nothing to fall back
// to — so an unreachable database is reported as { ok: false, reason } rather
// than silently absorbed. Request-attributable errors are rethrown.
export async function attemptWrite(live) {
  if (!isConfigured()) return { ok: false, reason: 'unconfigured' };
  if (!savedQueryWritesEnabled()) return { ok: false, reason: 'writes-disabled' };
  try {
    return { ok: true, data: await live() };
  } catch (e) {
    const reason = classifyDriverError(e);
    if (!reason) throw e;
    console.warn(`[dataSource] write refused: ${reason}`);
    return { ok: false, reason };
  }
}

// Merge a readWithFallback result into a response body, so every response that
// can come from either source reports which source answered in the same shape.
export function sourced({ data, source, reason }) {
  return { ...data, source, reason };
}

// Turn an attemptWrite refusal into the status and message a route should
// return, so both saved-query routes phrase it identically.
export function writeUnavailable(reason) {
  if (reason === 'writes-disabled') {
    return { status: 403, error: 'Saving and deleting queries is disabled on this deployment.' };
  }
  if (UNREACHABLE_REASONS.includes(reason)) {
    return { status: 503, error: 'The database is currently unavailable — try again shortly.' };
  }
  return { status: 400, error: 'Connect a real database to save queries.' };
}
