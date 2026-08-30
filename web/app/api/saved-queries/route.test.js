import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GET, POST } from './route';
import { deleteSavedQuery } from '../../../lib/savedQueries';

// Integration tests against the real Neo4j instance in .env.local. Route
// handlers are plain async functions here — called directly, no server needed.

const createdIds = [];

afterEach(async () => {
  while (createdIds.length) await deleteSavedQuery(createdIds.pop());
});

function postRequest(body) {
  return new Request('http://localhost/api/saved-queries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/saved-queries', () => {
  it('creates a saved query and returns 201', async () => {
    const res = await POST(postRequest({
      name: 'Route test',
      description: 'desc',
      cypher: 'MATCH (n:Ingredient) RETURN n LIMIT 1',
      createdBy: 'vitest',
    }));
    expect(res.status).toBe(201);
    const body = await res.json();
    createdIds.push(body.id);
    expect(body.name).toBe('Route test');
    expect(body.description).toBe('desc');
    expect(body.params).toEqual([]); // no $tokens in the cypher — no regression from ticket 01
  });

  it('auto-detects $tokens and applies default labels with no overrides', async () => {
    const res = await POST(postRequest({
      name: 'Param test',
      cypher: 'MATCH (i:Ingredient {name: $ingredient}) RETURN i',
    }));
    expect(res.status).toBe(201);
    const body = await res.json();
    createdIds.push(body.id);
    expect(body.params).toEqual([{ token: 'ingredient', label: 'ingredient', nodeLabel: null }]);
  });

  it('applies creator-supplied label and nodeLabel overrides per parameter', async () => {
    const res = await POST(postRequest({
      name: 'Param override test',
      cypher: 'MATCH (i:Ingredient {name: $ingredient}) RETURN i',
      paramOverrides: { ingredient: { label: 'Ingredient name', nodeLabel: 'Ingredient' } },
    }));
    const body = await res.json();
    createdIds.push(body.id);
    expect(body.params).toEqual([{ token: 'ingredient', label: 'Ingredient name', nodeLabel: 'Ingredient' }]);
  });

  it('detects multiple parameters', async () => {
    const res = await POST(postRequest({
      name: 'Multi param test',
      cypher: 'MATCH (a:Ingredient {name:$first})-[:INTERACTS_WITH]-(b:Ingredient {name:$second}) RETURN a,b',
    }));
    const body = await res.json();
    createdIds.push(body.id);
    expect(body.params.map((p) => p.token)).toEqual(['first', 'second']);
  });

  it('ignores paramOverrides for tokens that are not actually in the cypher (server is authoritative)', async () => {
    const res = await POST(postRequest({
      name: 'Ignored override test',
      cypher: 'MATCH (n:Ingredient) RETURN n LIMIT 1',
      paramOverrides: { notPresent: { label: 'Should be ignored' } },
    }));
    const body = await res.json();
    createdIds.push(body.id);
    expect(body.params).toEqual([]);
  });

  it('rejects a missing name', async () => {
    const res = await POST(postRequest({ cypher: 'MATCH (n) RETURN n' }));
    expect(res.status).toBe(400);
  });

  it('rejects a missing cypher', async () => {
    const res = await POST(postRequest({ name: 'x' }));
    expect(res.status).toBe(400);
  });

  it('rejects a write query at save time', async () => {
    const res = await POST(postRequest({ name: 'x', cypher: 'CREATE (n:Evil) RETURN n' }));
    expect(res.status).toBe(403);
  });
});

describe('GET /api/saved-queries', () => {
  it('lists what was created', async () => {
    const created = await POST(postRequest({
      name: 'List test',
      cypher: 'MATCH (n:Ingredient) RETURN n LIMIT 1',
    }));
    const { id } = await created.json();
    createdIds.push(id);

    const res = await GET();
    const { queries } = await res.json();
    expect(queries.some((q) => q.id === id)).toBe(true);
  });
});

describe('sample mode (no NEO4J_URI configured)', () => {
  const realUri = process.env.NEO4J_URI;
  beforeEach(() => { delete process.env.NEO4J_URI; });
  afterEach(() => { process.env.NEO4J_URI = realUri; });

  it('rejects POST with a clear message instead of attempting a write', async () => {
    const res = await POST(postRequest({ name: 'x', cypher: 'MATCH (n) RETURN n' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/connect a real database/i);
  });

  it('GET returns an empty list rather than erroring', async () => {
    const res = await GET();
    const body = await res.json();
    expect(body.queries).toEqual([]);
  });
});
