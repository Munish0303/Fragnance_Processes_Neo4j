import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GET } from './route';

// Integration tests against the real Neo4j instance in .env.local.

describe('GET /api/meta', () => {
  it('reports that the live database answered', async () => {
    const body = await (await GET()).json();
    expect(body.source).toBe('live');
    expect(body.reason).toBeNull();
    expect(body.labels.length).toBeGreaterThan(0);
  });

  it('excludes :SavedQuery nodes from the label counts', async () => {
    const body = await (await GET()).json();
    expect(body.labels.some((l) => l.label === 'SavedQuery')).toBe(false);
  });
});

describe('GET /api/meta with no database configured', () => {
  const realUri = process.env.NEO4J_URI;
  beforeEach(() => { delete process.env.NEO4J_URI; });
  afterEach(() => { process.env.NEO4J_URI = realUri; });

  it('serves the sample legend and says why', async () => {
    const body = await (await GET()).json();
    expect(body.source).toBe('sample');
    expect(body.reason).toBe('unconfigured');
    expect(body.labels.map((l) => l.label)).toContain('Ingredient');
  });
});

describe('GET /api/meta and the saved-query write gate', () => {
  // The UI disables Save from this flag. It is a reflection of the gate, not
  // the enforcement of it — that lives in the saved-query routes.
  const realFlag = process.env.ALLOW_SAVED_QUERY_WRITES;
  afterEach(() => {
    if (realFlag === undefined) delete process.env.ALLOW_SAVED_QUERY_WRITES;
    else process.env.ALLOW_SAVED_QUERY_WRITES = realFlag;
  });

  it('reports writes as off when the flag is absent', async () => {
    delete process.env.ALLOW_SAVED_QUERY_WRITES;
    const body = await (await GET()).json();
    expect(body.savedQueryWrites).toBe(false);
  });

  it('reports writes as on when the flag opts in', async () => {
    process.env.ALLOW_SAVED_QUERY_WRITES = 'true';
    const body = await (await GET()).json();
    expect(body.savedQueryWrites).toBe(true);
  });
});
