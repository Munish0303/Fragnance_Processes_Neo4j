# Spec: Vercel Deployment

Status: ready-for-agent

> **Decisions confirmed by the author** (grilling rounds 1 and 2, all settled):
>
> - **D1 — Audience: public portfolio piece.** A project/skill showcase for anyone visiting the author's GitHub. Lifespan **indefinite**, audience **strangers**, and they will poke at it.
> - **D2 — Data source: Aura Free, with degradation.** Points at a Neo4j Aura Free instance holding the real graph from `cypher/02_data.cypher`, degrading to the built-in sample graph when Aura is unreachable.
> - **D3 — Deploy mechanism: public GitHub + Vercel dashboard**, Root Directory = `web`, push-to-deploy, stable URL.
> - **D4 — Saved-query writes: off by default**, behind an env flag. Visitors browse, search, expand, run read-only Cypher, and run pre-seeded saved queries; they cannot create or delete.
> - **D5 — Keep the instance alive: daily Vercel cron.** A scheduled lightweight query prevents the instance from ever pausing. Degradation from D2 remains the backstop.
> - **D6 — Abuse control: server-side result cap and query timeout** on the public Cypher path. The Cypher box stays visible.
> - **D7 — Repo contents: publish `.scratch/`, pruned.** The specs and tickets ship as process artifacts; notes that read as caveats rather than decisions are rewritten or removed first.

## Problem Statement

The F&F Graph Explorer only exists on one laptop. To show it to anyone, the viewer must install Neo4j Desktop, create a local DBMS, load two Cypher files, clone the repo, install npm dependencies, write an `.env.local`, and run a dev server — the entire README's sections 1 and 2. Nobody browsing a GitHub profile will do that. The work is invisible unless it is a URL.

The app is already *built* for Vercel: server-only API routes, no credentials in the browser, a documented deploy section, and a production build that compiles clean (`npm run build` exits 0). What is missing is everything that makes a deployment safe to leave running **unattended and indefinitely, in front of strangers** (D1):

1. **A paused database becomes a broken page.** The sample-graph fallback triggers on `NEO4J_URI` being *unset*, not on Aura being *unreachable*. Aura Free pauses after 3 days idle. A visitor arriving after a quiet week hits an instance mid-resume, and every route turns a driver failure into a `500`. They see an error, not a graph.
2. **An unvisited link dies permanently.** Aura Free deletes an instance after 90 days of remaining paused. A portfolio piece that nobody visits for three months is not merely asleep — its database is *gone*, and the showcase serves a 17-node toy forever, silently.
3. **A public URL exposes a write path.** Saved Queries lets any visitor create *and delete* `:SavedQuery` nodes in the live database, with no login, by design. That trust model was chosen for localhost.
4. **A public Cypher box is an uncapped cost.** The safety guard blocks write keywords but not expensive reads. An unbounded cartesian product or deep variable-length path on a free-tier instance is trivially reachable — `MATCH (a),(b),(c)` is a million rows on an 80-node graph — and the result streams back to a force-graph that will choke rendering it.
5. **The repo is not shareable as-is.** No git remote, one commit, and a `web/.env.local` holding live Aura credentials whose exclusion rests on a `.gitignore` nobody has verified.
6. **Config drift.** Node version, the `web/` subdirectory root, and the environment variables are documented in prose in `web/README.md` and enforced nowhere.

## Solution

Ship a public Vercel deployment backed by Aura Free that degrades instead of erroring, stays alive without attention, can't be written to or overloaded by strangers, and reads as a finished portfolio artifact.

**Graceful degradation.** One module owns what backs each request. It serves live Aura data when Aura answers; it serves the sample graph when Aura is unconfigured, unreachable, or refuses credentials; and it distinguishes those infrastructure failures from genuine errors — a malformed user query still returns an error, because quietly answering it from sample data would be a lie. When it degrades it says so, and the UI shows a banner explaining the visitor is seeing a reduced demo graph. The visitor always gets a working interactive graph, never a stack trace.

**Staying alive.** A daily Vercel cron job runs one trivial query against Aura. Daily is comfortably inside the 3-day pause window, so the instance never pauses, and therefore never reaches the 90-day deletion clock. Degradation remains the backstop for when the cron fails or the instance is lost anyway.

**Read-only in public.** Saved-query creation and deletion are gated behind an environment flag, off by default and enforced server-side in the API routes rather than by hiding a button. To keep the feature demonstrable rather than merely disabled, the database is pre-seeded with a set of curated saved queries — including parameterised ones — so a visitor can browse them, fill in autocomplete-backed parameter inputs, and run them against the real graph.

**Bounded queries.** The public Cypher path enforces a server-side cap on returned nodes and relationships and a query timeout, at the same seam as everything else. Exceeding either returns a clear message rather than a hang or a browser lock-up. This protects the visitor's experience as much as the database.

**A reproducible, presentable repo.** A verified-clean public first push, Node version pinned so Vercel builds what was tested, `.scratch/` pruned of caveat-shaped notes, and a README describing the deployment that actually exists — including how to reseed a fresh Aura instance if one is ever lost.

## User Stories

**The visitor**

1. As someone who found this on GitHub, I want to open one URL and see the F&F graph, so that I can judge the work without installing Neo4j, Node, or anything else.
2. As a visitor, I want the page to load in a few seconds, so that I don't assume it's broken and close the tab.
3. As a visitor arriving months after the last person, I want a working interactive graph even if the database is asleep or gone, so that a cold link never reads as abandoned work.
4. As a visitor on a degraded deployment, I want a clear, non-alarming banner saying I'm seeing a reduced demo graph, so that I don't mistake the sample's handful of nodes for the full model.
5. As a visitor seeing the degraded banner, I want a way to retry once the database has woken, so that I can reach the full graph without hunting for the link again.
6. As a visitor, I want to search an ingredient by name or CAS number and have the camera fly to it, so that the search feature is demonstrable without local setup.
7. As a visitor, I want to click a node and see its properties and neighbours expand, so that click-to-expand is demonstrable live.
8. As a visitor, I want to run the curated saved perspectives, so that I see the intended demonstrations without composing a query.
9. As a visitor, I want to use the no-code Pattern Builder, so that I can compose a query against the real graph without knowing Cypher.
10. As a visitor, I want to type my own read-only Cypher and see the subgraph drawn, so that I can probe the data model with my own questions.
11. As a visitor, I want to browse pre-seeded saved queries and run them, so that the Saved Queries feature demonstrates itself even though I can't add my own.
12. As a visitor running a pre-seeded parameterised query, I want autocomplete-backed inputs for its parameters, so that the parameterisation feature is visible and usable, not just described.
13. As a visitor who tries to save a query, I want the disabled Save control to explain that saving is off on the public demo, so that it reads as a deliberate choice rather than a bug.
14. As a visitor who writes an accidentally enormous query, I want a clear message that the result exceeded the limit, so that I understand what happened instead of watching the browser freeze.
15. As a visitor who writes a slow query, I want it to time out with an explanation, so that I'm not left staring at a spinner.
16. As a visitor running my own Cypher on a degraded deployment, I want to be told plainly that arbitrary Cypher needs the live database, so that I don't conclude the feature is broken when it's the database that's asleep.

**The author**

17. As the author, I want anonymous visitors unable to create saved queries in my live database, so that a public URL can't be used to write junk into it.
18. As the author, I want anonymous visitors unable to delete saved queries, so that nobody can destroy the curated examples the showcase depends on.
19. As the author, I want to enable writes with a single environment variable, so that collaborative use is available on a trusted deployment without a code change.
20. As the author, I want existing saved queries listable and runnable while writes are off, so that gating writes doesn't gut the feature's read value.
21. As the author, I want a set of curated saved queries seeded into the database from a version-controlled source, so that a reseeded instance comes back with the showcase intact rather than an empty panel.
22. As the author, I want my Aura instance pinged daily so it never pauses, so that the link stays warm without me remembering to visit it.
23. As the author, I want the keep-alive to be cheap and safe to call, so that the mechanism protecting the deployment isn't itself a liability.
24. As the author, I want to know if the keep-alive has been failing, so that I find out before the 90-day deletion clock runs out rather than after.
25. As the author, I want my Aura credentials only in Vercel's environment variables, so that they're never in the git history of a public repository.
26. As the author, I want verification before the first public push that no `.env` file or credential is included, so that publishing doesn't leak my database.
27. As the author, I want the repository public so a visitor can read the Cypher, the data model doc, and the app source alongside the running app, so that the deliverable and the demo are one artifact.
28. As the author, I want `.scratch/` published but pruned of notes that read as caveats rather than decisions, so that the process artifacts strengthen the showcase instead of undercutting it.
29. As the author, I want Vercel to build from `web/` while the repo root keeps `cypher/`, `loader/`, and `docs/`, so that deploying doesn't flatten a layout that is itself part of the deliverable.
30. As the author, I want the Node version pinned, so that Vercel's runtime matches what I tested and the build doesn't fail on a version I've never run.
31. As the author, I want pushing to the default branch to deploy automatically, so that a typo fix doesn't require my laptop and a CLI.
32. As the author, I want the environment variables documented as a checklist, so that project setup can't silently miss one and produce a permanently-sample deployment.
33. As the author, I want a deployment missing credentials to serve the sample graph rather than crash, so that a misconfigured deploy is still a working demo.
34. As the author, I want to tell from the app itself whether it's serving live or sample data, so that I can verify a deployment without reading Vercel logs.
35. As the author, I want the README's deploy instructions to match what was actually done, so that a future me doesn't follow stale prose.
36. As the author, I want the Aura pause and deletion lifecycle documented with a reseed procedure, so that a permanently cold link has a known recovery path rather than an improvisation.

**The maintainer**

37. As a developer maintaining this app, I want exactly one module deciding live-vs-sample, so that the fallback rule can't drift across six API routes the way the Cypher safety guard nearly did.
38. As a developer maintaining this app, I want the paused-Aura path covered by tests that don't require an actually-paused instance, so that degradation is verifiable in CI.
39. As a developer maintaining this app, I want a genuinely malformed query to still surface as an error rather than be masked by a fallback, so that degradation never hides real bugs.
40. As a developer maintaining this app, I want `NEO4J_URI` set without a password treated as unconfigured rather than crashing, so that a half-filled environment degrades instead of erroring.
41. As a developer maintaining this app, I want the write gate and the query caps enforced in the API routes, not the UI, so that neither can be bypassed by calling the endpoint directly.
42. As a developer maintaining this app, I want the caps expressed as named configuration rather than scattered literals, so that tuning them later is one edit.

## Implementation Decisions

**Single data-source seam.** A new module becomes the only place deciding whether a request is served from Aura or from the sample. It exposes a read operation — taking a live function and its sample equivalent, returning the result plus which source answered and why — and a write operation, which either permits or reports the reason it is unavailable (unconfigured, unreachable, or writes disabled). All six API routes are refactored to call through it; the per-route `if (usingSample())` prologues and `try/catch → 500` blocks are removed in favour of it. `lib/sample.js` keeps its data and its sample query implementations but stops deciding *when* they're used; `usingSample()` is removed rather than left as a second competing notion of sample mode.

**Error classification.** Two classes of driver failure. *Infrastructure* — service unavailable, session expired, connection refused or timed out, authentication rejected — degrades to sample. *Query* — Cypher syntax errors, constraint violations, anything attributable to the request rather than the connection — propagates as an error with its existing status code. This classification is one function, tested directly.

**Configuration detection.** "Configured" means URI, user, and password all present, not just the URI as `usingSample()` currently checks. Partial configuration is treated as unconfigured (serve sample), never as configured (crash on first query).

**Degradation is reported, not hidden.** Every response that can come from either source carries which source answered and, when degraded, a machine-readable reason. `/api/meta` already returns a `sample` boolean; this generalises that existing contract rather than adding a parallel one. The banner renders from this flag.

**Write gate.** Saved-query creation and deletion are gated on an environment variable, absent-or-false meaning refused. Enforced in the API routes; the UI reflects it by disabling Save with an explanation, but the UI is not the enforcement point. Listing and running are unaffected. The existing sample-mode write rejection stays — the gate is an additional condition, not a replacement.

**Seeded saved queries.** A version-controlled Cypher seed file under `cypher/` creates the curated `:SavedQuery` nodes, drawn from the existing demonstrations in `cypher/03_sample_queries.cypher` and including at least two parameterised examples so the parameter/autocomplete path is exercisable by a visitor who cannot save. It is idempotent (`MERGE` on a stable id), runs as part of the reseed procedure, and is the reason a rebuilt instance comes back complete.

**Query bounds.** The read path enforces a maximum returned node and relationship count and a query timeout, both named constants in one place rather than literals at call sites. Exceeding the cap returns a distinct, catchable error identifying which limit was hit, surfaced to the user as a specific message. The timeout is enforced via the driver's transaction configuration rather than a racing timer, so the query is actually cancelled server-side rather than abandoned while it continues to run.

**Keep-alive.** A dedicated lightweight endpoint runs a trivial query (a bounded count, not a graph fetch) and reports success. A daily Vercel cron invokes it. Because Vercel Hobby permits only daily cron frequency and fires at an arbitrary minute within the scheduled hour, the schedule is expressed as a daily expression and the exact firing time is treated as unimportant — daily has a 3× margin against the 3-day pause window. The endpoint is guarded so it is not a free anonymous query trigger: it checks Vercel's cron authorization secret and refuses unauthenticated calls. Its outcome is logged so a persistently failing keep-alive is discoverable.

**Repository and deployment.** The repo gets a remote and is pushed public. Vercel imports it with Root Directory `web` — a Vercel *project setting*, deliberately not expressed in a root `vercel.json`, because Vercel does not support configuring root directory from that file and a config that looks authoritative but isn't is worse than none. A `vercel.json` **is** added under `web/` for the cron schedule only. The Node major version is pinned via `engines` in `web/package.json`.

**Credential hygiene.** Before the first public push, the working tree and full commit history are checked for `.env` files and credential-shaped strings. Both `.gitignore` files already list `.env.local` and only `web/.env.local.example` is currently tracked; this is verified rather than assumed, because the cost of being wrong is a leaked live database. `.claude/launch.json` is reviewed individually for local paths or tokens.

**`.scratch/` pruning.** `.scratch/` is published. Two notes in `saved-queries/issues/01` are addressed first: the "no local Neo4j instance was available, so tests run against the real Aura instance" note is rewritten as the decision it actually encodes (integration tests run against a real Neo4j rather than mocking the driver, with fixtures scoped to their own `:SavedQuery` nodes), and the "this directory has no `.git`, no commits were made" note is removed as both caveat-shaped and now factually stale. The note recording that Vitest was introduced is a genuine decision and stays.

**Documentation.** `web/README.md`'s deploy section is rewritten to match what was done: the environment-variable checklist, the degradation behaviour, the query bounds, the write gate, the keep-alive, and the Aura pause/delete lifecycle with the reseed procedure covering `cypher/01_schema.cypher`, `cypher/02_data.cypher`, and the new saved-query seed. The root `README.md` gains the live URL near the top, since for a portfolio piece the URL is the headline.

**Vocabulary.** "Saved perspective" (curated, developer-authored presets in the dropdown) and "saved query" (`:SavedQuery` nodes in the panel) are distinct concepts under confusingly similar names. This spec renames neither but records the distinction; `CONTEXT.md` does not yet exist and should be created to pin these two terms alongside the five node labels and eight relationship types.

## Testing Decisions

**What makes a good test here.** Tests assert externally observable behaviour: what an API route returns for a given request and environment, and what the data-source module returns for a given live-function outcome. They do not assert that a particular internal function was called, nor mock the Neo4j driver to inspect the calls made to it. The existing route tests set the precedent — build a real `Request`, call the exported handler, assert on the parsed JSON body.

**Prior art.** `app/api/search/route.test.js`, `app/api/cypher/route.test.js`, and `app/api/saved-queries/route.test.js` are integration tests against a real Neo4j configured in `web/.env.local`, with env loaded by `tests/setup.js`. `lib/cypherSafety.test.js` and `lib/params.test.js` are pure unit tests of exported functions. Both styles are established; this work uses whichever fits.

**Modules tested.**

- *The data-source module* — unit tested by injecting live functions that succeed, that throw each class of infrastructure error, and that throw a query error, asserting which source answered and what reason was reported. This seam is what makes the paused-Aura path testable without a paused Aura instance, and is the primary reason for introducing it.
- *Configuration detection* — unit tested across present/absent combinations of the `NEO4J_*` variables, including the URI-without-password case that currently crashes.
- *The API routes* — extended at the existing seam: each reports its data source, degrades rather than 500s on infrastructure failure, and still errors on a genuine query error.
- *The write gate* — the saved-query create and delete routes refuse when the gate is off and permit when on, called directly rather than through the UI, since the point is that the gate doesn't depend on the UI.
- *Query bounds* — a query whose result exceeds the node cap returns the specific cap error rather than a truncated success or a generic 500; the limits are read from configuration, so a test can set a low cap rather than needing a genuinely huge result.
- *The keep-alive endpoint* — returns success when authorized, refuses an unauthorized call.

**Not tested by automation.** That the Vercel project's Root Directory is `web`, that its environment variables are populated, that the cron is registered and firing, and that the public repo contains no credentials. These are one-time setup facts verified by inspection and recorded in the README; automating them would test Vercel rather than this app.

## Out of Scope

- **Authentication or user accounts.** No login exists and none is being added. The write gate is a deployment-wide switch, not per-user authorisation.
- **Vercel password protection / SSO.** A portfolio link with a wall in front of it defeats its purpose.
- **Per-IP rate limiting.** The result cap and timeout (D6) address query *cost*; throttling request *volume* is a different mechanism, unnecessary at expected traffic, and would need storage the app doesn't have.
- **Aura Professional or any paid tier.** The keep-alive makes the free tier viable indefinitely.
- **Custom domain.** The default Vercel URL suffices.
- **CI running the test suite on push.** The existing tests need a live Neo4j and aren't CI-runnable; making them so is separate work.
- **Any change to the graph data model**, the Cypher data files, or the Python loader.
- **Any change to the Pattern Builder, GraphView rendering, or the saved-queries feature set** beyond the write gate and the seed.
- **Enlarging the sample graph.** It stays a deliberately small fallback; the keep-alive means it should rarely be seen.
- **Alerting on keep-alive failure.** The outcome is logged and discoverable; wiring up notifications is separate work.

## Further Notes

- Build verified clean before this spec: `npm run build` in `web/` exits 0 — four static routes, six dynamic serverless functions, 99.8 kB first-load JS. No build-level work is needed for Vercel.
- **Aura Free lifecycle, verified:** instances pause after **3 days** (72h) of inactivity and are permanently deleted after **90 days of remaining paused**. An earlier draft of this spec said 30 days; that was wrong. The daily keep-alive prevents the pause, and therefore never starts the deletion clock.
- **Vercel Hobby cron, verified:** limited to **once per day**; sub-daily expressions fail deployment with "Hobby accounts are limited to daily cron jobs", and invocations fire at an arbitrary minute within the scheduled hour. Both constraints are comfortably tolerable here.
- The saved-queries work already added `WHERE NOT n:SavedQuery` filters to `/api/meta`, `/api/graph`, and `/api/search` to keep infrastructure nodes out of the domain view. The route refactor must preserve them; losing one leaks `:SavedQuery` nodes into the visitor's first screen. The seeded saved queries make this more consequential, not less — there will now always be such nodes present.
- Current tracked-file audit: 59 files, and the only env-shaped file tracked is `web/.env.local.example`. The real `.env.local` has never been committed, so the public push does not require history rewriting — only verification.
- Ticket 08 (Vercel project setup) is `ready-for-human`: it is dashboard interaction and secret entry that an agent cannot and should not perform.

Sources for the verified lifecycle facts: [Neo4j Aura troubleshooting](https://neo4j.com/docs/aura/tutorials/troubleshooting/), [Why is my AuraDB Free Instance Paused](https://support.neo4j.com/s/article/4406830696083-Why-is-my-AuraDB-Free-Instance-Paused), [Vercel cron usage & pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing).
