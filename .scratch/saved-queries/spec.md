# Spec: Saved Queries

Status: ready-for-agent

## Problem Statement

Anyone using the F&F Graph Explorer who writes a query — either typed directly into the read-only Cypher box, or composed with the no-code Pattern Builder — has no way to keep it. The app only offers a fixed, developer-curated "Saved perspective" dropdown; a user's own query is gone the moment they navigate away, and there's no way to write one query that a colleague can reuse later with a different node name (e.g. re-running "find fixatives for an ingredient" against a different ingredient each time means re-typing or re-building the whole query from scratch).

## Solution

Let any user save a Cypher query — built via the Cypher box or the Pattern Builder — together with a short name and a plain-English description, so it appears in a new, shared "Saved Queries" panel that anyone can browse, run, or delete. No login exists in this app and none is being added: the list is shared and open to everyone, the same trust model the app already uses for the Cypher box.

Saved queries can be parameterized in a Neo4j Bloom-style way: the creator marks a blank directly in the Cypher as a real parameter (`$ingredient`), the app auto-detects it, and the description can reference the same blank (`"Show fixatives for {ingredient}"`) so the placeholder is self-documenting. When someone runs a saved query later, they get an autocomplete-backed input for each detected parameter — optionally scoped to a node label for tighter suggestions — fill it in, and the query runs and draws its result exactly like the Cypher box does today.

The app's UI is also restructured (not just re-skinned) so the new panel has a proper home, separate from the existing curated preset dropdown.

## User Stories

1. As a user who wrote a Cypher query in the Cypher box, I want to save it with a name and description, so that I don't have to retype or re-derive it next time.
2. As a user who composed a query with the Pattern Builder, I want to save the compiled Cypher after reviewing/editing it, so that Pattern-Builder-originated queries can also be reused.
3. As a user saving any query, I want to review and edit the final Cypher in an editable box before it's saved, so that I can insert a `$parameter` in place of a literal value even when the query came from the Pattern Builder (which can't produce parameters on its own).
4. As a user saving a query, I want to give it a short name, so that it's identifiable in the Saved Queries list.
5. As a user saving a query, I want to write a natural-language description, so that other users understand what the query does without reading Cypher.
6. As a user writing the description, I want to use `{paramName}` placeholders that match the `$paramName` tokens in my Cypher, so that the description self-documents which values are fill-in-able.
7. As a user saving a query, I want the app to auto-detect `$paramName` tokens in my Cypher, so that I don't have to separately declare which parameters exist.
8. As a user saving a query with parameters, I want to optionally tag each parameter with a node label (e.g. `Ingredient`), so that autocomplete for that parameter only suggests relevant node names.
9. As a user saving a query, I want to optionally record my own name as the creator, so that others can see who made it, without needing to log in.
10. As any user of the app, I want to browse a list of all saved queries in a dedicated panel, so that I can find one relevant to what I'm investigating.
11. As a user browsing saved queries, I want to see each query's name and description, so that I can tell what it does before running it.
12. As a user running a saved query that has parameters, I want an input field per parameter (labeled from its description placeholder or raw token name), so that I know what value to provide.
13. As a user filling in a parameter, I want autocomplete suggestions of real matching node names as I type, so that I don't mistype a value and get an empty result.
14. As a user filling in a parameter tagged with a node label, I want suggestions limited to that label, so that I'm not shown irrelevant Process/Parameter names when filling in an Ingredient field.
15. As a user, I want to run a saved query with my parameter values substituted and see the resulting subgraph drawn on the canvas, exactly like running a query from the Cypher box today.
16. As a user, I want to save a query with no parameters at all, so that fixed, non-parameterized lookups are also supported.
17. As any user, I want to delete any saved query, not just my own, so that stale or broken saved queries can be cleaned up without needing an admin role.
18. As a user, I want the Saved Queries panel kept visually and functionally separate from the existing developer-curated "Saved perspective" dropdown, so that I don't confuse ad hoc user queries with the fixed built-in presets.
19. As a user attempting to save a query, I want the same read-only safety guard that already blocks write/admin Cypher keywords in the Cypher box to apply to the saved query text at save time, so that a saved query can never later be used to mutate the database.
20. As a user running the app against the built-in demo graph (no real Neo4j configured), I want the Save action hidden or disabled with a clear explanation, so that I'm not offered a feature that has nowhere to persist to.
21. As a user of the refreshed UI, I want the new Saved Queries panel to feel like a natural part of the app's existing layout (topbar, graph canvas, sidebar), so that the visual refresh reads as one coherent redesign rather than a bolted-on feature.
22. As a developer maintaining the app, I want saved-query writes scoped to a dedicated node type in Neo4j, so that this first write path can never touch or corrupt existing domain data (`Ingredient`, `Process`, `Parameter`, `OdorFamily`, `Equipment` nodes).
23. As a user, I want the saved queries list ordered newest-first, so that recently added queries are easy to find.
24. As a user saving a query, I want a parameter's label to default to its raw `$token` name if I don't customize it, so that saving a simple parameterized query requires no extra typing.
25. As a user, I want saved queries with multiple parameters (e.g. two ingredient names for a compatibility check) supported, so that reusable multi-value comparisons are possible, not just single-value lookups.

## Implementation Decisions

- **New API routes**: `POST /api/saved-queries` (create), `GET /api/saved-queries` (list, newest-first), `DELETE /api/saved-queries/[id]` (delete). `POST /api/cypher` is extended to accept an optional `params` object, passed straight through to the Neo4j driver as query parameters — no server-side string interpolation of parameter values into the Cypher text at any point.
- **New write-capable Neo4j helper** added to `lib/neo4j.js` — today's `readQuery` only opens `session.executeRead`. The new helper is narrowly scoped: it only ever constructs and runs a fixed `CREATE`/`DELETE` statement against `:SavedQuery` nodes. It must not accept or execute arbitrary write Cypher, so this first write path can't be repurposed into a general one.
- **New pure helper module** (e.g. `lib/params.js`), no I/O:
  - `detectParams(cypherText)` → de-duplicated array of raw `$token` names found via regex scan.
  - `buildParamSpec(tokens, overrides)` → merges detected tokens with creator-supplied label/node-label overrides, defaulting a parameter's label to its raw token name.
- **Data model** — `:SavedQuery` node properties: `id` (uuid), `name`, `description` (the NL text as authored, including any `{param}` placeholders — stored verbatim, not parsed or cross-checked against the Cypher), `cypher` (the final, reviewed Cypher text), `params` (JSON-encoded array of `{token, label, nodeLabel?}` — stored as a JSON string property since Neo4j node properties can't hold nested maps without APOC), `createdBy` (optional string), `createdAt` (`datetime()`).
- **Safety guard reuse**: the existing `FORBIDDEN` write/admin-keyword regex in `/api/cypher` is imported (not duplicated) into the new create route and applied to the submitted `cypher` before it's persisted, so an unsafe query is rejected at save time, not only at run time.
- **Autocomplete**: reuses the existing `GET /api/search?q=` route, extended with an optional `label=` query param to filter matches to a single node label when a saved-query parameter is tagged with one. Omitting it preserves today's cross-label search behavior.
- **Sample-mode guard**: the Save UI and the create/delete routes check the same `usingSample()` flag `lib/sample.js` already exposes, and short-circuit with an explicit "connect a real database to save queries" response instead of attempting a write with nowhere to persist to.
- **UI — new panel**: a "Saved Queries" panel component, sibling to the existing `PatternBuilder` component, toggled from the topbar the same way today's "🧩 Pattern builder" button works. Contains the browsable list (name, description, delete button per row) and, once a parameterized query is selected, inline autocomplete inputs built from its stored `params`, plus a Run button.
- **UI — save entry points**: a "💾 Save as…" action is added next to the Cypher box's existing Run button and next to Pattern Builder's "Run pattern" button. Both open the same save form: an editable Cypher review textarea (pre-filled with the query about to run), Name field, Description field, per-detected-parameter label/node-label inputs, and an optional Created-by field.
- The existing hardcoded "Saved perspective" `PRESETS` dropdown in `app/page.js` is left untouched — the new panel is additive, not a replacement, keeping curated presets and user-saved queries visually and conceptually distinct.
- **UI refresh scope**: restructure the topbar/sidebar layout so the new panel is a first-class element, not a bolted-on afterthought. Exact visual direction (color, typography, spacing) is left to implementation — no existing brand constraints were identified.

## Testing Decisions

- Good tests here assert observable behavior only (request in → response/state out), never internal Cypher string formatting or component internals.
- **No test framework currently exists** in `web/package.json` — this feature is the first to need one. Add one at implementation time (e.g. Vitest, for Next.js 14 App Router compatibility) rather than inventing a bespoke runner.
- **Single seam**: the new/changed API route handlers plus the pure `lib/` helpers they call. Next.js route handlers are plain async functions — importable and callable directly in tests, no running dev server required.
- **Pure logic** (`detectParams`, `buildParamSpec`, reuse of the existing `FORBIDDEN` regex) gets direct unit tests: no I/O, no mocking, fast.
- **Route/CRUD logic** (`POST`/`GET`/`DELETE /api/saved-queries`, extended `POST /api/cypher` with `params`) gets integration tests run against a **real local Neo4j test database** — no mocking of `neo4j-driver`, consistent with the fact that no mock/fake layer exists anywhere else in this codebase (Neo4j is already treated as ground truth). Tests create and delete their own `:SavedQuery` fixtures and must not depend on the existing domain data (`Ingredient`/`Process`/etc.) being present.
- Specific behaviors to cover: a created saved query round-trips through `GET`; a `DELETE` removes it and it disappears from `GET`; a `FORBIDDEN`-matching Cypher is rejected at save time; `POST /api/cypher` with a `params` object substitutes values correctly and returns the expected `{ nodes, links }` shape; the create/delete routes reject with a clear error when `usingSample()` is true.
- No UI/component tests specified — no frontend test tooling exists in this repo either. Manual verification in the browser is the acceptance path for the panel itself.

## Out of Scope

- Authentication, per-user accounts, or private saved queries — the shared, no-auth model is an intentional decision from the design discussion, not a placeholder for a later phase.
- LLM- or AI-assisted natural-language-to-Cypher translation — every saved query is authored manually by a human; this was explicitly considered and rejected during design.
- Renaming or in-place editing of an existing saved query — v1 supports create/list/run/delete only; changing a saved query means deleting it and saving a fresh one.
- Typed/numeric parameters or a parameter-type selector — all parameters are plain strings in v1.
- Ownership-based permissions — any user can delete or edit any saved query; there is no concept of "my queries" vs "someone else's."
- Merging saved queries into the existing "Saved perspective" `PRESETS` dropdown — the two stay separate, distinct UI elements.
- A localStorage or file-based fallback for saving while in sample/demo mode — Save is simply disabled in that mode.
- Validating that `{param}` names in the description match `$param` tokens in the Cypher — the description's placeholders are cosmetic text, not parsed or cross-checked against the actual Cypher parameters.

## Further Notes

- This is the **first write path** the app has ever had to Neo4j — every existing route only opens `executeRead` sessions. The new write helper is the highest-risk piece of this feature and should be reviewed specifically for the fact that it can never be handed arbitrary write Cypher, only ever a fixed `CREATE`/`DELETE` against `:SavedQuery` nodes.
- This spec's shape came out of a grilling session that started from an initial (incorrect) assumption of LLM-based NL→Cypher translation, then was explicitly corrected to a Neo4j-Bloom-style manual save-and-parameterize model. Worth knowing in case that context isn't otherwise visible to whoever picks this up.
- No `CONTEXT.md`/domain glossary exists yet for this repo (`/domain-modeling` hasn't been run). This spec uses plain descriptive terms already present in the existing README/codebase ("saved query", "parameter", "Cypher box", "Pattern Builder", "Saved perspective") rather than inventing new glossary terms.

## Comments
