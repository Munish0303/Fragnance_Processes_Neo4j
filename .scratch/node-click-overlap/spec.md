# Spec: Graph nodes unclickable when overlapping

Status: ready-for-agent

## Problem Statement

In the main graph canvas (`GraphView.js`), clicking a node sometimes does nothing — the Details panel doesn't update and no expand happens — while clicking other nodes on the same screen works fine. Reported example: the "Solvent Extraction" Process node.

This was reproduced live against the real (non-demo) database: clicking dead-center on "Solvent Extraction" left the previously-selected node's details showing, unchanged, while clicking other nodes elsewhere in the same view correctly selected them. Visual inspection of the rendered canvas showed the actual mechanism — nodes in dense clusters render stacked closely enough to overlap (e.g. the "Woody" OdorFamily node was ~90% hidden under "Jasmine Absolute"; "Coumarin" was overlapped by two neighboring Ingredient nodes). "Solvent Extraction" sits in one of the densest clusters in the graph, which is why it — not some special property of that node — was the one that appeared unclickable.

`onNodeClick` (`GraphView.js:58`) is wired uniformly to every node via `react-force-graph-2d`, and clicks were confirmed to reach the canvas correctly (a raw DOM click listener fired with correct coordinates). The failure is a physics/layout problem, not a broken event handler: the force simulation has no collision force, so nothing stops two nodes from settling at nearly the same `(x, y)`. When that happens, the topmost node's disc (in both the visible canvas and `react-force-graph`'s internal pick canvas, painted via `nodePointerAreaPaint`) covers the click target of the node underneath it, at exactly the pixels a user would click.

Ruled out: duplicate/malformed data. A direct query against the live Neo4j database confirmed "Solvent Extraction" is an ordinary, single, well-connected Process node (7 relationships) — no duplicate-name nodes exist anywhere in the dataset (92 nodes checked).

## Solution

Add a collision force to the graph's force simulation so node discs can never fully or mostly overlap, guaranteeing every node keeps enough of a clickable margin regardless of local graph density — fixing the cause (overlapping layout) rather than working around it at the click-handling layer.

## User Stories

1. As a user viewing any query result (whole graph, a preset, a Cypher query, or a Pattern Builder result), I want every rendered node to stay clickable regardless of how dense that part of the graph is, so that I don't lose access to nodes that happen to fall in a crowded cluster.
2. As a user, I want this fix to apply automatically to every graph the app renders (not just the "whole graph" view), since `GraphView` is the single component used for all query results.

## Implementation Decisions

- `GraphView.js` already forwards a ref (`fgRef`) to the real `ForceGraph2D` instance specifically because `next/dynamic` doesn't forward refs — the same ref already used for `centerAt`/`zoom` in `focusOn` (`app/page.js`). Reuse it to reach the underlying d3 simulation via `fgRef.current.d3Force(...)`, which `react-force-graph-2d` exposes directly.
- Add a `'collide'` force once `ForceGraph2D` is mounted: `fgRef.current.d3Force('collide', forceCollide(r))`, where `r` is chosen to match (or slightly exceed) the existing hit-test radius already used in `nodePointerAreaPaint` (9px, `GraphView.js:80`) — not the smaller visual draw radius (6px, `GraphView.js:60`) — so the fix targets clickability specifically, with a couple of px of margin so discs don't just kiss at the boundary.
- `forceCollide` needs importing — check whether it's already available transitively through `react-force-graph-2d`'s own dependency on `d3-force-3d`/`d3-force`, before adding a new direct dependency to `web/package.json`.
- Set this once (e.g. in the existing "load the graph library client-side" `useEffect`, right after `ForceGraph2D` is set, or in a small dedicated effect keyed off it) — it only needs to be configured once per mount, not re-applied per render.
- No change needed to `onNodeClick`, `nodeCanvasObject`, or `nodePointerAreaPaint` — they're already correct; the simulation is the only thing being changed.

## Testing Decisions

- No pure-function/API-route logic is being added — this is a rendering/physics tuning change inside a `'use client'` canvas component. The existing Vitest suite covers `lib/` helpers and API routes only; there's no component/canvas test tooling in this repo (consistent with the prior Saved Queries spec's testing notes).
- Verification is manual: reload the whole-graph view, visually confirm previously-overlapping pairs (e.g. "Woody"/"Jasmine Absolute", "Coumarin" and its neighboring Ingredient nodes) now render with visible separation, and click several nodes that were previously in dense/overlapping clusters (including "Solvent Extraction") to confirm the Details panel updates correctly for each.
- Also re-check that normal, already-working clicks (sparser areas of the graph) still work and that the simulation still settles/cools down normally (`cooldownTicks={120}`) — i.e. the added force doesn't cause perpetual jitter.

## Out of Scope

- The separate stale-canvas-width bug found while investigating this (closing the Pattern Builder panel doesn't restore the graph canvas to full width) — tracked at `.scratch/graph-canvas-resize/`, not bundled into this fix.
- The Pattern Builder pattern-strip's node tokens having no `onClick` (unlike its relationship tokens, which cycle direction on click, `PatternBuilder.js:143-160`) — a real, separate click-asymmetry bug found during scoping, but explicitly out of scope: this spec covers only the main graph canvas, per the reporter's clarification that the issue is "in the whole view."
- Caption/label text overlap — captions are drawn below each node (`GraphView.js:75`) and can still visually overlap even once node discs don't; only disc (i.e. click-target) overlap is addressed here.
- Any click-layer workaround (bigger hit radius, click-to-cycle through stacked nodes, etc.) — the chosen direction is preventing overlap at the physics level instead.

## Further Notes

- This spec came out of a grilling session. Round 1 disambiguated scope (main graph canvas vs. Pattern Builder token strip vs. elsewhere) and confirmed this is a bug fix, not new behavior. Root cause was then established by live reproduction against the real (non-sample) database rather than by inspection alone — see Problem Statement for the specific repro.
- No `CONTEXT.md`/domain glossary exists for this repo yet; this spec uses the plain descriptive terms already present in the codebase and the prior Saved Queries spec.

## Comments
