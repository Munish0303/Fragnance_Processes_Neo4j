# F&F Graph Explorer — a Bloom-style web app (Next.js + Neo4j + Vercel)

An interactive graph explorer for the Flavour & Fragrance Neo4j graph — search with fly-to, click-to-expand, saved "perspectives", a **no-code pattern builder** (drag/click labels + relationships to compose a query), and a read-only Cypher box. Deploys to Vercel.

> **Runs with zero config.** If no `NEO4J_*` env vars are set, the app serves a small built-in **sample** F&F graph so you can try every feature immediately. Add `.env.local` (below) to use your real Aura data.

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
| `/api/cypher` | POST | Read-only Cypher → subgraph (guarded) |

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

**Option A — Vercel CLI (from the `web` folder):**
```bash
npm i -g vercel      # if not already installed
vercel               # first run links/creates the project
```
Then add the environment variables (once):
```bash
vercel env add NEO4J_URI
vercel env add NEO4J_USER
vercel env add NEO4J_PASSWORD
vercel env add NEO4J_DATABASE
```
Deploy to production:
```bash
vercel --prod
```

**Option B — Git + Vercel dashboard:**
1. Push this repo to GitHub.
2. In Vercel → **Add New Project** → import the repo → **Root Directory = `web`**.
3. **Settings → Environment Variables**: add `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD`, `NEO4J_DATABASE`.
4. **Deploy.**

> Aura Free instances pause after inactivity — the first request after a pause may take a few seconds while it resumes.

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
