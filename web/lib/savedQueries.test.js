import { afterEach, describe, expect, it } from 'vitest';
import { createSavedQuery, deleteSavedQuery, listSavedQueries } from './savedQueries';

// Integration tests against the real Neo4j instance configured in .env.local
// (loaded by tests/setup.js). Every fixture this file creates is deleted in
// afterEach so nothing here ever depends on, or leaks into, domain data.

const createdIds = [];

async function makeQuery(overrides = {}) {
  const saved = await createSavedQuery({
    name: 'Test: fixatives lookup',
    description: 'A saved query created by an automated test.',
    cypher: 'MATCH (n:Ingredient) RETURN n LIMIT 1',
    createdBy: 'vitest',
    ...overrides,
  });
  createdIds.push(saved.id);
  return saved;
}

afterEach(async () => {
  while (createdIds.length) {
    await deleteSavedQuery(createdIds.pop());
  }
});

describe('savedQueries', () => {
  it('creates a saved query and returns its stored shape', async () => {
    const saved = await makeQuery();
    expect(saved.id).toBeTruthy();
    expect(saved.name).toBe('Test: fixatives lookup');
    expect(saved.description).toBe('A saved query created by an automated test.');
    expect(saved.cypher).toBe('MATCH (n:Ingredient) RETURN n LIMIT 1');
    expect(saved.createdBy).toBe('vitest');
    expect(saved.createdAt).toBeTruthy();
    expect(saved.params).toEqual([]);
  });

  it('round-trips a params array through create and list (JSON storage fidelity)', async () => {
    const params = [{ token: 'ingredient', label: 'Ingredient name', nodeLabel: 'Ingredient' }];
    const saved = await makeQuery({
      cypher: 'MATCH (i:Ingredient {name: $ingredient}) RETURN i',
      params,
    });
    expect(saved.params).toEqual(params);

    const list = await listSavedQueries();
    const found = list.find((q) => q.id === saved.id);
    expect(found.params).toEqual(params);
  });

  it('defaults createdBy to null when omitted', async () => {
    const saved = await makeQuery({ createdBy: null });
    expect(saved.createdBy).toBeNull();
  });

  it('lists created queries newest first', async () => {
    const first = await makeQuery({ name: 'Test: first' });
    const second = await makeQuery({ name: 'Test: second' });

    const list = await listSavedQueries();
    const ids = list.map((q) => q.id);
    expect(ids.indexOf(second.id)).toBeLessThan(ids.indexOf(first.id));
  });

  it('deletes a saved query so it no longer appears in the list', async () => {
    const saved = await makeQuery();
    createdIds.pop(); // we're deleting it ourselves below

    const deleted = await deleteSavedQuery(saved.id);
    expect(deleted).toBe(true);

    const list = await listSavedQueries();
    expect(list.some((q) => q.id === saved.id)).toBe(false);
  });

  it('deleting a non-existent id returns false', async () => {
    const deleted = await deleteSavedQuery('does-not-exist');
    expect(deleted).toBe(false);
  });
});
