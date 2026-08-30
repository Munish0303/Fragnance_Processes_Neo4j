import { NextResponse } from 'next/server';
import { createSavedQuery, listSavedQueries } from '../../../lib/savedQueries';
import { isForbiddenCypher } from '../../../lib/cypherSafety';
import { buildParamSpec, detectParams } from '../../../lib/params';
import { usingSample } from '../../../lib/sample';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    if (usingSample()) return NextResponse.json({ queries: [] });
    const queries = await listSavedQueries();
    return NextResponse.json({ queries });
  } catch (e) {
    return NextResponse.json({ error: String(e.message || e) }, { status: 500 });
  }
}

export async function POST(request) {
  if (usingSample()) {
    return NextResponse.json({ error: 'Connect a real database to save queries.' }, { status: 400 });
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const { name, description, cypher, createdBy, paramOverrides } = body;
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

  try {
    const saved = await createSavedQuery({
      name: name.trim(),
      description: (description || '').trim(),
      cypher: cypher.trim(),
      createdBy: createdBy && createdBy.trim() ? createdBy.trim() : null,
      params,
    });
    return NextResponse.json(saved, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: String(e.message || e) }, { status: 500 });
  }
}
