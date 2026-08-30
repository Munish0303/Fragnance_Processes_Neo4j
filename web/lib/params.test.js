import { describe, expect, it } from 'vitest';
import { buildParamSpec, detectParams } from './params';

describe('detectParams', () => {
  it('returns an empty array for a query with no parameters', () => {
    expect(detectParams('MATCH (n:Ingredient) RETURN n')).toEqual([]);
  });

  it('detects a single parameter', () => {
    expect(detectParams('MATCH (n:Ingredient {name: $name}) RETURN n')).toEqual(['name']);
  });

  it('detects multiple distinct parameters in first-appearance order', () => {
    const cy = 'MATCH (a:Ingredient {name: $first})-[:INTERACTS_WITH]-(b:Ingredient {name: $second}) RETURN a, b';
    expect(detectParams(cy)).toEqual(['first', 'second']);
  });

  it('de-duplicates a parameter used more than once', () => {
    const cy = 'MATCH (a {name: $name}), (b {name: $name}) RETURN a, b';
    expect(detectParams(cy)).toEqual(['name']);
  });

  it('handles a missing/empty cypher text', () => {
    expect(detectParams('')).toEqual([]);
    expect(detectParams(undefined)).toEqual([]);
  });
});

describe('buildParamSpec', () => {
  it('defaults label to the raw token name and nodeLabel to null with no overrides', () => {
    expect(buildParamSpec(['ingredient'])).toEqual([
      { token: 'ingredient', label: 'ingredient', nodeLabel: null },
    ]);
  });

  it('applies a creator-supplied label and nodeLabel override', () => {
    const spec = buildParamSpec(['ingredient'], {
      ingredient: { label: 'Ingredient name', nodeLabel: 'Ingredient' },
    });
    expect(spec).toEqual([
      { token: 'ingredient', label: 'Ingredient name', nodeLabel: 'Ingredient' },
    ]);
  });

  it('falls back to the token name when an override label is blank', () => {
    const spec = buildParamSpec(['ingredient'], { ingredient: { label: '   ' } });
    expect(spec[0].label).toBe('ingredient');
  });

  it('preserves multi-parameter ordering', () => {
    const spec = buildParamSpec(['first', 'second']);
    expect(spec.map((p) => p.token)).toEqual(['first', 'second']);
  });
});
