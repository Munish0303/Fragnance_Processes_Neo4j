import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_MAX_NODES,
  DEFAULT_MAX_RELATIONSHIPS,
  DEFAULT_QUERY_TIMEOUT_MS,
  QueryBoundsError,
  asQueryBoundsError,
  boundsErrorResponse,
  enforceGraphBounds,
  queryBounds,
} from './queryBounds';

const ENV_KEYS = ['QUERY_MAX_NODES', 'QUERY_MAX_RELATIONSHIPS', 'QUERY_TIMEOUT_MS'];
afterEach(() => { ENV_KEYS.forEach((k) => delete process.env[k]); });

const graph = (nodes, links) => ({
  nodes: Array.from({ length: nodes }, (_, i) => ({ id: `n${i}` })),
  links: Array.from({ length: links }, (_, i) => ({ id: `r${i}` })),
});

describe('queryBounds()', () => {
  it('falls back to the named defaults when nothing is configured', () => {
    expect(queryBounds()).toEqual({
      maxNodes: DEFAULT_MAX_NODES,
      maxRelationships: DEFAULT_MAX_RELATIONSHIPS,
      timeoutMs: DEFAULT_QUERY_TIMEOUT_MS,
    });
  });

  it('reads overrides from the environment at call time, so a test can set a low cap', () => {
    process.env.QUERY_MAX_NODES = '5';
    process.env.QUERY_MAX_RELATIONSHIPS = '7';
    process.env.QUERY_TIMEOUT_MS = '250';
    expect(queryBounds()).toEqual({ maxNodes: 5, maxRelationships: 7, timeoutMs: 250 });
  });

  it('ignores junk and non-positive overrides rather than disabling the bound', () => {
    process.env.QUERY_MAX_NODES = 'lots';
    process.env.QUERY_MAX_RELATIONSHIPS = '0';
    process.env.QUERY_TIMEOUT_MS = '-1';
    expect(queryBounds()).toEqual({
      maxNodes: DEFAULT_MAX_NODES,
      maxRelationships: DEFAULT_MAX_RELATIONSHIPS,
      timeoutMs: DEFAULT_QUERY_TIMEOUT_MS,
    });
  });
});

describe('enforceGraphBounds()', () => {
  const bounds = { maxNodes: 10, maxRelationships: 20, timeoutMs: 1000 };

  it('passes a result comfortably under both caps through untouched', () => {
    const g = graph(3, 4);
    expect(enforceGraphBounds(g, bounds)).toBe(g);
  });

  it('allows a result exactly at the caps', () => {
    expect(() => enforceGraphBounds(graph(10, 20), bounds)).not.toThrow();
  });

  it('throws a node-limit error rather than truncating', () => {
    try {
      enforceGraphBounds(graph(11, 0), bounds);
      throw new Error('expected a QueryBoundsError');
    } catch (e) {
      expect(e).toBeInstanceOf(QueryBoundsError);
      expect(e.limit).toBe('nodes');
      expect(e.message).toMatch(/11/);
    }
  });

  it('throws a relationship-limit error', () => {
    try {
      enforceGraphBounds(graph(1, 21), bounds);
      throw new Error('expected a QueryBoundsError');
    } catch (e) {
      expect(e.limit).toBe('relationships');
    }
  });

  it('reports the node limit first when both are exceeded', () => {
    expect(() => enforceGraphBounds(graph(99, 99), bounds)).toThrow(/nodes/i);
  });

  it('uses the configured bounds when none are passed', () => {
    process.env.QUERY_MAX_NODES = '2';
    expect(() => enforceGraphBounds(graph(3, 0))).toThrow(QueryBoundsError);
  });
});

describe('asQueryBoundsError()', () => {
  it('recognises the driver transaction timeout as the timeout bound', () => {
    const e = asQueryBoundsError({ code: 'Neo.ClientError.Transaction.TransactionTimedOut', message: 'timed out' });
    expect(e).toBeInstanceOf(QueryBoundsError);
    expect(e.limit).toBe('timeout');
  });

  it('recognises the client-configuration variant of the same timeout', () => {
    const e = asQueryBoundsError({
      code: 'Neo.ClientError.Transaction.TransactionTimedOutClientConfiguration',
      message: 'timed out',
    });
    expect(e.limit).toBe('timeout');
  });

  it('treats a transaction terminated by its own timeout as the timeout bound', () => {
    const e = asQueryBoundsError({ code: 'Neo.ClientError.Transaction.Terminated', message: 'terminated' });
    expect(e.limit).toBe('timeout');
  });

  it('passes a QueryBoundsError straight back through', () => {
    const err = new QueryBoundsError('nodes', 'too big');
    expect(asQueryBoundsError(err)).toBe(err);
  });

  it('returns null for a syntax error, so it keeps being reported as a bad query', () => {
    expect(asQueryBoundsError({ code: 'Neo.ClientError.Statement.SyntaxError', message: 'bad' })).toBeNull();
  });

  it('returns null for a connection failure, which is degradation and not a bound', () => {
    expect(asQueryBoundsError({ code: 'ServiceUnavailable', message: 'no route' })).toBeNull();
  });
});

describe('boundsErrorResponse()', () => {
  it('gives the size caps a distinct status from the timeout', () => {
    const tooBig = boundsErrorResponse(new QueryBoundsError('nodes', 'x'));
    const tooSlow = boundsErrorResponse(new QueryBoundsError('timeout', 'x'));
    expect(tooBig.status).toBe(413);
    expect(tooSlow.status).toBe(504);
    expect(tooBig.status).not.toBe(tooSlow.status);
  });

  it('carries the machine-readable limit alongside the message', () => {
    const body = boundsErrorResponse(new QueryBoundsError('relationships', 'x'));
    expect(body.limit).toBe('relationships');
    expect(body.error).toMatch(/relationship/i);
  });
});
