import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { GET } from './route';

// Integration tests against the real Neo4j instance in .env.local, and the
// domain seed data loaded from cypher/02_data.cypher (Ingredient nodes like
// "Lavender Essential Oil", Process/Parameter/Equipment nodes alongside them).

function searchRequest(q, label) {
  const url = new URL('http://localhost/api/search');
  if (q !== undefined) url.searchParams.set('q', q);
  if (label !== undefined) url.searchParams.set('label', label);
  return new Request(url);
}

describe('GET /api/search', () => {
  it('returns an empty list for a blank query', async () => {
    const res = await GET(searchRequest(''));
    const body = await res.json();
    expect(body.nodes).toEqual([]);
  });

  it('searches across all labels when label is omitted (no regression)', async () => {
    const res = await GET(searchRequest('e'));
    const body = await res.json();
    expect(body.nodes.length).toBeGreaterThan(0);
    const labels = new Set(body.nodes.map((n) => n.label));
    expect(labels.size).toBeGreaterThan(1); // multiple labels match "e" with no scoping
  });

  it('scopes matches to a single node label when label= is given', async () => {
    const res = await GET(searchRequest('e', 'Ingredient'));
    const body = await res.json();
    expect(body.nodes.length).toBeGreaterThan(0);
    expect(body.nodes.every((n) => n.label === 'Ingredient')).toBe(true);
  });

  it('finds a known ingredient by name when scoped to its label', async () => {
    const res = await GET(searchRequest('lavender', 'Ingredient'));
    const body = await res.json();
    expect(body.nodes.some((n) => n.caption === 'Lavender Essential Oil')).toBe(true);
  });

  it('returns nothing when the label does not match the term', async () => {
    const res = await GET(searchRequest('lavender', 'Process'));
    const body = await res.json();
    expect(body.nodes).toEqual([]);
  });
});

describe('GET /api/search in sample mode (no NEO4J_URI configured)', () => {
  const realUri = process.env.NEO4J_URI;
  beforeEach(() => { delete process.env.NEO4J_URI; });
  afterEach(() => { process.env.NEO4J_URI = realUri; });

  it('scopes sample search results to the given label too', async () => {
    const res = await GET(searchRequest('o', 'Ingredient'));
    const body = await res.json();
    expect(body.nodes.length).toBeGreaterThan(0);
    expect(body.nodes.every((n) => n.label === 'Ingredient')).toBe(true);
  });

  it('sample search stays cross-label when label is omitted', async () => {
    const res = await GET(searchRequest('o'));
    const body = await res.json();
    const labels = new Set(body.nodes.map((n) => n.label));
    expect(labels.size).toBeGreaterThan(1);
  });
});
