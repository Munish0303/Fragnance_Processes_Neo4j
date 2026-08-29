# F&F Property Graph — Processes · Parameters · Ingredients · Interactions

A Neo4j property-graph data model for **flavour & fragrance (F&F) creation and manufacturing**: how ingredients are made and combined, the processes that transform them, the parameters that control those processes, and the interactions between ingredients (synergy, fixative effects, incompatibilities).

Built as an interview deliverable for a Givaudan-style brief:
> *Design of a property graph data model for processes, parameters, ingredients and their interactions.*

## What's in here

```
D:\Givaudian
├─ README.md                     ← you are here (install + load + demo)
├─ docs\
│   └─ data-model.md             ← the design: labels, relationships, rationale, diagram
├─ cypher\
│   ├─ 01_schema.cypher          ← constraints + indexes (run first)
│   ├─ 02_data.cypher            ← all nodes + relationships (run second)
│   └─ 03_sample_queries.cypher  ← 10 demo queries showing the model in use
├─ loader\
│   ├─ load.py                   ← optional Python loader (neo4j driver)
│   └─ requirements.txt
└─ web\                          ← Bloom-style graph explorer (Next.js → Vercel)
    └─ README.md                 ← run locally + deploy; talks to Aura via server-side API
```

## The model at a glance

- **5 node labels:** `Ingredient`, `Process`, `Parameter`, `OdorFamily`, `Equipment`
- **8 relationship types:** `USES`, `PRODUCES`, `HAS_PARAMETER`, `AFFECTS`, `INTERACTS_WITH`, `BELONGS_TO`, `PRECEDES`, `PERFORMED_ON`
- ~45 ingredients, 14 processes, 16 parameters, real CAS numbers, and operating windows / interactions grounded in F&F literature.

Full rationale and diagram: **[docs/data-model.md](docs/data-model.md)**.

---

## 1. Install Neo4j locally (Neo4j Desktop)

1. Download **Neo4j Desktop** for Windows: https://neo4j.com/download/ and run the installer.
2. Open Neo4j Desktop → **New** → **Create project** (call it `Givaudan F&F`).
3. In the project, click **Add → Local DBMS**.
   - Name: `ff-graph`
   - Version: any **5.x** (default is fine)
   - Set a password you'll remember (e.g. `password123`) — you'll need it below.
4. Click **Start**. When the status is green, the database is live at:
   - Bolt: `bolt://localhost:7687`
   - Browser UI: click **Open** (or go to `http://localhost:7474`)

> No Java needed — Neo4j Desktop bundles its own runtime.

---

## 2. Load the data — Option A: Neo4j Browser (no code)

1. In Neo4j Desktop, click **Open** to launch **Neo4j Browser**.
2. Open `cypher\01_schema.cypher` in a text editor, copy its contents, paste into the Browser command line, and run (▶). This creates constraints + indexes.
3. Do the same with `cypher\02_data.cypher`. It loads all nodes and relationships and prints node counts at the end.
4. Explore with `cypher\03_sample_queries.cypher` — paste any query and run it.

> Tip: you can also enable the **multi-statement editor** in Browser settings to paste a whole file at once. Otherwise run statement-by-statement (each ends in `;`).

## 2. Load the data — Option B: Python loader (one command)

From a terminal in `D:\Givaudian\loader`:

```bash
pip install -r requirements.txt
python load.py --password YOUR_DB_PASSWORD
```

Useful flags:

```bash
python load.py --uri bolt://localhost:7687 --user neo4j --password YOUR_DB_PASSWORD --wipe
```

- `--wipe` clears the DB first (safe re-runs).
- Credentials can also come from env vars `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD`.

The script is idempotent (uses `MERGE`), so running it twice won't duplicate anything.

---

## 3. First things to try

Visualise the whole graph (it's intentionally small enough to render):

```cypher
MATCH (n)-[r]->(m) RETURN n, r, m;
```

Recommend a fixative for a volatile top note — graph traversal as reasoning:

```cypher
MATCH (top:Ingredient {volatility:'top'})
      <-[:INTERACTS_WITH {interactionType:'fixative'}]-(fix:Ingredient)
RETURN top.name AS top_note, collect(fix.name) AS suggested_fixatives;
```

See the optimal operating window for supercritical CO₂ extraction:

```cypher
MATCH (p:Process {id:'proc_sfe'})-[hp:HAS_PARAMETER]->(par:Parameter)
RETURN par.name, hp.optimalValue, hp.unit, hp.criticality
ORDER BY hp.criticality DESC;
```

More in **[cypher/03_sample_queries.cypher](cypher/03_sample_queries.cypher)**.

---

## Sources (domain grounding)

- Perfumer & Flavorist — *Flavor Encapsulation: Spray Drying*: https://www.perfumerflavorist.com/flavor/ingredients/article/21858309/flavor-encapsulation-spray-drying
- *Effectiveness of sustainable oil extraction techniques (review)*, ScienceDirect: https://www.sciencedirect.com/science/article/pii/S2666154324005830
- *Essential Oil from Cymbopogon citronella by Supercritical CO₂* (extraction optima), NCBI: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6334621/
- TNAU — *Extraction Methods of Natural Essential Oils*: https://agritech.tnau.ac.in/horticulture/extraction_methods_natural_essential_oil.pdf
- HKBU — *Fragrance of your perfume* (notes, fixatives, volatility): https://chem.hkbu.edu.hk/dailylife/perfume

> Parameter windows and interactions are representative typicals for a demonstrator model, not a manufacturing SOP.
