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

// Session factory shared by every module that talks to Neo4j, so the target
// database name and driver singleton stay resolved in exactly one place.
export function getSession(mode) {
  return getDriver().session({ database: DB(), defaultAccessMode: mode });
}

// ---- Run a READ-ONLY query and return records ----------------------------
// `timeout` (ms) is passed as the transaction's configured timeout, so the
// database cancels an over-long query itself rather than us racing a timer and
// abandoning a query that keeps on running. See lib/queryBounds.js.
export async function readQuery(cypher, params = {}, { timeout } = {}) {
  const session = getSession(neo4j.session.READ);
  const txConfig = timeout ? { timeout } : undefined;
  try {
    const res = await session.executeRead((tx) => tx.run(cypher, params), txConfig);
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

export function toLink(r, source, target) {
  return {
    id: r.elementId,
    // Prefer explicit endpoint ids from the query (elementId(a)/elementId(b)) —
    // guaranteed to match toNode().id. Fall back to the driver's fields.
    source: source ?? r.startNodeElementId,
    target: target ?? r.endNodeElementId,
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
