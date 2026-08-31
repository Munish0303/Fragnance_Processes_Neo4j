# 01: Single data-source seam with graceful degradation

**What to build:** One module that owns the decision of whether a request is served from live Aura or from the built-in sample graph, and that degrades to sample when Aura is unreachable rather than returning a 500. Every API route is refactored to call through it. This is the foundation ticket: tickets 02, 03, and 04 all attach to this seam.

**Blocked by:** None (start here)

**Status:** ready-for-agent

- [x] A new module exposes a read operation taking a live function and its sample equivalent, returning the result plus which source answered and, when degraded, a machine-readable reason.
- [x] The same module exposes a write operation that either permits the write or reports why it is unavailable (unconfigured / unreachable / writes disabled).
- [x] Driver errors are classified in one function: service-unavailable, session-expired, connection refused/timed out, and authentication-rejected degrade to sample; Cypher syntax errors, constraint violations, and other request-attributable failures propagate as errors with their existing status codes.
- [x] "Configured" requires `NEO4J_URI`, `NEO4J_USER`, and `NEO4J_PASSWORD` all present. A partially-configured environment serves sample rather than crashing on first query — the URI-set-but-password-missing case must not throw.
- [x] All six API routes (`/api/meta`, `/api/graph`, `/api/search`, `/api/expand`, `/api/cypher`, `/api/saved-queries` incl. `[id]`) call through the module; their `if (usingSample())` prologues and `try/catch → 500` blocks are removed.
- [x] `usingSample()` is removed rather than left in place, so there is exactly one notion of sample mode in the codebase.
- [x] `lib/sample.js` retains its sample data and sample query implementations but no longer decides when they are used.
- [x] Every response that can come from either source reports which source answered. `/api/meta`'s existing `sample` boolean is generalised, not duplicated by a parallel field.
- [x] The existing `WHERE NOT n:SavedQuery` filters in `/api/meta`, `/api/graph`, and `/api/search` are preserved through the refactor.
- [x] Unit tests inject live functions that succeed, that throw each class of infrastructure error, and that throw a query error, asserting the source and reason returned. No paused Aura instance is required to test the paused-Aura path.
- [x] Unit tests cover configuration detection across present/absent combinations of the three `NEO4J_*` variables.
- [x] Existing route tests still pass unchanged in behaviour.

## Comments

**Implemented.** `web/lib/dataSource.js` is the seam:

- `readWithFallback({ live, sample })` → `{ data, source, reason }`; `attemptWrite(live)` → `{ ok, data }` / `{ ok, reason }`; `writeUnavailable(reason)` maps a refusal to status + message so both saved-query routes phrase it identically; `sourced()` merges `source`/`reason` into a response body so the six routes report it in the same shape.
- `classifyDriverError()` is the single classification: `connection-refused`, `connection-timeout`, `service-unavailable`, `session-expired`, `authentication-rejected` degrade; anything else (syntax errors, constraint violations, plain bugs) is rethrown. Socket-level codes are checked before the `ServiceUnavailable` the driver wraps them in.
- `usingSample()` is deleted from `lib/sample.js`; the module keeps only data and sample query implementations.
- `/api/meta`'s `sample` boolean is replaced by `source` (`'live'|'sample'`) plus `reason`, and the frontend's four `meta.sample` reads become one derived `onSampleData` in `app/page.js`.
- Blanket `try/catch → 500` blocks are gone. `/api/cypher` keeps a catch that returns 400, because after `readWithFallback` only request-attributable errors can reach it. `/api/expand` and `/api/cypher` gained explicit 400s for malformed JSON bodies, which those catches had been absorbing.
- `attemptWrite` already reports `writes-disabled` from `ALLOW_SAVED_QUERY_WRITES`, defaulting to *enabled* so existing behaviour is unchanged. Ticket 03 flips that default and wires the UI.

Tests: `web/lib/dataSource.test.js` (41 unit tests — injected live functions cover every degradation class and all eight configuration combinations, no paused instance needed) and `web/app/api/meta/route.test.js` (3, source reporting live and sample). Full suite 99 passed; `npm run build` clean.

**Review fixes** (`/code-review`, both axes):

- `web/components/PatternBuilder.js` still read `meta.sample` — with the field gone its Save button stayed enabled on sample data. Migrated to the same derived `onSampleData`; that was the last consumer.
- `classifyDriverError` matched `/timed out|timeout/` against the message *before* looking at the driver code, so `Neo.ClientError.Transaction.TransactionTimedOut` — the error ticket 02's query timeout will raise — would have degraded to sample and hidden itself. Reordered: the two Security auth codes degrade, every other `Neo.*` code propagates (this also stops `Security.Forbidden` being read as an auth failure), and only then are connection failures considered, with the message regex narrowed to connection-acquisition wording.
- `/api/search`'s empty-query short-circuit now reports `source: null` rather than omitting the field.
- `lib/sample.js` comments say "sample graph" rather than "demo graph", matching `CONTEXT.md`. `web/README.md`'s zero-config claim corrected: it said "if no `NEO4J_*` env vars are set", which is no longer the rule.
- Declined: extracting the three-line JSON-body guard now shared by three routes (a helper whose only body is a try/catch), and deferring `ALLOW_SAVED_QUERY_WRITES` to ticket 03 (the `writes-disabled` reason is on this ticket's checklist and needs a mechanism to be testable; 03 flips its default and wires the UI).

Final: 103 tests passing, `npm run build` clean.
