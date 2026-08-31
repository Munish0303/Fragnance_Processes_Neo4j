# 07: Prepare the repository for a public push

**What to build:** Everything that has to be true before this repo is safe and presentable to publish — credential verification, the Node pin, the `.scratch/` prune, and documentation that describes the deployment that actually exists.

**Blocked by:** 01, 02, 03, 04, 05, 06 (docs describe the finished behaviour)

**Status:** ready-for-human

**Credential hygiene**

- [x] The working tree and the full commit history are checked for `.env` files and credential-shaped strings. Current audit: 59 tracked files, only `web/.env.local.example` is env-shaped, so history rewriting is expected to be unnecessary — but this is verified, not assumed.
- [x] Both `.gitignore` files are confirmed to exclude `.env.local` in practice, not just by inspection of the file.
- [x] `.claude/launch.json` is reviewed individually for local paths or tokens that shouldn't be published.

**Build config**

- [x] The Node major version is pinned via `engines` in `web/package.json` so Vercel builds on the runtime that was tested locally.

**`.scratch/` prune** (publishing it, per D7)

- [x] In `saved-queries/issues/01`, the "no local Neo4j instance was available, so tests run against the real Aura instance" note is rewritten as the decision it encodes: integration tests run against a real Neo4j rather than mocking the driver, with fixtures scoped to their own `:SavedQuery` nodes.
- [x] In the same file, the "this directory has no `.git` — no commits were made" note is removed: caveat-shaped and now factually stale.
- [x] The note recording that Vitest was introduced is left alone — it is a genuine decision, not a caveat.
- [x] No other `.scratch/` content is altered; the specs and tickets are the artifact being showcased.

**Documentation**

- [x] `web/README.md`'s deploy section is rewritten to match what was actually built: the environment-variable checklist, the degradation behaviour, the query bounds, the write gate and how to enable it, and the keep-alive cron.
- [x] The Aura Free lifecycle is documented accurately: pauses after 3 days idle, deleted after 90 days paused, and the keep-alive is what prevents both.
- [x] A reseed procedure is documented covering `cypher/01_schema.cypher`, `cypher/02_data.cypher`, and the saved-query seed from ticket 06, so a lost instance has a known recovery path.
- [ ] The root `README.md` gains the live URL near the top — for a portfolio piece the URL is the headline, not a footnote.
- [x] The root `README.md`'s local-install sections are reframed as the optional path, since the deployed URL is now the primary way to see the project.

## Comments

**Credential hygiene — verified, not assumed:**
- Full-history scan (`git log --all --diff-filter=A --name-only`) finds exactly one env-shaped path ever added: `web/.env.local.example`. The real `web/.env.local` exists on disk but has never been tracked, so **no history rewriting is needed**.
- A history-wide grep for credential-shaped strings (`neo4j+s://` hosts, `NEO4J_PASSWORD=`, AWS keys, bearer tokens) across every commit returns only the `xxxxxxxx` / `your-aura-password` placeholders in `.env.local.example` and `web/README.md`.
- `.gitignore` behaviour confirmed by `git check-ignore -v` rather than by reading the files: `web/.env.local` -> `web/.gitignore:5`, `.env.local` -> `.gitignore:10`, `web/.env` -> `web/.gitignore:4`, `.env.production.local` -> `.gitignore:11`. `git status --ignored` shows `web/.env.local` as ignored-and-untracked.
- `.claude/launch.json` reviewed: an npm `dev` launch config with a relative `--prefix web`. No absolute paths, no tokens. Safe to publish.

**Build config:**
- Pinned `"engines": { "node": "24.x" }` in `web/package.json` — the major this was developed and tested on. Verified against Vercel's published support matrix before pinning — 24.x is supported and is the current default for new projects (<https://vercel.com/docs/functions/runtimes/node-js/node-js-versions>) — so the pin cannot fail the build. Next 14.2's own tested matrix stops at Node 22, but the full suite and `npm run build` both pass on the local Node 24.14.1, which is the runtime this pin names.

**`.scratch/` prune:**
- Rewrote the test-DB note in `saved-queries/issues/01` as the decision it encodes; removed the stale `.git` note; left the Vitest note.
- Noticed but deliberately left alone, being outside this ticket's enumerated prune and its "no other `.scratch/` content is altered" instruction: the same file's code-review note opens with "no git diff available — reviewed file contents directly", which is caveat-shaped in the same way. Worth a follow-up decision.

**Documentation:**
- `web/README.md`'s deploy section fully rewritten: project settings (Root Directory, Node pin) with the reason root directory is *not* in a root `vercel.json`; an environment-variable checklist stating what each absent variable causes rather than just listing names; the degradation model and its three distinct sample states; the query bounds with their statuses and defaults; the write gate including how to turn it on; the keep-alive with the 3-day/90-day lifecycle and why it reads live-only; and the three-file reseed procedure. The stale CLI-vs-dashboard "Option A / Option B" instructions are gone — the deployment is push-to-deploy.
- The API-routes table gained the three routes it was missing (`/api/saved-queries`, `/api/saved-queries/[id]`, `/api/keepalive`).
- Root `README.md`: a "See it running" section is now the first thing after the brief, and the Neo4j-install / data-load / try-it sections are gathered under "Run it yourself (optional)" with a line saying so and pointing back at the live link.
- **Deferred (and why this ticket is `ready-for-human` rather than done):** the live URL itself does not exist yet - ticket 08 (`ready-for-human`) creates the Vercel project. The README carries a `TODO: paste the Vercel URL here after the first deploy` marker in its place; fill it in as part of 08 rather than leaving a fabricated link.

**Verification:** full suite 218 tests / 13 files green, `npm run build` exits 0 (4 static routes, 8 dynamic functions, 101 kB first-load JS).
