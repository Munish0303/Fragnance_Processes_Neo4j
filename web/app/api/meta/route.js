import { NextResponse } from 'next/server';
import { readQuery } from '../../../lib/neo4j';

export const dynamic = 'force-dynamic';

// Legend + stats: node labels with counts, relationship types with counts.
export async function GET() {
  try {
    const labelRecs = await readQuery(
      'MATCH (n) RETURN labels(n)[0] AS label, count(*) AS count ORDER BY label'
    );
    const relRecs = await readQuery(
      'MATCH ()-[r]->() RETURN type(r) AS type, count(*) AS count ORDER BY type'
    );
    return NextResponse.json({
      labels: labelRecs.map((r) => ({ label: r.get('label'), count: r.get('count') })),
      relationships: relRecs.map((r) => ({ type: r.get('type'), count: r.get('count') })),
    });
  } catch (e) {
    return NextResponse.json({ error: String(e.message || e) }, { status: 500 });
  }
}
