import { NextResponse } from 'next/server';
import { readQuery, toNode, toLink } from '../../../lib/neo4j';
import { SAMPLE } from '../../../lib/sample';
import { readWithFallback, sourced } from '../../../lib/dataSource';

export const dynamic = 'force-dynamic';

// Full graph (this dataset is small — ~85 nodes — so returning all is fine).
// `limit` caps nodes if the graph grows.
export async function GET(request) {
  const limit = Number(new URL(request.url).searchParams.get('limit')) || 10000;

  const result = await readWithFallback({
    live: async () => {
      // toInteger($limit): LIMIT requires an Integer, but JS numbers arrive as
      // Float — passing a float parameter to LIMIT errors on real Neo4j/Aura.
      const nodeRecs = await readQuery('MATCH (n) WHERE NOT n:SavedQuery RETURN n LIMIT toInteger($limit)', { limit });
      const nodes = nodeRecs.map((r) => toNode(r.get('n')));
      const ids = new Set(nodes.map((n) => n.id));

      // Return endpoint ids explicitly so source/target always match node.id.
      const relRecs = await readQuery(
        'MATCH (a)-[r]->(b) RETURN elementId(a) AS s, elementId(b) AS t, r'
      );
      const allLinks = relRecs.map((rec) => toLink(rec.get('r'), rec.get('s'), rec.get('t')));
      const links = allLinks.filter((l) => ids.has(l.source) && ids.has(l.target));

      console.log(`[api/graph] nodes=${nodes.length} rels(db)=${allLinks.length} rels(kept)=${links.length}`);
      return { nodes, links };
    },
    sample: () => SAMPLE,
  });

  return NextResponse.json(sourced(result));
}
