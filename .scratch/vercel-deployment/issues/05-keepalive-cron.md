# 05: Daily keep-alive cron so the instance never pauses

**What to build:** A lightweight endpoint that runs one trivial query against Aura, invoked daily by a Vercel cron. Aura Free pauses after 3 days idle and is permanently deleted after 90 days paused — so an unvisited portfolio link loses its database in roughly three months. A daily ping has a 3× margin against the pause window, and preventing the pause means the deletion clock never starts.

**Blocked by:** 01

**Status:** done

- [x] A dedicated endpoint runs a cheap bounded query (a count, not a graph fetch) and reports success or failure.
- [x] The endpoint verifies Vercel's cron authorization secret and refuses unauthenticated calls, so it is not a free anonymous query trigger on a public deployment.
- [x] A `vercel.json` under `web/` registers a daily cron against the endpoint. The expression must be daily — Vercel Hobby rejects sub-daily expressions at deploy time with "Hobby accounts are limited to daily cron jobs".
- [x] The exact firing minute is treated as unimportant; Vercel fires within the scheduled hour and the margin absorbs it.
- [x] The endpoint's outcome is logged so a persistently failing keep-alive is discoverable before the deletion clock matters.
- [x] The keep-alive does not itself degrade to sample — a ping answered from sample data would report false success and defeat the purpose. It must report failure when Aura is genuinely unreachable.
- [x] The root `vercel.json` is NOT used for Root Directory configuration (Vercel does not support it there); this file exists for the cron schedule only.
- [x] Tests assert the endpoint succeeds when authorized and refuses when not.
