import { NextResponse } from 'next/server';
import { readQuery, toNode, toLink } from '../../../lib/neo4j';
import { sampleExpand } from '../../../lib/sample';
import { readWithFallback, sourced } from '../../../lib/dataSource';

export const dynamic = 'force-dynamic';

// Expand a node: return its neighbours and connecting relationships.
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const { id } = body || {};
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  const result = await readWithFallback({
    live: async () => {
      const recs = await readQuery(
        `MATCH (n)-[r]-(m) WHERE elementId(n) = $id
         RETURN r, m, elementId(startNode(r)) AS s, elementId(endNode(r)) AS t`,
        { id }
      );
      return {
        nodes: recs.map((r) => toNode(r.get('m'))),
        links: recs.map((r) => toLink(r.get('r'), r.get('s'), r.get('t'))),
      };
    },
    sample: () => sampleExpand(id),
  });

  return NextResponse.json(sourced(result));
}
