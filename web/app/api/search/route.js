import { NextResponse } from 'next/server';
import { readQuery, toNode } from '../../../lib/neo4j';

export const dynamic = 'force-dynamic';

// Free-text search over name / id / CAS number. Returns matching nodes
// (parameterised — no string interpolation into Cypher).
export async function GET(request) {
  try {
    const q = (new URL(request.url).searchParams.get('q') || '').trim().toLowerCase();
    if (!q) return NextResponse.json({ nodes: [] });

    const recs = await readQuery(
      `MATCH (n)
       WHERE toLower(coalesce(n.name,''))      CONTAINS $q
          OR toLower(coalesce(n.id,''))        CONTAINS $q
          OR toLower(coalesce(n.casNumber,'')) CONTAINS $q
       RETURN n LIMIT 25`,
      { q }
    );
    return NextResponse.json({ nodes: recs.map((r) => toNode(r.get('n'))) });
  } catch (e) {
    return NextResponse.json({ error: String(e.message || e) }, { status: 500 });
  }
}
