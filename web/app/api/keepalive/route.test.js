import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GET } from './route';

// Integration tests against the real Neo4j instance in .env.local, plus
// environment manipulation for the refusal paths. The point of the endpoint is
// that it touches the *live* database, so the happy path is deliberately not
// mocked. The configured-but-unreachable branch is covered at the seam instead
// — see `readLiveOnly` in lib/dataSource.test.js — because this route caches a
// driver singleton and cannot be pointed at a dead address mid-suite.

const SECRET = 'test-cron-secret';
const ENV_KEYS = ['CRON_SECRET', 'NEO4J_URI'];

function restoreEnvAround() {
  let saved;
  beforeEach(() => {
    saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
    process.env.CRON_SECRET = SECRET;
  });
  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });
}

function callWith(headers = {}) {
  return GET(new Request('http://localhost/api/keepalive', { headers }));
}

const authorized = () => callWith({ authorization: `Bearer ${SECRET}` });

describe('GET /api/keepalive', () => {
  restoreEnvAround();

  it('pings the live database when the cron secret matches', async () => {
    const res = await authorized();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.source).toBe('live');
    expect(typeof body.nodes).toBe('number');
  });

  it('refuses a call with no authorization header', async () => {
    const res = await callWith();
    expect(res.status).toBe(401);
    expect((await res.json()).ok).toBe(false);
  });

  it('refuses a call carrying the wrong secret', async () => {
    const res = await callWith({ authorization: 'Bearer not-the-secret' });
    expect(res.status).toBe(401);
    expect((await res.json()).ok).toBe(false);
  });

  it('refuses a bare secret without the Bearer scheme', async () => {
    const res = await callWith({ authorization: SECRET });
    expect(res.status).toBe(401);
  });

  it('refuses every call when no secret is configured, rather than opening up', async () => {
    delete process.env.CRON_SECRET;
    expect((await authorized()).status).toBe(401);
    expect((await callWith()).status).toBe(401);
  });
});

describe('GET /api/keepalive with no database configured', () => {
  // A ping answered from the sample graph would report false success and
  // defeat the entire purpose of the endpoint.
  restoreEnvAround();
  beforeEach(() => { delete process.env.NEO4J_URI; });

  it('reports failure instead of degrading to sample', async () => {
    const res = await authorized();
    const body = await res.json();
    expect(res.status).toBe(503);
    expect(body.ok).toBe(false);
    expect(body.reason).toBe('unconfigured');
    // Explicitly null, not absent: an answer that had degraded would say
    // 'sample' here, so the assertion has to be able to fail.
    expect(body.source).toBeNull();
  });
});
