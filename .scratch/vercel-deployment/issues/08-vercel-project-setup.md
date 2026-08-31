# 08: Create the GitHub repo and Vercel project

**What to do:** The human-only half of the deployment — creating the public repository, importing it into Vercel, and entering the Aura credentials. This is dashboard interaction and secret entry; an agent cannot and should not perform it.

**Blocked by:** 07

**Status:** ready-for-human

**GitHub**

- [ ] Create a public GitHub repository.
- [ ] Add it as a remote and push, only after ticket 07's credential verification has passed.
- [ ] Confirm on the GitHub web UI that no `.env.local` is present in the pushed tree.

**Vercel project**

- [ ] Import the repository in the Vercel dashboard.
- [ ] Set **Root Directory = `web`**. This is a project setting and cannot be configured from a root `vercel.json`.
- [ ] Add the environment variables for the Production environment: `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD`, `NEO4J_DATABASE`.
- [ ] Leave the saved-query write flag unset (writes off — the D4 default for a public deployment).
- [ ] Set the cron authorization secret used by ticket 05's keep-alive endpoint.
- [ ] Deploy.

**Verification after first deploy**

- [ ] The deployed app reports it is serving **live** data, not sample — confirming the credentials actually took.
- [ ] Search, click-to-expand, the Pattern Builder, and a read-only Cypher query all work against the real graph.
- [ ] The seeded saved queries appear and run, including the parameterised ones.
- [ ] The Save control is disabled with its explanation, and calling the create endpoint directly is refused.
- [ ] The cron appears registered in the Vercel dashboard.
- [ ] Replace the `TODO: paste the Vercel URL here after the first deploy` marker in the root `README.md`'s "See it running" section with the real deployment URL. Ticket 07 left the slot rather than inventing a link.
- [ ] Confirm after the first scheduled firing that the keep-alive actually ran and succeeded — a cron that silently never fires is the failure mode this whole mechanism exists to prevent.
