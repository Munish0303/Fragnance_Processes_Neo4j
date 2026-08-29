import { NextResponse } from 'next/server';
import { readQuery, toNode, toLink } from '../../../lib/neo4j';

export const dynamic = 'force-dynamic';

// Expand a node: return its neighbours and connecting relationships.
export async function POST(request) {
  try {
    const { id } = await request.json();
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

    const recs = await readQuery(
      `MATCH (n)-[r]-(m) WHERE elementId(n) = $id
       RETURN r, m`,
      { id }
    );
    const nodes = recs.map((r) => toNode(r.get('m')));
    const links = recs.map((r) => toLink(r.get('r')));
    return NextResponse.json({ nodes, links });
  } catch (e) {
    return NextResponse.json({ error: String(e.message || e) }, { status: 500 });
  }
}
