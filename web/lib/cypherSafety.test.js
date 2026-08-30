import { describe, expect, it } from 'vitest';
import { isForbiddenCypher } from './cypherSafety';

describe('isForbiddenCypher', () => {
  it('allows plain read queries', () => {
    expect(isForbiddenCypher('MATCH (n:Ingredient) RETURN n')).toBe(false);
  });

  it('allows queries with parameters', () => {
    expect(isForbiddenCypher('MATCH (n:Ingredient {name: $name}) RETURN n')).toBe(false);
  });

  it.each(['CREATE', 'MERGE', 'DELETE', 'DETACH', 'SET', 'REMOVE', 'DROP', 'FOREACH'])(
    'blocks %s',
    (keyword) => {
      expect(isForbiddenCypher(`${keyword} (n) RETURN n`)).toBe(true);
    }
  );

  it('blocks LOAD CSV', () => {
    expect(isForbiddenCypher("LOAD CSV FROM 'file:///x.csv' AS row RETURN row")).toBe(true);
  });

  it('blocks apoc write procedures', () => {
    expect(isForbiddenCypher("CALL apoc.create.node(['X'], {}) YIELD node RETURN node")).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(isForbiddenCypher('create (n) return n')).toBe(true);
  });

  it('does not false-positive on words that merely contain a forbidden keyword', () => {
    // "created" should not trip the SET/CREATE-word-boundary guard
    expect(isForbiddenCypher('MATCH (n) WHERE n.createdAt IS NOT NULL RETURN n')).toBe(false);
  });
});
