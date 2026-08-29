// =====================================================================
//  Flavour & Fragrance Property Graph  —  SAMPLE / DEMO QUERIES
//  Run these in Neo4j Browser to explore the model.
// =====================================================================

// --- 0. Whole-graph overview (small enough to visualise) ---------------
MATCH (n)-[r]->(m) RETURN n, r, m;

// --- 1. What does Steam Distillation produce, and under what conditions?
MATCH (p:Process {name:'Steam Distillation'})-[hp:HAS_PARAMETER]->(par:Parameter)
OPTIONAL MATCH (p)-[:PRODUCES]->(out:Ingredient)
RETURN p.name AS process, par.name AS parameter,
       hp.minValue AS min, hp.optimalValue AS optimal, hp.maxValue AS max,
       hp.unit AS unit, hp.criticality AS criticality,
       collect(DISTINCT out.name) AS products;

// --- 2. Full "recipe" for making a compounded fragrance -----------------
MATCH (p:Process {id:'proc_compounding'})-[u:USES]->(i:Ingredient)
RETURN i.name AS ingredient, u.role AS role, u.typicalPercent AS pct,
       i.volatility AS note, i.category AS category
ORDER BY u.typicalPercent DESC;

// --- 3. Which ingredients act as FIXATIVES, and on what? ----------------
MATCH (fix:Ingredient)-[r:INTERACTS_WITH {interactionType:'fixative'}]->(vol:Ingredient)
RETURN fix.name AS fixative, vol.name AS stabilises, r.strength AS strength, r.note AS why;

// --- 4. Heat-sensitive ingredients and the parameters that degrade them -
MATCH (par:Parameter)-[a:AFFECTS]->(i:Ingredient)
WHERE a.target IN ['degradation','stability']
RETURN par.name AS parameter, i.name AS ingredient,
       a.direction AS direction, a.note AS note;

// --- 5. Which process parameters most drive YIELD? ----------------------
MATCH (par:Parameter)-[a:AFFECTS {target:'yield'}]->(p:Process)
RETURN p.name AS process, par.name AS parameter, a.direction AS effect, a.note AS note
ORDER BY process;

// --- 6. Trace a full production chain: raw material -> encapsulated powder
MATCH path = (p1:Process)-[:PRECEDES*1..3]->(p2:Process)
RETURN [n IN nodes(path) | n.name] AS process_sequence;

// --- 7. Ingredients by odor family, sorted by volatility (note pyramid) --
MATCH (i:Ingredient)-[:BELONGS_TO]->(f:OdorFamily)
RETURN f.name AS family, i.volatility AS note, collect(i.name) AS ingredients
ORDER BY family;

// --- 8. IFRA-restricted materials used in compounding -------------------
MATCH (p:Process {id:'proc_compounding'})-[:USES]->(i:Ingredient)
WHERE i.ifraRestricted = true
RETURN i.name AS restricted_ingredient, i.casNumber AS cas, i.category AS category;

// --- 9. Recommend a fixative for a volatile top note (graph reasoning) ---
MATCH (top:Ingredient {volatility:'top'})<-[:INTERACTS_WITH {interactionType:'fixative'}]-(fix:Ingredient)
RETURN top.name AS top_note, collect(fix.name) AS suggested_fixatives;

// --- 10. Optimal operating window for Supercritical CO2 Extraction -------
MATCH (p:Process {id:'proc_sfe'})-[hp:HAS_PARAMETER]->(par:Parameter)
RETURN par.name AS parameter, hp.optimalValue AS optimal, hp.unit AS unit, hp.criticality AS criticality
ORDER BY hp.criticality DESC;
