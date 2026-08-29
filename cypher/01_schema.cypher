// =====================================================================
//  Flavour & Fragrance Property Graph  —  SCHEMA (constraints + indexes)
//  Target: Neo4j 5.x (Neo4j Desktop / Community)
//  Run this FIRST, before loading data.
// =====================================================================

// ---------- Uniqueness constraints (also create backing indexes) ----------
CREATE CONSTRAINT ingredient_id  IF NOT EXISTS FOR (n:Ingredient) REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT process_id     IF NOT EXISTS FOR (n:Process)    REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT parameter_id   IF NOT EXISTS FOR (n:Parameter)  REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT odorfamily_id  IF NOT EXISTS FOR (n:OdorFamily) REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT equipment_id   IF NOT EXISTS FOR (n:Equipment)  REQUIRE n.id IS UNIQUE;

// ---------- Existence / key hints via lookup indexes ----------
CREATE INDEX ingredient_name  IF NOT EXISTS FOR (n:Ingredient) ON (n.name);
CREATE INDEX ingredient_cas   IF NOT EXISTS FOR (n:Ingredient) ON (n.casNumber);
CREATE INDEX ingredient_cat   IF NOT EXISTS FOR (n:Ingredient) ON (n.category);
CREATE INDEX ingredient_vol   IF NOT EXISTS FOR (n:Ingredient) ON (n.volatility);
CREATE INDEX process_name     IF NOT EXISTS FOR (n:Process)    ON (n.name);
CREATE INDEX process_cat      IF NOT EXISTS FOR (n:Process)    ON (n.category);
CREATE INDEX parameter_name   IF NOT EXISTS FOR (n:Parameter)  ON (n.name);
CREATE INDEX odorfamily_name  IF NOT EXISTS FOR (n:OdorFamily) ON (n.name);

// To inspect what was created, run this on its own (not inside a multi-statement paste):
//   SHOW CONSTRAINTS;
