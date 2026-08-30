import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DELETE } from './route';
import { createSavedQuery } from '../../../../lib/savedQueries';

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
