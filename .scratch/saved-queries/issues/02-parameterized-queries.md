# 02: Parameterized saved queries — author and run

**What to build:** A creator can write `$ingredient` in their Cypher and `{ingredient}` in the description when saving a query. The save form auto-detects `$token`s from the Cypher and lets the creator set a display label (defaulting to the raw token name) and optionally tag it with a node label. Anyone running that saved query later gets a plain-text input per parameter, fills it in, and the query runs with real substitution — never string-interpolated into the Cypher text.

**Blocked by:** 01 (Save, list, run, and delete unparameterized queries)

**Status:** done

- [x] `lib/params.js` exports pure, unit-tested `detectParams(cypherText)` (de-duplicated `$token` scan, no I/O) and `buildParamSpec(tokens, overrides)` (merges detected tokens with creator overrides, defaulting a parameter's label to its raw token name).
- [x] The save form auto-detects `$token`s in the reviewed Cypher and renders an editable label + optional node-label tag per detected parameter.
- [x] The Description field accepts free-text `{token}` placeholders; they're stored verbatim and are never validated or cross-checked against the Cypher's actual `$token`s.
- [x] The `:SavedQuery` node's `params` property stores the detected/authored parameter list (`token`, `label`, optional `nodeLabel`) as JSON.
- [x] Running a saved query with parameters shows one plain-text input per stored parameter (labeled per its spec) before Run is available.
- [x] `POST /api/cypher` accepts an optional `params` object and passes it straight through to the Neo4j driver as query parameters — no string interpolation of parameter values into the Cypher text at any point.
- [x] A saved query with multiple parameters (e.g. two ingredient names for a compatibility check) can be authored and run with all values substituted correctly.
- [x] A saved query with zero parameters still works exactly as it did in ticket 01 (no regression).
- [x] Integration tests cover: creating a query with detected params, running it with a `params` object, and confirming correct substitution and the expected `{ nodes, links }` result shape.

## Comments

**Implementation notes:**
- `params` is computed server-side in `POST /api/saved-queries` from `detectParams(cypher)` + `buildParamSpec(tokens, paramOverrides)` — the client's `paramOverrides` only supplies cosmetic label/nodeLabel metadata, never the token list itself, so a client can't claim parameters that aren't actually in the Cypher.
- Full test suite: 48/48 passing (added `lib/params.test.js`, extended `lib/savedQueries.test.js`, `app/api/saved-queries/route.test.js`, and a new `app/api/cypher/route.test.js` covering params substitution and a full save→run round trip).
- Manually verified end-to-end in the browser: saved `MATCH (i:Ingredient {name: $ingredient}) RETURN i` with the label "Ingredient name" and node-label tag "Ingredient", confirmed the parameter editor rendered correctly, then ran it from the Saved Queries panel with the fill-in value "Bergamot Essential Oil" — correctly drew exactly that one node, proving real driver-level substitution (not string interpolation).
- `npm run build` clean.

**Code review:** A `/code-review` (Standards + Spec, two parallel sub-agents, same no-git-diff approach as ticket 01) was launched but the user asked to close this ticket and stop before the review returned. Findings, if any, are deferred — not yet reviewed or applied. If picking this back up later, check for a completed review result before starting ticket 03.
