import { NextResponse } from 'next/server';
import { readQuery, toNode, toLink } from '../../../lib/neo4j';

export const dynamic = 'force-dynamic';

// Full graph (this dataset is small — ~85 nodes — so returning all is fine).
// `limit` caps nodes if the graph grows.
export async function GET(request) {
  try {
    const limit = Number(new URL(request.url).searchParams.get('limit')) || 500;
    const nodeRecs = await readQuery('MATCH (n) RETURN n LIMIT $limit', { limit });
    const nodes = nodeRecs.map((r) => toNode(r.get('n')));
    const ids = new Set(nodes.map((n) => n.id));

    const relRecs = await readQuery('MATCH (a)-[r]->(b) RETURN r');
    // keep only relationships whose endpoints are in the returned node set
    const links = relRecs
      .map((r) => toLink(r.get('r')))
      .filter((l) => ids.has(l.source) && ids.has(l.target));

    return NextResponse.json({ nodes, links });
  } catch (e) {
    return NextResponse.json({ error: String(e.message || e) }, { status: 500 });
  }
}
