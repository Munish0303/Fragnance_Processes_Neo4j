# Property Graph Data Model — Flavour & Fragrance Processes, Parameters, Ingredients & Interactions

**Domain:** flavour & fragrance (F&F) creation and manufacturing — the space Givaudan operates in.
**Engine:** Neo4j 5.x (labelled property graph).

The model answers questions a perfumer, flavourist, or process engineer actually asks:

- *Which parameters drive the yield of an extraction, and in which direction?*
- *Which ingredients act as fixatives for a volatile top note?*
- *What raw materials and conditions produce a given essential oil, and what is it used in downstream?*
- *Which ingredients are heat-sensitive, and which process steps threaten them?*
- *Which materials are IFRA-restricted in a given formula?*

A property graph fits because the value is in the **relationships and their properties** (an operating window, a yield, an interaction type), not just the entities.

---

## 1. Meta-model (labels & relationship types)

```mermaid
graph LR
    OF([OdorFamily])
    ING([Ingredient])
    PROC([Process])
    PARAM([Parameter])
    EQ([Equipment])

    ING -->|BELONGS_TO| OF
    PROC -->|USES| ING
    PROC -->|PRODUCES| ING
    PROC -->|HAS_PARAMETER| PARAM
    PROC -->|PRECEDES| PROC
    PROC -->|PERFORMED_ON| EQ
    PARAM -->|AFFECTS| PROC
    PARAM -->|AFFECTS| ING
    ING -->|INTERACTS_WITH| ING
```

Five node labels, eight relationship types. The three the brief names — **Process**, **Parameter**, **Ingredient** — are first-class nodes; **OdorFamily** and **Equipment** are supporting dimensions that keep ingredient/process properties from becoming free-text.

---

## 2. Nodes

### `Ingredient`
Any material: naturals, aroma chemicals, solvents, carriers, and encapsulation wall materials — unified so a material produced by one process can be consumed by the next.

| Property | Type | Example | Notes |
|---|---|---|---|
| `id` | string | `ing_linalool` | stable key (uniqueness constraint) |
| `name` | string | `Linalool` | |
| `casNumber` | string | `78-70-6` | CAS registry no. (indexed) |
| `category` | string | `AromaChemical` | `EssentialOil`/`Absolute`/`AromaChemical`/`Solvent`/`Carrier`/`WallMaterial`/`Emulsifier` |
| `origin` | string | `nature-identical` | `natural`/`synthetic`/`nature-identical`/`functional` |
| `volatility` | string | `middle` | note pyramid: `top`/`middle`/`base`/`n/a` |
| `odor` | string | `Fresh, floral, woody` | descriptor |
| `boilingPoint_C` | float | `198.0` | proxy for volatility |
| `molecularWeight` | float | `154.25` | |
| `ifraRestricted` | bool | `true` | regulatory flag |

`category` is a property rather than a sub-label to stay portable across Neo4j versions and keep queries simple; promoting it to a second label (e.g. `:Ingredient:Solvent`) is a one-line change if label-based filtering is preferred.

### `Process`
A manufacturing/creation step. `category ∈ {Extraction, Separation, Formulation, Encapsulation}`. Properties: `id`, `name`, `category`, `description`.

### `Parameter`
A controllable/measurable process variable (temperature, pressure, pH, reflux ratio, inlet-air temperature, …). Properties: `id`, `name`, `unit`, `dataType`. The **operating window is stored on the relationship**, not the node — the same parameter (Temperature) has different ranges for steam distillation vs. spray drying.

### `OdorFamily`
Citrus, Floral, Woody, Musk, Amber/Oriental, etc. — the olfactive classification an ingredient `BELONGS_TO`.

### `Equipment`
The apparatus a process is `PERFORMED_ON` (still, supercritical extractor, spray dryer, …). Optional dimension; useful for capacity/scale-up questions.

---

## 3. Relationships (and why properties live here)

| Relationship | From → To | Key properties |
|---|---|---|
| `BELONGS_TO` | Ingredient → OdorFamily | — |
| `USES` | Process → Ingredient | `role` (solvent/top_note/wall_material…), `typicalPercent` |
| `PRODUCES` | Process → Ingredient | `typicalYieldPercent` |
| `HAS_PARAMETER` | Process → Parameter | `minValue`, `optimalValue`, `maxValue`, `unit`, `criticality` |
| `AFFECTS` | Parameter → Process **or** Ingredient | `target` (yield/quality/stability/degradation), `direction` (positive/negative/nonlinear), `note` |
| `INTERACTS_WITH` | Ingredient → Ingredient | `interactionType`, `strength`, `note` |
| `PRECEDES` | Process → Process | — (workflow order) |
| `PERFORMED_ON` | Process → Equipment | — |

Two design decisions worth calling out:

1. **Operating windows on `HAS_PARAMETER`.** Temperature means nothing in the abstract; "100 °C, optimal, high criticality **for steam distillation**" is the fact. Storing min/optimal/max on the edge lets one `Parameter` node serve every process with its own window.

2. **`AFFECTS` is the causal layer.** `HAS_PARAMETER` says *this knob exists on this process*; `AFFECTS` says *turning it changes yield/quality/stability, in this direction*. Separating "what is set" from "what results" is what makes the graph reason about trade-offs (e.g. higher spray-dry outlet temperature *lowers* aroma retention). `AFFECTS` deliberately targets **both** Process (e.g. pressure → SFE yield) and Ingredient (e.g. temperature → citral degradation).

3. **`INTERACTS_WITH` is the "interactions" the brief asks for**, typed by `interactionType`: `synergy`, `fixative`, `blends_well`, `masking`, `solubilises`, `incompatibility`. The type sits in the relationship key so `MERGE` allows two ingredients to have more than one kind of interaction. Edges are directed (a fixative acts *on* a volatile), and queries use undirected matching where the relation is symmetric.

---

## 4. Worked example — a fixative recommendation

> *"Bergamot is my top note; what will hold it down?"*

```cypher
MATCH (top:Ingredient {volatility:'top'})
      <-[:INTERACTS_WITH {interactionType:'fixative'}]-(fix:Ingredient)
RETURN top.name, collect(fix.name) AS suggested_fixatives;
```

The answer (Ambroxide for Bergamot, via a `strong` fixative edge whose `note` explains *why*) comes straight from graph structure — no join tables, no scan. That traversal-as-reasoning is the point of choosing a graph here.

---

## 5. Grounding

Ingredient identities (CAS numbers, odour families, volatility) and process operating windows are drawn from F&F literature: supercritical CO₂ extraction optima (~25 MPa, ~35–40 °C, ~120 min, ~18 L/h), steam distillation near-atmospheric ~100 °C, and spray-drying inlet 160–220 °C / outlet 70–100 °C. See the sources listed in the project README. Values are representative typicals for a demonstrator model, not a plant SOP.

---

## 6. Scaling notes

- **Constraints/indexes** on every `id` plus lookup indexes on `name`, `casNumber`, `category`, `volatility` (see `01_schema.cypher`).
- To grow from demonstrator to production: promote `category`/`volatility` to labels if label-scans dominate; add a `:Supplier` and `:Batch`/`:LotMeasurement` layer to turn *typical* parameter windows into *observed* run data; version formulas with a `:Formula`→`USES`→`Ingredient` sub-model. The current five-label core absorbs all of these without restructuring.
```
