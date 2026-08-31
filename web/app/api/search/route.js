import { NextResponse } from 'next/server';
import { readQuery, toNode } from '../../../lib/neo4j';
import { sampleSearch } from '../../../lib/sample';
import { readWithFallback, sourced } from '../../../lib/dataSource';

export const dynamic = 'force-dynamic';

// Free-text search over name / id / CAS number, optionally scoped to a single
// node label. Returns matching nodes (parameterised — no string interpolation
// into Cypher; the label filter is also passed as a parameter, matched via
// `label IN labels(n)` rather than built into the query's label syntax).
export async function GET(request) {
  const searchParams = new URL(request.url).searchParams;
  const q = (searchParams.get('q') || '').trim().toLowerCase();
  const label = (searchParams.get('label') || '').trim() || null;
  // Answered by neither source — no query is run, so nothing reports on it.
  if (!q) return NextResponse.json({ nodes: [], source: null, reason: null });

  const result = await readWithFallback({
    live: async () => {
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
      return { nodes: recs.map((r) => toNode(r.get('n'))) };
    },
    sample: () => ({ nodes: sampleSearch(q, label) }),
  });

  return NextResponse.json(sourced(result));
}
