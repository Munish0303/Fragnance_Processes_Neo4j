import { NextResponse } from 'next/server';
import { readQuery, extractGraph } from '../../../lib/neo4j';

export const dynamic = 'force-dynamic';

// Defense-in-depth: reject anything that looks like a write/admin command.
// (The query also runs inside a READ transaction, so a write would fail anyway.)
const FORBIDDEN = /\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|FOREACH|LOAD\s+CSV|CALL\s*\{[^}]*\b(CREATE|MERGE|DELETE|SET)\b|USING\s+PERIODIC|apoc\.(create|merge|refactor|periodic))\b/i;

export async function POST(request) {
  try {
    const { query } = await request.json();
    if (!query || !query.trim()) {
      return NextResponse.json({ error: 'query required' }, { status: 400 });
    }
    if (FORBIDDEN.test(query)) {
      return NextResponse.json(
        { error: 'Only read-only queries are allowed.' },
        { status: 403 }
      );
    }
    const records = await readQuery(query);
    return NextResponse.json(extractGraph(records));
  } catch (e) {
    return NextResponse.json({ error: String(e.message || e) }, { status: 400 });
  }
}
