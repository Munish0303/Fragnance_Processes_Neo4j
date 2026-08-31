import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { POST as runCypher } from './route';
import { POST as saveQuery } from '../saved-queries/route';
import { deleteSavedQuery } from '../../../lib/savedQueries';

function postRequest(url, body) {
  return new Request(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
}

const cypherRequest = (body) => postRequest('http://localhost/api/cypher', body);
const saveRequest = (body) => postRequest('http://localhost/api/saved-queries', body);

// Saved-query writes are gated off unless a deployment opts in, and these tests
// save fixtures. The gate itself is covered in the saved-queries route tests;
// here it is only a precondition, so set it explicitly rather than inheriting
// whatever the environment happens to hold.
const realWriteFlag = process.env.ALLOW_SAVED_QUERY_WRITES;
beforeEach(() => { process.env.ALLOW_SAVED_QUERY_WRITES = 'true'; });
afterAll(() => {
  if (realWriteFlag === undefined) delete process.env.ALLOW_SAVED_QUERY_WRITES;
  else process.env.ALLOW_SAVED_QUERY_WRITES = realWriteFlag;
});

describe('POST /api/cypher with params', () => {
  it('substitutes a params object into the query (parameterized, not interpolated)', async () => {
    const res = await runCypher(cypherRequest({
      query: 'MATCH (n) WHERE NOT n:SavedQuery RETURN n LIMIT toInteger($limit)',
      params: { limit: 3 },
    }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.nodes.length).toBe(3);
  });

  it('a different params value changes the result (proves real substitution, not a fixed query)', async () => {
    const res = await runCypher(cypherRequest({
      query: 'MATCH (n) WHERE NOT n:SavedQuery RETURN n LIMIT toInteger($limit)',
      params: { limit: 5 },
    }));
    const body = await res.json();
    expect(body.nodes.length).toBe(5);
  });

  it('still works with no params object at all (backwards compatible with ticket 01 callers)', async () => {
    const res = await runCypher(cypherRequest({ query: 'MATCH (n) WHERE NOT n:SavedQuery RETURN n LIMIT 2' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.nodes.length).toBe(2);
  });

  it('still rejects forbidden write keywords regardless of params', async () => {
    const res = await runCypher(cypherRequest({ query: 'CREATE (n) RETURN n', params: {} }));
    expect(res.status).toBe(403);
  });
});

describe('full round trip: save a parameterized query, then run it with values', () => {
  const createdIds = [];
  afterEach(async () => {
    while (createdIds.length) await deleteSavedQuery(createdIds.pop());
  });

  it('detects the parameter at save time and substitutes correctly at run time', async () => {
    const saved = await saveQuery(saveRequest({
      name: 'Limited nodes',
      description: 'Show {count} nodes',
      cypher: 'MATCH (n) WHERE NOT n:SavedQuery RETURN n LIMIT toInteger($count)',
    }));
    expect(saved.status).toBe(201);
    const savedBody = await saved.json();
    createdIds.push(savedBody.id);

    expect(savedBody.params).toEqual([{ token: 'count', label: 'count', nodeLabel: null }]);

    const ran = await runCypher(cypherRequest({ query: savedBody.cypher, params: { count: 4 } }));
    expect(ran.status).toBe(200);
    const ranBody = await ran.json();
    expect(ranBody.nodes.length).toBe(4);
  });
});

describe('POST /api/cypher bounds the cost of a visitor query', () => {
  const BOUND_KEYS = ['QUERY_MAX_NODES', 'QUERY_MAX_RELATIONSHIPS', 'QUERY_TIMEOUT_MS'];
  afterEach(() => { BOUND_KEYS.forEach((k) => delete process.env[k]); });

  // The caps are read from configuration, so these set a deliberately low one
  // rather than composing a genuinely enormous query against a free instance.
  it('refuses a result over the node cap with a specific error, not a truncated success', async () => {
    process.env.QUERY_MAX_NODES = '2';
    const res = await runCypher(cypherRequest({ query: 'MATCH (n) WHERE NOT n:SavedQuery RETURN n LIMIT 5' }));
    expect(res.status).toBe(413);
    const body = await res.json();
    expect(body.limit).toBe('nodes');
    expect(body.error).toMatch(/too large/i);
    expect(body.nodes).toBeUndefined();
  });

  it('refuses a result over the relationship cap and says it was relationships', async () => {
    process.env.QUERY_MAX_RELATIONSHIPS = '1';
    const res = await runCypher(cypherRequest({ query: 'MATCH p=(:Ingredient)-[:INTERACTS_WITH]->(:Ingredient) RETURN p' }));
    expect(res.status).toBe(413);
    const body = await res.json();
    expect(body.limit).toBe('relationships');
  });

  it('leaves a normal query well under both limits unaffected', async () => {
    const res = await runCypher(cypherRequest({ query: 'MATCH (n) WHERE NOT n:SavedQuery RETURN n LIMIT 5' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.nodes.length).toBe(5);
    expect(body.limit).toBeUndefined();
  });

  it('times a slow query out server-side and reports the timeout, not a syntax error', async () => {
    process.env.QUERY_TIMEOUT_MS = '1';
    const res = await runCypher(cypherRequest({
      // Deliberately far slower than the 1 ms timeout: Neo4j checks for
      // transaction termination periodically, so a query that could finish
      // inside one check window would make this test racy.
      query: 'UNWIND range(1, 200000000) AS x WITH x WHERE x % 7 = 0 RETURN count(x) AS c',
    }));
    expect(res.status).toBe(504);
    const body = await res.json();
    expect(body.limit).toBe('timeout');
    expect(body.error).toMatch(/timed out/i);
  });

  it('does not judge the degraded sample graph against the cap', async () => {
    process.env.QUERY_MAX_NODES = '1';
    const realUri = process.env.NEO4J_URI;
    delete process.env.NEO4J_URI;
    try {
      const res = await runCypher(cypherRequest({ query: 'MATCH (n) RETURN n' }));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.source).toBe('sample');
    } finally {
      process.env.NEO4J_URI = realUri;
    }
  });

  it('still reports a malformed query as a bad query rather than a bound', async () => {
    process.env.QUERY_MAX_NODES = '2';
    const res = await runCypher(cypherRequest({ query: 'MATCH (n RETURN n' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.limit).toBeUndefined();
  });

  it('applies the cap to a saved query too, since its parameter can be unbounded', async () => {
    const saved = await saveQuery(saveRequest({
      name: 'Bounded by param',
      description: 'Show {count} nodes',
      cypher: 'MATCH (n) WHERE NOT n:SavedQuery RETURN n LIMIT toInteger($count)',
    }));
    const savedBody = await saved.json();
    try {
      process.env.QUERY_MAX_NODES = '3';
      const res = await runCypher(cypherRequest({ query: savedBody.cypher, params: { count: 10 } }));
      expect(res.status).toBe(413);
      expect((await res.json()).limit).toBe('nodes');
    } finally {
      await deleteSavedQuery(savedBody.id);
    }
  });
});
