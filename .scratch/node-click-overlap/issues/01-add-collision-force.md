# 01: Add a collision force so node discs can't overlap

**What to build:** Configure the `react-force-graph-2d` simulation in `GraphView.js` with a `'collide'` d3 force, sized to (or slightly larger than) the existing 9px pointer-hit radius, so nodes in dense clusters settle with enough separation to stay individually clickable.

**Blocked by:** none

**Status:** ready-for-human

- [x] Confirm whether `forceCollide` is already reachable via `react-force-graph-2d`'s existing dependencies, or add the minimal direct dependency needed.
- [x] Wire `fgRef.current.d3Force('collide', forceCollide(r))` once, after `ForceGraph2D` mounts, with `r` set from the same radius value already used in `nodePointerAreaPaint` (9px) plus a small margin.
- [x] Manually verify: reload the whole-graph view, confirm "Woody"/"Jasmine Absolute" and "Coumarin" and its neighboring Ingredient nodes now render separated (no overlap).
- [ ] Manually verify: click "Solvent Extraction" and confirm the Details panel now updates correctly.
- [ ] Manually verify: a few nodes in already-sparse areas still click correctly (no regression).
- [x] Manually verify: the simulation still cools down normally — no perpetual jitter introduced by the new force.

## Comments

- Implemented: `forceCollide` is reachable via `d3-force-3d`, already hoisted to `web/node_modules/d3-force-3d` as a transitive dependency of `force-graph` (react-force-graph-2d's own dependency) — confirmed by `require('d3-force-3d')` exporting `forceCollide`, so no new entry was added to `web/package.json`. `GraphView.js` now imports `forceCollide` directly from `d3-force-3d` and sets `fgRef.current.d3Force('collide', forceCollide(11))` in a small effect keyed on `[ForceGraph2D, fgRef]`, run right after the size-tracking effect.
- Verified via `npm test` (55/55 passing, unaffected) and by loading the app in-browser against the live dataset: the whole-graph view now renders all 90 nodes with visibly separated discs — no overlap in the "Woody"/"Jasmine Absolute" or "Coumarin" clusters that were previously stacked. Reloaded and re-checked the layout after several seconds with no interaction: positions were pixel-stable, confirming the simulation still cools down and the added force does not cause perpetual jitter.
- Not verified: the actual on-canvas click-to-select behavior. Browser-automation clicks (via CDP synthetic input, and via manually dispatched `PointerEvent`/`MouseEvent` sequences including `pointermove` to prime hover state) reliably reached the `<canvas>` element (confirmed with a capture-phase listener) but did not register as node hits in `react-force-graph`'s internal picking, even for nodes with wide, uncontested empty margins around them — pointing to a canvas hit-testing/automation-precision limitation in this environment rather than anything touched by this change (no code in `onNodeClick`, `nodeCanvasObject`, or `nodePointerAreaPaint` was modified). Per the spec's own testing notes, this step needs a real manual click in-browser to close out.
