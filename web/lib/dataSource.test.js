import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  attemptWrite,
  classifyDriverError,
  isConfigured,
  readLiveOnly,
  readWithFallback,
  savedQueryWritesEnabled,
  writeUnavailable,
} from './dataSource';

// Unit tests. The live function is injected, so every degradation path —
// including "Aura is paused" — is reachable without an actually-paused
// instance (spec: degradation must be verifiable in CI).

const ENV_KEYS = ['NEO4J_URI', 'NEO4J_USER', 'NEO4J_PASSWORD', 'ALLOW_SAVED_QUERY_WRITES'];
let savedEnv;

beforeEach(() => {
  savedEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
});
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
});

function configure({ uri = 'neo4j+s://x.databases.neo4j.io', user = 'neo4j', password = 'pw' } = {}) {
  if (uri === null) delete process.env.NEO4J_URI; else process.env.NEO4J_URI = uri;
  if (user === null) delete process.env.NEO4J_USER; else process.env.NEO4J_USER = user;
  if (password === null) delete process.env.NEO4J_PASSWORD; else process.env.NEO4J_PASSWORD = password;
}

// A Neo4jError as the driver actually raises it: a message plus a `code`.
function driverError(code, message = code) {
  const e = new Error(message);
  e.code = code;
  e.name = 'Neo4jError';
  return e;
}

describe('isConfigured', () => {
  it('is true only when URI, user and password are all present', () => {
    configure();
    expect(isConfigured()).toBe(true);
  });

  for (const missing of ['uri', 'user', 'password']) {
    it(`is false when ${missing} is absent`, () => {
      configure({ [missing]: null });
      expect(isConfigured()).toBe(false);
    });
  }

  it('is false when only the URI is set — the case that used to crash on first query', () => {
    configure({ user: null, password: null });
    expect(isConfigured()).toBe(false);
  });

  it('is false when nothing is set', () => {
    configure({ uri: null, user: null, password: null });
    expect(isConfigured()).toBe(false);
  });

  it('treats a blank string as absent', () => {
    configure({ password: '' });
    expect(isConfigured()).toBe(false);
  });
});

describe('classifyDriverError', () => {
  it.each([
    ['ServiceUnavailable', 'service-unavailable'],
    ['SessionExpired', 'session-expired'],
    ['Neo.ClientError.Security.Unauthorized', 'authentication-rejected'],
    ['Neo.ClientError.Security.AuthenticationRateLimit', 'authentication-rejected'],
  ])('classifies %s as infrastructure (%s)', (code, reason) => {
    expect(classifyDriverError(driverError(code))).toBe(reason);
  });

  it('classifies a refused connection', () => {
    const e = driverError('ServiceUnavailable', 'connect ECONNREFUSED 127.0.0.1:7687');
    expect(classifyDriverError(e)).toBe('connection-refused');
  });

  it('classifies a bare ECONNREFUSED system error with no driver code', () => {
    const e = new Error('connect ECONNREFUSED');
    e.code = 'ECONNREFUSED';
    expect(classifyDriverError(e)).toBe('connection-refused');
  });

  it('classifies a timed-out connection', () => {
    const e = driverError('ServiceUnavailable', 'Connection acquisition timed out in 60000 ms');
    expect(classifyDriverError(e)).toBe('connection-timeout');
  });

  it('classifies an ETIMEDOUT system error', () => {
    const e = new Error('connect ETIMEDOUT');
    e.code = 'ETIMEDOUT';
    expect(classifyDriverError(e)).toBe('connection-timeout');
  });

  it.each([
    'Neo.ClientError.Statement.SyntaxError',
    'Neo.ClientError.Statement.ParameterMissing',
    'Neo.ClientError.Schema.ConstraintValidationFailed',
    'Neo.ClientError.Statement.TypeError',
    'Neo.ClientError.Security.Forbidden',
  ])('returns null for the request-attributable error %s', (code) => {
    expect(classifyDriverError(driverError(code))).toBeNull();
  });

  it('does not mistake a transaction timeout for a connection timeout', () => {
    // The database answered — it killed the query. Degrading here would hide
    // the very error the query bounds in ticket 02 are meant to surface.
    const e = driverError(
      'Neo.ClientError.Transaction.TransactionTimedOut',
      'The transaction has been terminated: it timed out',
    );
    expect(classifyDriverError(e)).toBeNull();
  });

  it('does not read the word "timeout" in an ordinary bug as infrastructure', () => {
    expect(classifyDriverError(new Error('cannot read property timeout of undefined'))).toBeNull();
  });

  it('returns null for an ordinary error with no code', () => {
    expect(classifyDriverError(new Error('boom'))).toBeNull();
  });

  it('returns null for a non-error value', () => {
    expect(classifyDriverError(undefined)).toBeNull();
  });
});

describe('readWithFallback', () => {
  const sample = () => ({ nodes: ['sample'] });

  it('serves live data when configured and the live call succeeds', async () => {
    configure();
    const res = await readWithFallback({ live: async () => ({ nodes: ['live'] }), sample });
    expect(res).toEqual({ data: { nodes: ['live'] }, source: 'live', reason: null });
  });

  it('serves sample without calling live when unconfigured', async () => {
    configure({ password: null });
    let called = false;
    const res = await readWithFallback({ live: async () => { called = true; }, sample });
    expect(called).toBe(false);
    expect(res).toEqual({ data: { nodes: ['sample'] }, source: 'sample', reason: 'unconfigured' });
  });

  it.each([
    ['ServiceUnavailable', 'service-unavailable'],
    ['SessionExpired', 'session-expired'],
    ['Neo.ClientError.Security.Unauthorized', 'authentication-rejected'],
  ])('degrades to sample when the live call throws %s', async (code, reason) => {
    configure();
    const res = await readWithFallback({
      live: async () => { throw driverError(code); },
      sample,
    });
    expect(res).toEqual({ data: { nodes: ['sample'] }, source: 'sample', reason });
  });

  it('degrades when a paused Aura instance refuses the connection', async () => {
    configure();
    const res = await readWithFallback({
      live: async () => { throw driverError('ServiceUnavailable', 'connect ECONNREFUSED 1.2.3.4:7687'); },
      sample,
    });
    expect(res.source).toBe('sample');
    expect(res.reason).toBe('connection-refused');
  });

  it('propagates a transaction timeout rather than answering it from sample', async () => {
    configure();
    const e = driverError('Neo.ClientError.Transaction.TransactionTimedOut', 'it timed out');
    await expect(readWithFallback({
      live: async () => { throw e; },
      sample,
    })).rejects.toBe(e);
  });

  it('propagates a query error instead of masking it with sample data', async () => {
    configure();
    const e = driverError('Neo.ClientError.Statement.SyntaxError', 'Invalid input');
    await expect(readWithFallback({
      live: async () => { throw e; },
      sample,
    })).rejects.toBe(e);
  });

  it('propagates a non-driver bug in the live function', async () => {
    configure();
    await expect(readWithFallback({
      live: async () => { throw new Error('plain bug in route code'); },
      sample,
    })).rejects.toThrow('plain bug in route code');
  });
});

describe('savedQueryWritesEnabled', () => {
  afterEach(() => { delete process.env.ALLOW_SAVED_QUERY_WRITES; });

  it('is off when the flag is absent — the safe default needs no configuration', () => {
    delete process.env.ALLOW_SAVED_QUERY_WRITES;
    expect(savedQueryWritesEnabled()).toBe(false);
  });

  it.each(['true', 'TRUE', '1', 'on', 'yes', ' true '])('is on for the opt-in value %j', (flag) => {
    process.env.ALLOW_SAVED_QUERY_WRITES = flag;
    expect(savedQueryWritesEnabled()).toBe(true);
  });

  it.each(['false', '0', 'off', 'no', '', 'maybe'])('is off for %j — anything but an explicit opt-in', (flag) => {
    process.env.ALLOW_SAVED_QUERY_WRITES = flag;
    expect(savedQueryWritesEnabled()).toBe(false);
  });
});

describe('readLiveOnly', () => {
  // The keep-alive path. Injecting the live function is what makes "Aura is
  // paused" reachable here without an actually-paused instance — the endpoint
  // itself caches a driver singleton and cannot be pointed at a dead address
  // mid-suite.
  it('reports the live answer when the database responds', async () => {
    configure();
    expect(await readLiveOnly(async () => 42)).toEqual({ ok: true, data: 42, reason: null });
  });

  it('refuses without running the query when unconfigured', async () => {
    configure({ password: null });
    let called = false;
    const res = await readLiveOnly(async () => { called = true; });
    expect(res).toEqual({ ok: false, reason: 'unconfigured' });
    expect(called).toBe(false);
  });

  it('reports failure — never a sample answer — when the instance is asleep', async () => {
    configure();
    const res = await readLiveOnly(async () => { throw driverError('ServiceUnavailable'); });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('service-unavailable');
    expect(res.data).toBeUndefined();
  });

  it('reports each class of infrastructure failure by its own reason', async () => {
    configure();
    const cases = {
      SessionExpired: 'session-expired',
      'Neo.ClientError.Security.Unauthorized': 'authentication-rejected',
      ECONNREFUSED: 'connection-refused',
    };
    for (const [code, reason] of Object.entries(cases)) {
      const res = await readLiveOnly(async () => { throw driverError(code); });
      expect(res).toEqual({ ok: false, reason });
    }
  });

  it('reports a request-attributable error as query-failed rather than throwing', async () => {
    // Unlike readWithFallback there is no user query to blame and no caller to
    // rethrow to: the cron wants an outcome, so a bad ping is still a failure.
    configure();
    const res = await readLiveOnly(async () => {
      throw driverError('Neo.ClientError.Statement.SyntaxError');
    });
    expect(res).toEqual({ ok: false, reason: 'query-failed' });
  });
});

describe('attemptWrite', () => {
  // Writes are off by default, so the tests about *other* refusal reasons have
  // to turn the gate on to reach them.
  beforeEach(() => { process.env.ALLOW_SAVED_QUERY_WRITES = 'true'; });

  it('runs the write and reports ok when configured and writes are enabled', async () => {
    configure();
    const res = await attemptWrite(async () => 'written');
    expect(res).toEqual({ ok: true, data: 'written' });
  });

  it('refuses as unconfigured without calling the write', async () => {
    configure({ password: null });
    let called = false;
    const res = await attemptWrite(async () => { called = true; });
    expect(called).toBe(false);
    expect(res).toEqual({ ok: false, reason: 'unconfigured' });
  });

  it('reports the instance as unreachable rather than degrading a write', async () => {
    configure();
    const res = await attemptWrite(async () => { throw driverError('ServiceUnavailable'); });
    expect(res).toEqual({ ok: false, reason: 'service-unavailable' });
  });

  it('refuses when the gate is explicitly off, without calling the write', async () => {
    configure();
    process.env.ALLOW_SAVED_QUERY_WRITES = 'false';
    let called = false;
    const res = await attemptWrite(async () => { called = true; });
    expect(called).toBe(false);
    expect(res).toEqual({ ok: false, reason: 'writes-disabled' });
  });

  it('refuses when the gate is absent — no configuration means no writes', async () => {
    configure();
    delete process.env.ALLOW_SAVED_QUERY_WRITES;
    const res = await attemptWrite(async () => 'written');
    expect(res).toEqual({ ok: false, reason: 'writes-disabled' });
  });

  it('still refuses an unconfigured deployment when the gate is on — the gate is an extra condition', async () => {
    configure({ uri: null, user: null, password: null });
    const res = await attemptWrite(async () => 'written');
    expect(res).toEqual({ ok: false, reason: 'unconfigured' });
  });

  it('propagates a query error rather than reporting it as unavailable', async () => {
    configure();
    const e = driverError('Neo.ClientError.Schema.ConstraintValidationFailed');
    await expect(attemptWrite(async () => { throw e; })).rejects.toBe(e);
  });
});

describe('writeUnavailable', () => {
  it('maps unconfigured to the existing 400 "connect a real database" response', () => {
    const { status, error } = writeUnavailable('unconfigured');
    expect(status).toBe(400);
    expect(error).toMatch(/connect a real database/i);
  });

  it('maps writes-disabled to 403 with an explanation', () => {
    const { status, error } = writeUnavailable('writes-disabled');
    expect(status).toBe(403);
    expect(error).toMatch(/disabled/i);
  });

  it.each(['service-unavailable', 'session-expired', 'connection-refused', 'connection-timeout', 'authentication-rejected'])(
    'maps the infrastructure reason %s to 503',
    (reason) => {
      const { status, error } = writeUnavailable(reason);
      expect(status).toBe(503);
      expect(error).toMatch(/unavailable|unreachable/i);
    },
  );
});
