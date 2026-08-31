# Context

Domain glossary for the F&F Property Graph and its Graph Explorer. Terms only — no implementation detail. Design rationale for the model lives in [docs/data-model.md](docs/data-model.md); decisions live in `docs/adr/`.

## Domain: flavour & fragrance

**Ingredient**
Any material in the graph: naturals, aroma chemicals, solvents, carriers, emulsifiers, and encapsulation wall materials. Deliberately one concept rather than several, because a material produced by one process is consumed by the next — the unification is what makes production chains traversable.

**Process**
A manufacturing or creation step: extraction, separation, formulation, or encapsulation.

**Parameter**
A controllable or measurable process variable — temperature, pressure, pH, inlet-air temperature. A Parameter names the variable only. Its **operating window** is not a property of the Parameter, because the same Parameter has different ranges in different Processes.

**Operating window**
The viable range of a Parameter *within a specific Process*, with an optimum and a criticality. Belongs to the pairing of Process and Parameter, never to either alone.

**OdorFamily**
The olfactive classification an Ingredient belongs to: Citrus, Floral, Woody, Musk, Amber/Oriental.

**Equipment**
The apparatus a Process is performed on — still, supercritical extractor, spray dryer. A supporting dimension, used for capacity and scale-up questions.

**Volatility / note**
Where an Ingredient sits in the note pyramid: `top`, `middle`, `base`, or `n/a`. Governs how quickly it evaporates from a formula.

**Fixative**
An Ingredient that slows the evaporation of a more volatile one. A *relationship* between two Ingredients, not a property of either — the same material is a fixative only with respect to something else.

**Interaction**
A directed relationship between two Ingredients: synergy, fixative effect, or incompatibility.

## The Graph Explorer

**Saved Perspective**
A curated, developer-authored preset in the explorer's dropdown. Fixed, ships with the app, not editable by users. Demonstrates an intended view of the model.

**Saved Query**
A user-authored query persisted in the database, listed in the Saved Queries panel. May be parameterised. Distinct from a **Saved Perspective** despite the similar name: a Perspective is authored in the codebase and immutable at runtime; a Query is authored at runtime and stored as data. The two are separate features with separate UI, and the naming similarity is a known hazard — prefer the full term over "saved" alone.

A Saved Query may also be **curated**: authored by the developer in `cypher/04_saved_queries.cypher`, seeded into the database, and marked `createdBy: 'curated'`. It is still a Saved Query — data, listed in the panel, runnable and parameterisable like any other — not a Saved Perspective, which lives in the codebase. Curated ones exist so the panel demonstrates itself on a deployment where visitors cannot save.

**Sample graph**
A small built-in graph the explorer serves when the live database is unavailable or unconfigured, so the app is never broken — only reduced. Not a subset of the real data; a deliberately minimal stand-in.

**Degraded**
Serving the sample graph because the live database could not answer, as distinct from serving it because no database was configured. A degraded deployment is expected to recover on its own.
