# 03: Autocomplete-scoped parameter inputs

**What to build:** Replace ticket 02's plain-text parameter inputs with autocomplete: as a user types into a saved query's parameter field, they see real matching node names, scoped to that parameter's tagged node label when one was set at save time. Pure UX upgrade — the underlying run mechanism (params object passed to `/api/cypher`) is unchanged.

**Blocked by:** 02 (Parameterized saved queries — author and run)

**Status:** done

- [x] `GET /api/search` accepts an optional `label=` query param that filters matches to a single node label.
- [x] Omitting `label=` preserves today's existing cross-label search behavior — no regression to the main search bar.
- [x] Each parameter fill-in input in the Saved Queries panel is autocomplete-backed, suggesting real matching node names as the user types.
- [x] A parameter tagged with a node label at save time only shows suggestions from that label; an untagged parameter searches across all labels.

## Comments

**Implementation notes:**
- The label filter is passed as a query parameter and matched with `$label IS NULL OR $label IN labels(n)` — never built into the query's label syntax — so there's no injection surface and it composes with the existing free-text `CONTAINS` matches.
- `lib/sample.js`'s `sampleSearch(q, label)` mirrors the same `labels(n)`-membership semantics (`n.labels.includes(label)`, not an exact primary-label match) so demo mode and a real Neo4j give identical filtering behavior.
- New `components/ParamAutocomplete.js` is a small debounced (200ms) autocomplete input, used for every parameter row in `SavedQueriesPanel`. It requests `/api/search?q=...&label=...` (label omitted when the parameter has no `nodeLabel` tag), guards against out-of-order responses landing after a newer keystroke, and closes on outside-click/Escape. The suggestion list opens **upward** (`bottom: 100%` in `globals.css`) rather than downward, since this input only ever lives in the bottom-docked Saved Queries panel where downward space is clipped by the viewport edge — confirmed by manual testing that the default downward placement was clipped.
- Full test suite: 55/55 passing (7 new tests in `app/api/search/route.test.js`, covering blank query, cross-label search, label-scoped search, a known-ingredient lookup, a label/term mismatch returning empty, and both sample-mode equivalents).
- Manually verified end-to-end in the browser: saved `MATCH (i:Ingredient {name: $ingredient}) RETURN i` tagged with node-label "Ingredient", opened the Saved Queries panel, typed "lav" into the parameter input, confirmed the dropdown suggested only "Lavender Essential Oil" (scoped to Ingredient), clicked it, and ran — correctly drew exactly that one node, proving the autocomplete-picked value flows through to real parameterized execution.
- `npm run build` clean.
- **Code review:** `/code-review` run adapted for this repo's no-git setup (two parallel sub-agents reviewing file contents directly against the ticket/spec and the codebase's existing conventions, since no `CODING_STANDARDS.md` exists). Both axes independently converged on the same finding — `sampleSearch`'s label filter used an exact primary-label match while the real Cypher path matched any of a node's labels — which was fixed (see above). No other findings warranted a change; the Spec axis reported no missing or incorrectly-implemented requirements, and the Standards axis's other note (autocomplete's URL-building duplicating a fragment of `page.js`'s `doSearch`) was left as-is — a judgment call, not a hard violation, and too small a duplication to justify a shared helper.
