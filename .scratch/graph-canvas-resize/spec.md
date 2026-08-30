# Spec: Graph canvas doesn't resize back after side panel closes

Status: ready-for-human (fix shipped; recommend a quick manual sanity check in a real focused browser window — see issue 01)

## Problem Statement

Found incidentally while investigating a separate node-clickability bug (`.scratch/node-click-overlap/`), not yet independently confirmed with the reporter.

`GraphView.js` sizes its canvas from a `ResizeObserver` watching the wrapping `<div>` (`wrapRef`), storing the result in `size` state and passing it as the `width`/`height` props to `ForceGraph2D`. Opening the Pattern Builder panel narrows that wrapping div (it's a flex sibling), and the canvas correctly narrows too. But closing the panel again — restoring the wrapping div to its full width — does not restore the canvas: the DOM canvas element stays stuck at the narrower CSS width while its parent container is back to full width, leaving unused empty space and a graph rendered smaller than the available area.

Confirmed directly in the browser: after opening then closing Pattern Builder, `document.querySelector('.graph')` (and the canvas's own parent) measured 1216px wide, while the canvas element itself stayed at 816px — the width it had while the panel was open.

## Solution

Root cause: Chrome suspends `ResizeObserver` notifications (like `requestAnimationFrame`) while the tab is backgrounded (`document.hidden`). A panel toggle that happens to land while the tab is momentarily unfocused has its resize notification dropped, and Chrome never replays it once the tab is visible again — leaving `GraphView.js`'s `size` state (and therefore the canvas) stuck at its pre-toggle width.

Fixed in `web/components/GraphView.js`: alongside the existing `ResizeObserver`, added (1) a double-`requestAnimationFrame` re-measure keyed on the active-panel signal (`layoutSignal`, passed down from `activePanel` in `web/app/page.js`), and (2) a `visibilitychange` listener that re-measures and calls `setSize` the moment the tab regains visibility. See `issues/01-fix-stale-canvas-size.md` for the diagnosis and verification detail.

## Out of Scope

- The node-overlap clickability fix this was found alongside — tracked separately at `.scratch/node-click-overlap/`.

## Further Notes

- Surfaced during a grilling session for a different bug; the reporter asked for it to be logged separately rather than fixed in the same pass, since it's unrelated to node clickability.

## Comments

- 2026-08-30: See `.scratch/graph-canvas-resize/issues/01-fix-stale-canvas-size.md` — attempted repro with real Chrome via Playwright across six scenarios (plain toggle, rapid toggle, panel-switching, retina DPI, mid-animation toggle, window resize while panel open); the canvas resized correctly every time. Moved to `needs-info`: need the reporter to confirm exact conditions before implementing a fix, since the current `ResizeObserver` + `react-kapsule` prop-diffing path looks correct in every tested case.
