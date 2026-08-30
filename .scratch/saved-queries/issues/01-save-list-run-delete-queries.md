# 01: Save, list, run, and delete unparameterized queries

**What to build:** A user writes or edits a Cypher query in the existing Cypher box, clicks a new "💾 Save as…" action, reviews/edits the Cypher in an editable box, and gives it a Name, a Description, and an optional Created-by name. Saving it makes it appear in a new "Saved Queries" panel (newest first), where any user — no login exists in this app — can run it (redrawing the graph exactly like the Cypher box does today) or delete it. This is the first write path Neo4j has ever had in this app; it must be scoped so it can only ever create/delete `:SavedQuery` nodes, never arbitrary write Cypher.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] The write/admin-keyword safety guard, currently a local unexported `FORBIDDEN` regex inside the Cypher route, is extracted into an importable module and reused (not duplicated) by the new save path.
- [x] "💾 Save as…" next to the Cypher box's Run button opens a form with an editable Cypher review box (pre-filled with the current query), Name, Description, and optional Created-by fields.
- [x] Saving persists a `:SavedQuery` node (`id`, `name`, `description`, `cypher`, `createdBy`, `createdAt`) via a new, narrowly-scoped Neo4j write helper that only constructs/runs fixed CREATE/DELETE statements against `:SavedQuery` nodes.
- [x] A query matching the safety guard's forbidden keywords is rejected at save time with a clear error, not only at run time.
- [x] The new "Saved Queries" panel lists all saved queries newest-first, showing name and description.
- [x] Any user can run a saved query from the panel; it re-executes and draws the resulting subgraph.
- [x] Any user can delete any saved query from the panel — no ownership restriction.
- [x] When the app is in sample/demo mode (no real `NEO4J_*` credentials, `usingSample()` true), the Save action and the create/delete routes are disabled/rejected with a clear "connect a real database to save queries" message instead of attempting a write.
- [x] `POST /api/saved-queries`, `GET /api/saved-queries`, and `DELETE /api/saved-queries/[id]` exist and are covered by integration tests against a real Neo4j database (no driver mocking), using their own fixtures, independent of existing domain data.
- [x] The existing "Saved perspective" curated-preset dropdown is untouched — the new panel is additive.

## Comments

**Implementation notes:**
- Test DB: no local Neo4j instance was available (bolt://localhost:7687 unreachable), so per user direction the integration tests run against the real Aura instance already configured in `web/.env.local`, scoped strictly to creating/deleting their own `:SavedQuery` fixtures.
- Git: this directory has no `.git` — per user direction, no commits were made for this work; files were edited in place.
- Also fixed, while implementing: `/api/meta`, `/api/graph`, and `/api/search` all did unfiltered `MATCH (n)`, which would have leaked `:SavedQuery` nodes into the legend, the main graph visualization, and search results. Added `WHERE NOT n:SavedQuery` to all three (not called out explicitly in the ticket, but required for the write path to not corrupt the domain-data browsing experience, per the ticket's own framing).
- Added a `sample: true/false` field to `/api/meta`'s response so the frontend can proactively disable the Save button in demo mode, rather than only rejecting after the fact.
- Test framework: none existed in this repo; added Vitest + `dotenv` (loads `.env.local` for tests) as this ticket's first need for one.

**Code review (`/code-review`, two-axis, no git diff available — reviewed file contents directly):**
- Standards axis found: duplicated `DB()`/session-construction logic between `lib/neo4j.js` and `lib/savedQueries.js` — fixed by extracting a shared `getSession(mode)` factory into `lib/neo4j.js`; and an error-status inconsistency (unexpected failures returning 400 instead of 500, inconsistent with `graph`/`meta`/`search`/`expand`) — fixed by separating validation-400s from a 500 catch-all around the actual Neo4j calls in both new routes.
- Spec axis found a real gap: the "💾 Save as…" button next to the Cypher box wasn't actually disabled in sample mode (only the API was guarded) — fixed, and manually re-verified in the browser by forcing sample mode (temporarily unsetting `NEO4J_URI`): the button now renders disabled with an explanatory hint. Also tightened `SavedQueriesPanel`'s empty-state copy, which referenced Pattern Builder saving (ticket 04, not yet built).
- Full suite (29 tests) and `npm run build` re-verified green after all fixes, against the restored real database.
