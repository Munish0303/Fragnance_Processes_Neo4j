import { NextResponse } from 'next/server';
import { readQuery, toNode, toLink } from '../../../lib/neo4j';
import { usingSample, sampleExpand } from '../../../lib/sample';

export const dynamic = 'force-dynamic';

// Expand a node: return its neighbours and connecting relationships.
export async function POST(request) {
  try {
    const { id } = await request.json();
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
    if (usingSample()) return NextResponse.json(sampleExpand(id));

    const recs = await readQuery(
      `MATCH (n)-[r]-(m) WHERE elementId(n) = $id
       RETURN r, m, elementId(startNode(r)) AS s, elementId(endNode(r)) AS t`,
      { id }
    );
    const nodes = recs.map((r) => toNode(r.get('m')));
    const links = recs.map((r) => toLink(r.get('r'), r.get('s'), r.get('t')));
    return NextResponse.json({ nodes, links });
  } catch (e) {
    return NextResponse.json({ error: String(e.message || e) }, { status: 500 });
  }
}
