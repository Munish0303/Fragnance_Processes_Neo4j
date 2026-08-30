# 04: Save from Pattern Builder

**What to build:** Pattern Builder's "Run pattern" area gets the same "💾 Save as…" action the Cypher box has, opening the identical save form pre-filled with the compiled pattern's Cypher in the editable review box. This is what lets Pattern-Builder-originated queries become parameterized at all — Pattern Builder itself can't produce a `$param`, but the reviewer can hand-edit the pre-filled Cypher before saving.

**Blocked by:** 01 (Save, list, run, and delete unparameterized queries)

**Status:** done

- [x] "💾 Save as…" appears next to Pattern Builder's "Run pattern" button.
- [x] Clicking it opens the same save form used by the Cypher box, pre-filled with the currently-compiled pattern's Cypher in the editable review box.
- [x] A user can edit the pre-filled Cypher (e.g. replace a literal name with a `$param`) before saving.
- [x] A query saved from Pattern Builder behaves identically once saved to one saved from the Cypher box (same list entry, same run/delete behavior).
- [x] Pattern Builder's existing compile/run behavior is unchanged — this only adds the new Save entry point.

## Comments

**Implementation notes:**
- `PatternBuilder` gained one new prop, `onSaveAs`, and a "💾 Save as…" button placed after "Run pattern" in `builder-foot`, disabled under the same `!cypher || meta.sample` condition (with the same demo-mode tooltip) as the Cypher box's existing Save button. `app/page.js` wires it to `setSaveDialogCypher`, the same state the Cypher box already uses to open `<SaveQueryDialog>` — so both entry points share one dialog instance, one `submitSave` handler, and one `POST /api/saved-queries` call.
- No changes to `compile()`, token handling, or Run/Clear — purely additive.
- This is a pure UI-wiring ticket with no new pure-logic seam and no new route, so per the spec's Testing Decisions ("No UI/component tests specified... manual verification in the browser is the acceptance path") no new automated tests were added. Full suite: 55/55 still passing, `npm run build` clean.
- Manually verified end-to-end in the browser: built a one-node `Ingredient` pattern, clicked "Save as…", confirmed the dialog pre-filled with the compiled `MATCH (n0:Ingredient) RETURN n0 LIMIT 200`, hand-edited it to `MATCH (n0:Ingredient {name: $ingredient}) RETURN n0 LIMIT 200`, named and saved it, confirmed it appeared in the Saved Queries panel indistinguishable from a Cypher-box-saved entry (same row layout, same ticket-03 autocomplete-backed parameter input), and ran it with the value "Rose Absolute" — correctly drew exactly that one node. Also confirmed Pattern Builder's palette/strip state was untouched by the save (no reset of `tokens`).
- **Code review:** same two-parallel-sub-agent approach as ticket 03 (no git repo, so agents reviewed file contents directly against the ticket/spec and existing conventions). Spec axis: 0 findings. Standards axis: 1 judgment-call finding — the `!cypher || meta.sample` disabled condition and the `'Connect a real database to save queries.'` tooltip string are now duplicated between `app/page.js` and `PatternBuilder.js`. Left as-is: it's one string and one boolean condition duplicated across two sites, too small to justify a shared abstraction per this repo's minimal-abstraction preference (same call made for a similar small duplication flagged in ticket 03's review).
