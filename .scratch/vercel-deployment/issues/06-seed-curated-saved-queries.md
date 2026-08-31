# 06: Seed curated saved queries

**What to build:** A version-controlled Cypher seed that creates the curated `:SavedQuery` nodes. With writes gated off (ticket 03), the Saved Queries panel is empty and the feature demonstrates nothing — this ticket is what keeps it a showcase rather than a disabled button. It is also what makes a reseeded Aura instance come back complete.

**Blocked by:** 03

**Status:** done

- [x] A new seed file under `cypher/` creates the curated `:SavedQuery` nodes.
- [x] It is idempotent — `MERGE` on a stable id, so re-running it never duplicates.
- [x] Content is drawn from the existing demonstrations in `cypher/03_sample_queries.cypher` (fixative recommendation, SFE operating window, production chains, and similar).
- [x] At least two seeded queries are parameterised, so a visitor who cannot save can still exercise the parameter inputs and autocomplete path end to end.
- [x] Parameterised seeds use `{paramName}` placeholders in their descriptions matching their `$paramName` tokens, per the existing convention.
- [x] Where useful, parameters are label-scoped so autocomplete suggests only relevant nodes.
- [x] Every seeded query passes the existing read-only safety guard.
- [x] Every seeded query returns a result comfortably inside the caps from ticket 02 — the curated examples must not trip the app's own limits.
- [ ] The seed is referenced in the reseed procedure documented in ticket 07, alongside `01_schema.cypher` and `02_data.cypher`.
- [x] Each seeded query is verified to actually run and draw against the real graph, not merely to parse.

## Comments

Seed: `cypher/04_saved_queries.cypher` — nine curated `:SavedQuery` nodes, `MERGE`d on stable `sq_*` ids, drawn from `cypher/03_sample_queries.cypher` and rewritten to return nodes and relationships so the app can draw them rather than tabulate them. Three are parameterised (`$ingredient`, `$process`, `$family`), each label-scoped so the visitor's autocomplete suggests only relevant nodes, each anchored on its parameter with `OPTIONAL MATCH` for the rest so a valid name always draws something instead of an empty canvas.

Tests: `web/tests/savedQuerySeed.test.js` (48) parses the seed and, per entry, asserts the read-only guard passes, declared params match the `$tokens` the Cypher actually uses, each param has a label and a nodeLabel, the description carries the matching `{token}`, and — against the real graph — that the query runs, draws nodes, and stays an order of magnitude inside the ticket-02 caps. Applied to the live Aura instance and verified through the app's own routes: nine curated queries listed in the intended order, `sq_ingredient_interactions` run through `POST /api/cypher` with `ingredient: 'Bergamot Essential Oil'` returned 4 nodes / 3 links, `source: live`. Re-running the seed reports `nodesCreated: 0`. Full suite 218 passed; `npm run build` clean.

The reseed-procedure checkbox is deliberately left open for ticket 07, which owns that section of `web/README.md`. The root `README.md`'s file tree and load procedure do already list `cypher/04_saved_queries.cypher`, since leaving a new file in `cypher/` out of a tree that enumerates the others would be stale on sight.

**Review fixes** (`/code-review`, both axes):

- `ord` renamed `panelOrder`; the confirmation query at the foot of the seed is scoped to `createdBy: 'curated'` so a visitor-saved query is not read back as seed.
- Ordering timestamps were `datetime() - duration(...)`, computed at run time and re-`SET` on every run — on a write-enabled deployment a reseed would have re-stamped all nine to "now" and silently pushed every visitor-created query below them. Anchored to a fixed epoch instead, so a re-run writes byte-identical values and the curated set keeps its relative order without moving against anything else.
- The seed parser in the test could have silently skipped an entry whose quoting had drifted, making the per-entry assertions vacuous for it; the parsed count is now checked against the number of entries in the file.
- Declined: adding a `:SavedQuery(id)` constraint to `cypher/01_schema.cypher` (the spec puts changes to the Cypher data files out of scope — worth its own ticket), and seeding the sample graph with these queries so the panel is populated when degraded (`/api/saved-queries` deliberately lists nothing in sample mode, decided in ticket 01).

