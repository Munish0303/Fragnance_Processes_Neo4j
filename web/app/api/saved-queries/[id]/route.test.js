import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DELETE } from './route';
import { createSavedQuery, deleteSavedQuery } from '../../../../lib/savedQueries';

// Writes are gated off by default (ticket 03); the delete fixtures opt in the
// way a trusted deployment would.
const realWriteFlag = process.env.ALLOW_SAVED_QUERY_WRITES;
beforeEach(() => { process.env.ALLOW_SAVED_QUERY_WRITES = 'true'; });
afterEach(() => {
  if (realWriteFlag === undefined) delete process.env.ALLOW_SAVED_QUERY_WRITES;
  else process.env.ALLOW_SAVED_QUERY_WRITES = realWriteFlag;
});

function deleteRequest(id) {
  return new Request(`http://localhost/api/saved-queries/${id}`, { method: 'DELETE' });
}

describe('DELETE /api/saved-queries/[id]', () => {
  it('deletes an existing saved query', async () => {
    const saved = await createSavedQuery({
      name: 'Delete route test',
      description: '',
      cypher: 'MATCH (n:Ingredient) RETURN n LIMIT 1',
      createdBy: null,
    });

    const res = await DELETE(deleteRequest(saved.id), { params: { id: saved.id } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
  });

  it('returns 404 for a non-existent id', async () => {
    const res = await DELETE(deleteRequest('does-not-exist'), { params: { id: 'does-not-exist' } });
    expect(res.status).toBe(404);
  });
});

describe('DELETE in sample mode (no NEO4J_URI configured)', () => {
  const realUri = process.env.NEO4J_URI;
  beforeEach(() => { delete process.env.NEO4J_URI; });
  afterEach(() => { process.env.NEO4J_URI = realUri; });

  it('rejects with a clear message instead of attempting a write', async () => {
    const res = await DELETE(deleteRequest('anything'), { params: { id: 'anything' } });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/connect a real database/i);
  });
});

describe('the write gate (DELETE)', () => {
  // Called directly, not through the UI: hiding the bin icon is presentation,
  // the refusal below is the enforcement.
  it('refuses a delete when the gate is absent, without removing the query', async () => {
    const saved = await createSavedQuery({
      name: 'Survives a gated delete',
      description: '',
      cypher: 'MATCH (n:Ingredient) RETURN n LIMIT 1',
      createdBy: null,
    });
    delete process.env.ALLOW_SAVED_QUERY_WRITES;
    const res = await DELETE(deleteRequest(saved.id), { params: { id: saved.id } });

    // Still there afterwards: the refusal declined the write rather than
    // performing it and reporting otherwise. Deleting it here is the cleanup —
    // through the library, which is ungated, not the route under test.
    expect(await deleteSavedQuery(saved.id)).toBe(true);

    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toMatch(/disabled on this deployment/i);
    expect(body.error).not.toMatch(/connect a real database/i);
  });

  it('refuses a delete when the gate is explicitly off', async () => {
    process.env.ALLOW_SAVED_QUERY_WRITES = 'off';
    const res = await DELETE(deleteRequest('anything'), { params: { id: 'anything' } });
    expect(res.status).toBe(403);
  });

  it('deletes when the gate is on', async () => {
    const saved = await createSavedQuery({
      name: 'Deletable with the gate on',
      description: '',
      cypher: 'MATCH (n:Ingredient) RETURN n LIMIT 1',
      createdBy: null,
    });
    process.env.ALLOW_SAVED_QUERY_WRITES = 'true';
    const res = await DELETE(deleteRequest(saved.id), { params: { id: saved.id } });
    expect(res.status).toBe(200);
  });
});
