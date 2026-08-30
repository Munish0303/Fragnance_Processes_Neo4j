import { NextResponse } from 'next/server';
import { readQuery, toNode } from '../../../lib/neo4j';
import { usingSample, sampleSearch } from '../../../lib/sample';

export const dynamic = 'force-dynamic';

// Free-text search over name / id / CAS number, optionally scoped to a single
// node label. Returns matching nodes (parameterised — no string interpolation
// into Cypher; the label filter is also passed as a parameter, matched via
// `label IN labels(n)` rather than built into the query's label syntax).
export async function GET(request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const label = (searchParams.get('label') || '').trim() || null;
    if (!q) return NextResponse.json({ nodes: [] });
    if (usingSample()) return NextResponse.json({ nodes: sampleSearch(q, label) });

    const recs = await readQuery(
      `MATCH (n)
       WHERE NOT n:SavedQuery
         AND ($label IS NULL OR $label IN labels(n))
         AND (toLower(coalesce(n.name,''))      CONTAINS $q
          OR  toLower(coalesce(n.id,''))        CONTAINS $q
          OR  toLower(coalesce(n.casNumber,'')) CONTAINS $q)
       RETURN n LIMIT 25`,
      { q, label }
    );
    return NextResponse.json({ nodes: recs.map((r) => toNode(r.get('n'))) });
  } catch (e) {
    return NextResponse.json({ error: String(e.message || e) }, { status: 500 });
  }
}
