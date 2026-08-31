# 04: Degraded-state banner in the UI

**What to build:** Tell the visitor, calmly and clearly, when they are looking at the fallback sample graph instead of the real one — and give them a way to retry. Without this the degradation from ticket 01 is invisible, and a visitor mistakes 17 sample nodes for the full model advertised in the README.

**Blocked by:** 01

**Status:** done

- [x] A banner appears when the API reports the response was served from sample while credentials are configured (i.e. genuine degradation, not deliberate sample mode).
- [x] The banner explains the visitor is seeing a reduced demo graph because the live database is waking up. Tone is non-alarming — this is an expected state on a free-tier deployment, not an error.
- [x] The banner offers a retry that re-fetches rather than requiring a manual page reload or the original link.
- [x] A successful retry clears the banner and loads the live graph without a full reload.
- [x] When credentials are absent entirely (local dev with no `.env.local`), the messaging says the app is running on the built-in sample graph — a different, non-alarming message, not the "waking up" one.
- [x] Attempting arbitrary Cypher while degraded produces a message saying arbitrary Cypher needs the live database, so the feature doesn't read as broken.
- [x] The banner does not permanently occlude the graph canvas or block interaction with the sample data underneath.

## Comments

**Implemented.** `web/lib/sourceNotice.js` turns the `{ source, reason }` every dual-source response already carries (ticket 01's seam) into the wording the UI shows; `web/components/SourceBanner.js` renders it. The split keeps the decision testable without rendering React.

Three states, deliberately worded apart:

- `unconfigured` — "Running on the built-in sample graph". No retry: retrying cannot conjure credentials.
- `degraded` — "Showing a reduced sample graph", the live database is waking up. Retry offered.
- `misconfigured` (`authentication-rejected`) — added during review. Rejected credentials are not a nap; promising "under a minute" and a retry that can never succeed would be worse than the sample graph itself.

An unrecognised reason falls into `degraded` rather than silence — a visitor reading 17 sample nodes as the full model is the failure this ticket exists to prevent.

Retry re-runs the same `loadFull()` the app runs on mount (meta + graph, concurrently), so a recovery swaps in the live graph with no page reload; the banner is derived from `meta.source`, so it clears itself. `loadFull` now awaits its meta fetch before resolving, so the Retry button stops spinning only once the source has actually been re-reported.

The banner floats over the canvas in a `pointer-events: none` wrapper and is dismissible, so the sample graph underneath stays fully draggable — degrading to a graph you cannot touch would be worse than not degrading.

Arbitrary Cypher while on sample reports itself on both paths: a result is suffixed with "arbitrary Cypher needs the live database", and an empty result says "Nothing matched" plus the same line rather than the generic "returned no nodes", which would have read as the query's fault.

Verified against three running deployments: unreachable credentials (banner + retry), no credentials (sample wording, no retry), and the real Aura instance (no banner, 90-node graph).

Tests: `web/lib/sourceNotice.test.js` (8). Full suite 170 passed; `npm run build` clean.

**Review fixes** (`/code-review`, both axes):

- Glossary drift: "reduced demo graph" / "stand-in graph" became "sample graph", the term `CONTEXT.md` defines.
- `authentication-rejected` was being flattened into the "waking up" message (spec axis) — now its own `misconfigured` state.
- Dead `notice.reason` field and its `UNREACHABLE_REASONS` import deleted; the icon moved into the notice so `SourceBanner` never branches on `kind` itself.
- Zero-result Cypher on sample now carries the notice too, instead of the generic empty-result failure.
- Any dual-source response now corrects `meta.source` (`noteSource`), so an instance that falls asleep mid-session raises the banner on the next query rather than only on the next `/api/meta`.
- `await` in a `finally` after a `return` in the `try` replaced with a plain trailing `await`.
- Declined: dropping the dismiss button as scope creep. The checklist requires the banner not permanently occlude the canvas, and dismissal is how a visitor who has read it gets the corner back; it re-appears whenever the state changes.
