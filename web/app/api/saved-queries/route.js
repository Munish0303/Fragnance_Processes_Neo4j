import { NextResponse } from 'next/server';
import { createSavedQuery, listSavedQueries } from '../../../lib/savedQueries';
import { isForbiddenCypher } from '../../../lib/cypherSafety';
import { buildParamSpec, detectParams } from '../../../lib/params';
import { attemptWrite, readWithFallback, sourced, writeUnavailable } from '../../../lib/dataSource';

export const dynamic = 'force-dynamic';

export async function GET() {
  // No sample equivalent: saved queries live in the database, so a degraded
  // deployment lists nothing rather than inventing entries.
  const result = await readWithFallback({
    live: async () => ({ queries: await listSavedQueries() }),
    sample: () => ({ queries: [] }),
  });
  return NextResponse.json(sourced(result));
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const { name, description, cypher, createdBy, paramOverrides } = body || {};
  if (!name || !name.trim()) {
    return NextResponse.json({ error: 'name required' }, { status: 400 });
  }
  if (!cypher || !cypher.trim()) {
    return NextResponse.json({ error: 'cypher required' }, { status: 400 });
  }
  if (isForbiddenCypher(cypher)) {
    return NextResponse.json({ error: 'Only read-only queries can be saved.' }, { status: 403 });
  }

  // Params are authoritatively detected from the Cypher text itself, not
  // trusted from the client — paramOverrides only supplies cosmetic label /
  // nodeLabel metadata for whatever $tokens actually appear in the query.
  const params = buildParamSpec(detectParams(cypher), paramOverrides || {});

  const written = await attemptWrite(() => createSavedQuery({
    name: name.trim(),
    description: (description || '').trim(),
    cypher: cypher.trim(),
    createdBy: createdBy && createdBy.trim() ? createdBy.trim() : null,
    params,
  }));

  if (!written.ok) {
    const { status, error } = writeUnavailable(written.reason);
    return NextResponse.json({ error }, { status });
  }
  return NextResponse.json(written.data, { status: 201 });
}
