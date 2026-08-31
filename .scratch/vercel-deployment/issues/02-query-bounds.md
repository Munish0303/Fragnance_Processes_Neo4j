# 02: Result cap and query timeout on the public read path

**What to build:** Server-side bounds on what a visitor's Cypher can cost. The write-keyword guard already blocks mutation but does nothing about expensive reads — `MATCH (a),(b),(c)` on an 80-node graph is a million rows, which will both hammer a free-tier Aura instance and lock up the force-graph renderer. Cap the result size, time the query out, and say clearly which limit was hit.

**Blocked by:** 01

**Status:** done

- [x] A maximum returned node count and relationship count are enforced server-side on the read path.
- [x] A query timeout is enforced via the driver's transaction configuration, so the query is cancelled server-side — not via a racing timer that abandons a query which keeps running.
- [x] Both limits are named constants in one place, not literals at call sites, so tuning them is a single edit.
- [x] Exceeding either limit produces a distinct, catchable error identifying which limit was hit — not a generic 500 and not a silently truncated success.
- [x] The UI surfaces that error as a specific message (result too large / query timed out), distinguishable from a syntax error and from the degraded-database message.
- [x] The cap applies to the arbitrary-Cypher path and to saved-query execution, since a seeded query with a user-supplied parameter can also return an unbounded result.
- [x] The Cypher box remains visible and usable — this ticket bounds it, it does not hide it.
- [x] Tests set a deliberately low cap via configuration and assert the specific cap error, rather than needing a genuinely huge result to trigger it.
- [x] A test asserts a normal query well under the limits is unaffected.
