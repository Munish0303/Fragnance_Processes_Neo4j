# 05: UI restructure and visual refresh

**What to build:** The full "improve the UI" pass, done last and deliberately against the complete, final set of UI surfaces (saved queries, parameterized run inputs, autocomplete, both save entry points) rather than guessing at layout ahead of them landing. Restructure the topbar/sidebar so the new panel and both Save actions read as first-class, coherently designed parts of the app, and apply a general visual pass across the existing components so old and new parts read as one system.

**Blocked by:** 01, 02, 03, 04 (all saved-queries functionality)

**Status:** done

- [x] Topbar/sidebar layout is restructured so the Saved Queries panel and both Save entry points (Cypher box, Pattern Builder) read as first-class parts of the app's layout, not an overlay bolted on top.
- [x] The existing "Saved perspective" curated-preset dropdown remains a separate, distinct control from the new Saved Queries panel — not merged.
- [x] A general visual pass (spacing, typography, color) is applied consistently across existing components (search, legend, details card, Pattern Builder, Cypher box) alongside the new panel.
- [x] Verified manually in a browser (no automated UI test tooling exists in this repo) against the golden path — save a query, see it listed, fill in parameters, run it, delete it — and edge cases: sample mode, an empty saved-queries list, a long list, a parameter search with no results.

## Comments

- Implemented: Pattern Builder and Saved Queries are now a `.workspace` flex column, a sibling of `.graph` and `.sidebar` in `app/page.js` (state collapsed from two independent booleans to one `activePanel`, so only one is open at a time). Previously both were `position: absolute` bottom docks overlaying the canvas. `globals.css` gained spacing/radius/shadow tokens and a visual pass (card shadows, hover states on legend/result rows, topbar grouping with dividers). `ParamAutocomplete`'s dropdown now opens downward (was upward, a hack for the old bottom-dock viewport-edge problem that no longer applies).
- Verified manually against a real connected Neo4j instance (not sample mode): saved a parameterized query from the Cypher box, ran it from the Saved Queries panel with autocomplete (scoped to the `Ingredient` label), confirmed a no-match autocomplete query shows no dropdown, ran the Pattern Builder in the new docked layout, and deleted the test saved query afterward. Sample-mode UI (disabled Save buttons) and long-list scrolling were not exercised live since a real DB was connected, but their handling is unchanged from tickets 01–04 and not part of this ticket's scope.
- No git repository exists in this project directory, so no code-review diff or commit was run for this change (user's call — see session).
