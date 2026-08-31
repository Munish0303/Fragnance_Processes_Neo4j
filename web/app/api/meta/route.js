import { NextResponse } from 'next/server';
import { readQuery } from '../../../lib/neo4j';
import { sampleMeta } from '../../../lib/sample';
import { readWithFallback, savedQueryWritesEnabled, sourced } from '../../../lib/dataSource';

export const dynamic = 'force-dynamic';

// Legend + stats: node labels with counts, relationship types with counts.
export async function GET() {
  const result = await readWithFallback({
    live: async () => {
      const labelRecs = await readQuery(
        'MATCH (n) WHERE NOT n:SavedQuery RETURN labels(n)[0] AS label, count(*) AS count ORDER BY label'
      );
      const relRecs = await readQuery(
        'MATCH ()-[r]->() RETURN type(r) AS type, count(*) AS count ORDER BY type'
      );
      return {
        labels: labelRecs.map((r) => ({ label: r.get('label'), count: r.get('count') })),
        relationships: relRecs.map((r) => ({ type: r.get('type'), count: r.get('count') })),
      };
    },
    sample: sampleMeta,
  });
  // The write gate travels with the legend so the UI can disable Save with an
  // explanation on first load, rather than discovering the refusal on submit.
  return NextResponse.json({ ...sourced(result), savedQueryWrites: savedQueryWritesEnabled() });
}
