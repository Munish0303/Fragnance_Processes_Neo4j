import neo4j from 'neo4j-driver';

// ---- Driver singleton (reused across serverless invocations) -------------
let _driver;
export function getDriver() {
  if (!_driver) {
    const { NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD } = process.env;
    if (!NEO4J_URI || !NEO4J_USER || !NEO4J_PASSWORD) {
      throw new Error('Missing NEO4J_URI / NEO4J_USER / NEO4J_PASSWORD env vars');
    }
    _driver = neo4j.driver(
      NEO4J_URI,
      neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD),
      { disableLosslessIntegers: true } // return ints as JS numbers
    );
  }
  return _driver;
}

const DB = () => process.env.NEO4J_DATABASE || 'neo4j';

// ---- Run a READ-ONLY query and return records ----------------------------
export async function readQuery(cypher, params = {}) {
  const session = getDriver().session({ database: DB(), defaultAccessMode: neo4j.session.READ });
  try {
    const res = await session.executeRead((tx) => tx.run(cypher, params));
    return res.records;
  } finally {
    await session.close();
  }
}

// ---- Serialisers ---------------------------------------------------------
export function toNode(n) {
  return {
    id: n.elementId,
    labels: n.labels,
    label: n.labels[0],
    caption: n.properties.name || n.properties.id || n.labels[0],
    properties: n.properties,
  };
}

export function toLink(r) {
  return {
    id: r.elementId,
    source: r.startNodeElementId,
    target: r.endNodeElementId,
    type: r.type,
    properties: r.properties,
  };
}

// Walk arbitrary query records and pull out every Node / Relationship / Path
// into a de-duplicated { nodes, links } graph the frontend can render.
export function extractGraph(records) {
  const nodes = new Map();
  const links = new Map();
  const addNode = (n) => { if (!nodes.has(n.elementId)) nodes.set(n.elementId, toNode(n)); };
  const addLink = (r) => { if (!links.has(r.elementId)) links.set(r.elementId, toLink(r)); };

  const walk = (v) => {
    if (v == null) return;
    if (neo4j.isNode(v)) addNode(v);
    else if (neo4j.isRelationship(v)) addLink(v);
    else if (neo4j.isPath(v)) {
      addNode(v.start); addNode(v.end);
      v.segments.forEach((s) => { addNode(s.start); addNode(s.end); addLink(s.relationship); });
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (typeof v === 'object' && !neo4j.isInt(v)) {
      // plain map projections: walk their values too
      Object.values(v).forEach(walk);
    }
  };

  records.forEach((rec) => rec.keys.forEach((k) => walk(rec.get(k))));
  return { nodes: [...nodes.values()], links: [...links.values()] };
}
