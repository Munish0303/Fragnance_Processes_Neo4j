import { afterEach, describe, expect, it } from 'vitest';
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
