import { describe, expect, it } from 'vitest';
import { CYPHER_SAMPLE_NOTICE, sourceNotice } from './sourceNotice';

describe('sourceNotice()', () => {
  it('says nothing when the live database answered', () => {
    expect(sourceNotice({ source: 'live', reason: null })).toBeNull();
  });

  it('says nothing before the first response has arrived', () => {
    expect(sourceNotice({})).toBeNull();
    expect(sourceNotice(null)).toBeNull();
  });

  it('reports an unconfigured deployment as running on the built-in sample graph', () => {
    const notice = sourceNotice({ source: 'sample', reason: 'unconfigured' });
    expect(notice.kind).toBe('unconfigured');
    expect(notice.retryable).toBe(false);
    expect(notice.title).toMatch(/sample graph/i);
    expect(notice.message).toMatch(/no database is configured/i);
    // CONTEXT.md's term is "sample graph"; synonyms would make the two states
    // name the same thing differently.
    expect(notice.message).toMatch(/sample graph/i);
    // Nothing is wrong here, so nothing may read as an error.
    expect(`${notice.title} ${notice.message}`).not.toMatch(/error|fail|unavailable|down/i);
  });

  it('reports genuine degradation as the live database waking up, with a retry', () => {
    const notice = sourceNotice({ source: 'sample', reason: 'service-unavailable' });
    expect(notice.kind).toBe('degraded');
    expect(notice.retryable).toBe(true);
    expect(notice.message).toMatch(/waking up/i);
    expect(notice.title).toMatch(/reduced sample graph/i);
    // Expected on a free-tier deployment — the tone must not be alarming.
    expect(`${notice.title} ${notice.message}`).not.toMatch(/error|fail|crash|broken/i);
  });

  it('does not offer a retry for rejected credentials, which no wait will fix', () => {
    const notice = sourceNotice({ source: 'sample', reason: 'authentication-rejected' });
    expect(notice.kind).toBe('misconfigured');
    expect(notice.retryable).toBe(false);
    expect(notice.message).not.toMatch(/waking up|minute/i);
    expect(notice.message).toMatch(/sample graph/i);
  });

  it('treats every reachability failure as the same degraded state', () => {
    const reasons = [
      'service-unavailable',
      'session-expired',
      'connection-refused',
      'connection-timeout',
    ];
    for (const reason of reasons) {
      expect(sourceNotice({ source: 'sample', reason }).kind).toBe('degraded');
    }
  });

  it('treats an unrecognised sample reason as degradation rather than staying silent', () => {
    // A reason added later must surface something; silence would hide a
    // reduced graph behind the full model the README advertises.
    expect(sourceNotice({ source: 'sample', reason: 'something-new' }).kind).toBe('degraded');
    expect(sourceNotice({ source: 'sample', reason: null }).kind).toBe('degraded');
  });
});

describe('CYPHER_SAMPLE_NOTICE', () => {
  it('says arbitrary Cypher needs the live database, so the feature does not read as broken', () => {
    expect(CYPHER_SAMPLE_NOTICE).toMatch(/live database/i);
    expect(CYPHER_SAMPLE_NOTICE).toMatch(/sample graph/i);
  });
});
