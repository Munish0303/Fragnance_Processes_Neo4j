// =====================================================================
//  Flavour & Fragrance Property Graph  —  CURATED SAVED QUERIES
//  Creates the :SavedQuery nodes the app's Saved queries panel lists.
//  Idempotent: MERGE on a stable id, safe to re-run.
//  Run AFTER 01_schema.cypher and 02_data.cypher.
// =====================================================================
//
//  Why this file exists: on the public deployment saved-query writes are
//  gated off, so without a seed the panel is empty and the feature
//  demonstrates nothing. These are the demonstrations from
//  03_sample_queries.cypher, rewritten to return nodes and relationships
//  (rather than table rows) so the app can draw them, and stored here so a
//  reseeded instance comes back with the showcase intact.
//
//  Shape of a :SavedQuery, matching what the app writes and reads
//  (web/lib/savedQueries.js):
//    id, name, description, cypher, params (a JSON string), createdBy, createdAt
//
//  Conventions this file must keep — web/tests/savedQuerySeed.test.js states
//  the field-order and quoting contract it parses this list by, and enforces
//  the rest of these against the real graph:
//    - A parameterised query uses $token in its Cypher and {token} in its
//      description, and each param is scoped with a nodeLabel so the running
//      visitor's autocomplete suggests only relevant nodes.
//    - Parameterised queries anchor on their parameter and OPTIONAL MATCH the
//      rest, so a valid name always draws something rather than an empty canvas.
//    - `panelOrder` only orders the panel, which lists newest first. It is not
//      stored on the node.

UNWIND [
  { panelOrder: 1,
    id: 'sq_fixative_recommendations',
    name: 'Fixative recommendations for top notes',
    description: 'Which heavy materials anchor which volatile top notes, and how strongly. The graph-reasoning demonstration: a perfumer asks what will make a citrus opening last.',
    params: '[]',
    cypher: "MATCH (fix:Ingredient)-[r:INTERACTS_WITH {interactionType:'fixative'}]->(top:Ingredient {volatility:'top'}) RETURN fix, r, top" },

  { panelOrder: 2,
    id: 'sq_sfe_operating_window',
    name: 'Supercritical CO2 extraction: operating window',
    description: 'Every parameter of the SFE process with its minimum, optimal and maximum values carried on the HAS_PARAMETER relationship.',
    params: '[]',
    cypher: "MATCH (p:Process {id:'proc_sfe'})-[r:HAS_PARAMETER]->(par:Parameter) RETURN p, r, par" },

  { panelOrder: 3,
    id: 'sq_production_chains',
    name: 'Production chains',
    description: 'Every manufacturing sequence up to three steps long, from raw material through to encapsulated powder.',
    params: '[]',
    cypher: "MATCH path = (a:Process)-[:PRECEDES*1..3]->(b:Process) RETURN path" },

  { panelOrder: 4,
    id: 'sq_compounding_formula',
    name: 'Compounding formula',
    description: 'The full recipe for the compounding process: every ingredient it uses, with the role and typical percentage on each USES relationship.',
    params: '[]',
    cypher: "MATCH (p:Process {id:'proc_compounding'})-[r:USES]->(i:Ingredient) RETURN p, r, i" },

  { panelOrder: 5,
    id: 'sq_ifra_restricted_in_compounding',
    name: 'IFRA-restricted materials in compounding',
    description: 'The regulatory view: which of the materials going into a compounded fragrance carry an IFRA restriction.',
    params: '[]',
    cypher: "MATCH (p:Process {id:'proc_compounding'})-[r:USES]->(i:Ingredient) WHERE i.ifraRestricted = true RETURN p, r, i" },

  { panelOrder: 6,
    id: 'sq_heat_sensitive_ingredients',
    name: 'Heat-sensitive ingredients',
    description: 'Process parameters that degrade or destabilise an ingredient - what a process engineer has to keep away from the delicate materials.',
    params: '[]',
    cypher: "MATCH (par:Parameter)-[a:AFFECTS]->(i:Ingredient) WHERE a.target IN ['degradation','stability'] RETURN par, a, i" },

  { panelOrder: 7,
    id: 'sq_ingredient_interactions',
    name: 'Interactions of one ingredient',
    description: 'Everything {ingredient} interacts with - fixatives, synergies, incompatibilities - in either direction. Start typing to pick an ingredient.',
    params: '[{"token":"ingredient","label":"Ingredient name","nodeLabel":"Ingredient"}]',
    cypher: "MATCH (i:Ingredient {name: $ingredient}) OPTIONAL MATCH (i)-[r:INTERACTS_WITH]-(other:Ingredient) RETURN i, r, other" },

  { panelOrder: 8,
    id: 'sq_process_neighbourhood',
    name: 'Everything around one process',
    description: 'The complete neighbourhood of {process}: its parameters, the equipment it runs on, what it consumes and produces, and the steps around it.',
    params: '[{"token":"process","label":"Process name","nodeLabel":"Process"}]',
    cypher: "MATCH (p:Process {name: $process}) OPTIONAL MATCH (p)-[r]-(n) RETURN p, r, n" },

  { panelOrder: 9,
    id: 'sq_odor_family_members',
    name: 'Members of an odor family',
    description: 'Every ingredient belonging to {family}, so the note pyramid of one family can be read at a glance.',
    params: '[{"token":"family","label":"Odor family","nodeLabel":"OdorFamily"}]',
    cypher: "MATCH (f:OdorFamily {name: $family}) OPTIONAL MATCH (i:Ingredient)-[r:BELONGS_TO]->(f) RETURN f, r, i" }
] AS row

MERGE (q:SavedQuery {id: row.id})
SET q.name        = row.name,
    q.description = row.description,
    q.cypher      = row.cypher,
    q.params      = row.params,
    q.createdBy   = 'curated',
    // The panel lists newest first, so an earlier `panelOrder` has to be the
    // more recent timestamp. Anchored to a fixed instant rather than to
    // datetime(), so a re-run writes the same value it wrote last time: the
    // curated set keeps its reading order without climbing over anything a
    // visitor saved in between on a deployment where writes are enabled.
    q.createdAt   = datetime('2025-01-01T00:00:00Z') - duration({seconds: row.panelOrder});

// Confirm what is now seeded. Scoped to the curated ones, so any query a user
// saved through the app is left out of the check rather than read as seed.
MATCH (q:SavedQuery {createdBy: 'curated'})
RETURN q.id AS id, q.name AS name ORDER BY q.createdAt DESC;
