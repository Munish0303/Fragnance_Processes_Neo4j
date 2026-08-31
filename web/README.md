# F&F Graph Explorer — a Bloom-style web app (Next.js + Neo4j + Vercel)

An interactive graph explorer for the Flavour & Fragrance Neo4j graph — search with fly-to, click-to-expand, saved "perspectives", a **no-code pattern builder** (drag/click labels + relationships to compose a query), and a read-only Cypher box. Deploys to Vercel.

> **Runs with zero config.** Unless `NEO4J_URI`, `NEO4J_USER` and `NEO4J_PASSWORD` are *all* set — and the database answers — the app serves a small built-in **sample** F&F graph so you can try every feature immediately. Add `.env.local` (below) to use your real Aura data — and if a configured database stops answering, the app degrades back to the sample graph with a banner rather than erroring. See [Deploy to Vercel](#deploy-to-vercel).

## Architecture (why it's safe)

```
Browser (force-graph UI)  ──fetch JSON──▶  Next.js API routes  ──neo4j+s──▶  Aura
  app/page.js                              app/api/*/route.js    (server only)
  components/GraphView.js                  lib/neo4j.js
```

- **Credentials never reach the browser.** The Aura URI/user/password live in **server-side env vars** and are used only inside API routes (`lib/neo4j.js`). The client only ever sees JSON.
- **All queries are read-only.** Routes use `session.executeRead(...)`, and the `/api/cypher` route additionally rejects write/admin keywords — so the public app can't mutate your database.
- **Parameterised queries** (`$q`, `$id`) — no string concatenation into Cypher.

### API routes
| Route | Method | Purpose |
|---|---|---|
| `/api/meta` | GET | Label + relationship counts (legend/stats) |
| `/api/graph` | GET | Full graph (nodes + links) |
| `/api/search?q=` | GET | Name / id / CAS search |
| `/api/expand` | POST | Neighbours of a node (click-to-expand) |
| `/api/cypher` | POST | Read-only Cypher → subgraph (guarded and bounded) |
| `/api/saved-queries` | GET / POST | List saved queries; create one (gated — see [write gate](#saved-query-write-gate)) |
| `/api/saved-queries/[id]` | DELETE | Delete a saved query (same gate) |
| `/api/keepalive` | GET | Daily cron ping that stops Aura pausing (requires `CRON_SECRET`) |

## Run locally

```bash
cd web
npm install
cp .env.local.example .env.local     # then edit .env.local with your Aura details
npm run dev
```

Open http://localhost:3000.

`.env.local`:
```
NEO4J_URI=neo4j+s://xxxxxxxx.databases.neo4j.io
NEO4J_USER=neo4j
NEO4J_PASSWORD=your-aura-password
NEO4J_DATABASE=neo4j
```

## Deploy to Vercel

The live deployment is a public portfolio piece: strangers, no login, running
unattended and indefinitely on Aura Free. Everything below exists because of
that. Push to the default branch and Vercel rebuilds — no CLI, no laptop.

**Project settings (set once, in the Vercel dashboard):**

| Setting | Value | Why |
|---|---|---|
| Root Directory | `web` | The repo root keeps `cypher/`, `loader/` and `docs/`; Vercel builds the app subdirectory. Deliberately *not* in a root `vercel.json` — Vercel cannot read root directory from that file, and a config that looks authoritative but isn't is worse than none. |
| Node.js version | 24.x | Pinned by `engines.node` in `package.json`, so the build runs the runtime this was tested on. |

The cron schedule *is* version-controlled, in [`vercel.json`](vercel.json).

### Environment variables

Set these in **Settings → Environment Variables**. Missing ones don't crash the
deployment — they change what it does, which is why this is a checklist:

| Variable | Required | Effect if absent |
|---|---|---|
| `NEO4J_URI` | yes | Serves the sample graph |
| `NEO4J_USER` | yes | Serves the sample graph |
| `NEO4J_PASSWORD` | yes | Serves the sample graph |
| `NEO4J_DATABASE` | no | Defaults to `neo4j` |
| `CRON_SECRET` | yes | The keep-alive refuses every call, including the cron's — the instance will pause |
| `ALLOW_SAVED_QUERY_WRITES` | no | Saved-query create/delete stay refused (the intended public setting) |
| `QUERY_MAX_NODES` | no | Defaults to 1500 |
| `QUERY_MAX_RELATIONSHIPS` | no | Defaults to 4000 |
| `QUERY_TIMEOUT_MS` | no | Defaults to 10000 |

All three of URI, user and password must be present for the app to consider
itself configured. A half-filled environment is treated as *unconfigured* and
serves the sample graph, rather than as configured and crashing on the first
query.

> **How to tell which one you got:** every dual-source response carries a
> `source` (`live` or `sample`) and, when degraded, a `reason`. `GET /api/meta`
> is the quickest check, and the UI banner renders from the same fields — so a
> misconfigured deploy is visible from the app itself, not only from the logs.

### Degradation: a paused database is not a broken page

`lib/dataSource.js` is the only place that decides live-vs-sample. It serves
Aura when Aura answers, and the built-in sample graph when Aura is
unconfigured, unreachable, or refuses the credentials. Failures are classified:

- **Infrastructure** — service unavailable, session expired, connection refused
  or timed out, authentication rejected → degrade to the sample graph, with the
  reason reported.
- **Query** — Cypher syntax errors, constraint violations, anything
  attributable to the request → propagate as an error. Answering a malformed
  query from sample data would be a lie, and would hide real bugs.

The visitor sees a banner that distinguishes the three sample states, because
they are not the same situation: *unconfigured* (nothing is wrong, no retry
offered), *degraded* (the instance is waking — retry) and *misconfigured*
(credentials refused — needs an operator, not a retry). Arbitrary Cypher run
against the sample graph is only approximated, and says so.

### Query bounds

The Cypher box is public, so that path — arbitrary Cypher and saved queries
alike — is bounded server-side in `lib/queryBounds.js`: a maximum returned node
count, a maximum relationship count, and a timeout enforced as the
transaction's own timeout, so the *database* cancels an over-long query rather
than the app abandoning one that keeps running. Exceeding a bound returns a
specific message naming the limit (413 for the counts, 504 for the timeout) —
never a truncated result presented as the whole answer. Defaults are 1500
nodes, 4000 relationships and 10 s; override per deployment with the env vars
above. Junk, zero or negative values fall back to the default, so a mistyped
variable cannot silently remove a bound.

The write-keyword guard in `lib/cypherSafety.js` is separate and unchanged, and
answers a different question: it blocks *mutation*, while these bounds cap what
a read is allowed to *cost*.

### Saved-query write gate

Listing and running saved queries is always available. **Creating and deleting
are off unless `ALLOW_SAVED_QUERY_WRITES` is explicitly set to one of `true`,
`1`, `on` or `yes`.** The public deployment leaves it unset, so visitors can
browse and run the curated queries but cannot write to or destroy them.

Enforcement is in the API routes (`attemptWrite` in `lib/dataSource.js`), not
in the UI — the disabled Save button with its explanation is a courtesy, and
calling `POST /api/saved-queries` directly gets the same 403. To enable writes
on a trusted deployment, set the variable and redeploy; no code change.

### Keep-alive cron

Aura Free **pauses after 3 days of inactivity**, and an instance that stays
paused for **90 days is permanently deleted**. An unvisited portfolio link
therefore loses its database in about three months — not asleep, gone.

[`vercel.json`](vercel.json) registers a daily cron against `/api/keepalive`,
which runs one bounded `count(n)` against the live database. Daily leaves a 3×
margin against the pause window, so the instance never pauses and never starts
the deletion clock. Vercel Hobby permits only daily crons and fires them at an
arbitrary minute within the scheduled hour; both are fine here.

The endpoint requires `Authorization: Bearer $CRON_SECRET` — Vercel sends this
automatically — and refuses everything when `CRON_SECRET` is unset, so it is
never a free anonymous query trigger. It reads live-only and never falls back
to the sample graph: a ping answered from sample data would report success
while the real instance slept its way to deletion. Every outcome is logged
(failures at `error` level), so a persistently failing keep-alive is
discoverable in Vercel's logs well before the 90-day clock matters.

Degradation remains the backstop for when the cron fails or the instance is
lost anyway.

### Reseeding a fresh Aura instance

If the instance is ever lost or rebuilt, this is the full recovery path. Run
the three files in order, in Neo4j Browser or via `cypher-shell`:

1. [`cypher/01_schema.cypher`](../cypher/01_schema.cypher) — constraints and indexes.
2. [`cypher/02_data.cypher`](../cypher/02_data.cypher) — all domain nodes and relationships.
3. [`cypher/04_saved_queries.cypher`](../cypher/04_saved_queries.cypher) — the curated `:SavedQuery` nodes the panel lists.

All three are safe to re-run: the schema file guards every constraint and index
with `IF NOT EXISTS`, and the two data files `MERGE` on stable ids. Step 3
matters most here — writes are gated off in public, so without it the Saved
queries panel comes back empty and demonstrates nothing.

Then update `NEO4J_URI` / `NEO4J_PASSWORD` in Vercel and redeploy. Until you
do, the deployment serves the sample graph with the degraded banner rather than
erroring.

## Using it
- **Search** an ingredient/process/CAS → the camera **flies to** the node (a single match jumps straight there); click any result to focus it.
- **Click a node** → see its properties and auto-expand its neighbours.
- **🧩 Pattern builder** → drag (or click) **Label** and **Relationship** chips to compose a pattern like `(Ingredient)-[:INTERACTS_WITH]->(Ingredient)`; click a relationship token to flip its **direction** (→ / ← / —), type a name filter on any node, watch it compile to Cypher live, then **Run pattern**. No Cypher typing required.
- **Saved perspective** dropdown → curated subgraphs (fixatives, SFE window, production chains…).
- **Cypher (read-only)** box → run your own `MATCH … RETURN` and draw the result.
- **Fit** / **Reset view** buttons to reframe.

## Tech
Next.js 14 (App Router) · neo4j-driver 5 · react-force-graph-2d · Vercel serverless functions.

## Dev note
Don't run `npm run build` while `npm run dev` is running — they share the `.next` folder and it will corrupt the dev server (`Cannot find module './xxx.js'`). If that happens, stop both, `rm -rf .next`, and restart.
