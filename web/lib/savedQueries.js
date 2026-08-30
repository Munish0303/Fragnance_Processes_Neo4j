import { randomUUID } from 'crypto';
import neo4j from 'neo4j-driver';
import { getSession } from './neo4j';

// Narrowly scoped write path: this module only ever constructs and runs
// fixed CREATE/DELETE statements against :SavedQuery nodes. It never accepts
// or executes arbitrary write Cypher, so it can't be repurposed into a
// general write path. Session/database resolution itself is shared with
// lib/neo4j.js via getSession(), not duplicated here.

function toSavedQuery(node) {
  const p = node.properties;
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    cypher: p.cypher,
    params: p.params ? JSON.parse(p.params) : [],
    createdBy: p.createdBy || null,
    createdAt: p.createdAt ? p.createdAt.toString() : null,
  };
}

export async function createSavedQuery({ name, description, cypher, createdBy, params = [] }) {
  const s = getSession(neo4j.session.WRITE);
  try {
    const res = await s.executeWrite((tx) => tx.run(
      `CREATE (q:SavedQuery {
         id: $id, name: $name, description: $description, cypher: $cypher,
         params: $params, createdBy: $createdBy, createdAt: datetime()
       }) RETURN q`,
      { id: randomUUID(), name, description, cypher, params: JSON.stringify(params), createdBy: createdBy || null }
    ));
    return toSavedQuery(res.records[0].get('q'));
  } finally {
    await s.close();
  }
}

export async function listSavedQueries() {
  const s = getSession(neo4j.session.READ);
  try {
    const res = await s.executeRead((tx) => tx.run(
      'MATCH (q:SavedQuery) RETURN q ORDER BY q.createdAt DESC'
    ));
    return res.records.map((r) => toSavedQuery(r.get('q')));
  } finally {
    await s.close();
  }
}

// Returns true if a matching :SavedQuery was found and deleted.
export async function deleteSavedQuery(id) {
  const s = getSession(neo4j.session.WRITE);
  try {
    const res = await s.executeWrite((tx) => tx.run(
      'MATCH (q:SavedQuery {id: $id}) DELETE q RETURN count(q) AS deleted',
      { id }
    ));
    return res.records[0].get('deleted') > 0;
  } finally {
    await s.close();
  }
}
