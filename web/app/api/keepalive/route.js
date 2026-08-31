import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { readQuery } from '../../../lib/neo4j';
import { readLiveOnly } from '../../../lib/dataSource';

export const dynamic = 'force-dynamic';

// Keeps the Aura Free instance from ever pausing. Aura pauses after 3 days of
// inactivity and permanently deletes an instance after 90 days paused, so an
// unvisited portfolio link loses its database in roughly three months. A daily
// Vercel cron (see web/vercel.json) hits this endpoint; daily leaves a 3×
// margin against the pause window, which is why the exact firing minute — one
// Vercel picks arbitrarily within the scheduled hour — does not matter.

// Its own timeout, deliberately not queryBounds(): those bound what a visitor's
// Cypher may cost, and retuning the UI's limits must not quietly retune the
// mechanism protecting the deployment. A count on this graph answers in
// milliseconds; a ping still unanswered after five seconds has told us what we
// needed to know.
const PING_TIMEOUT_MS = 5_000;

// Vercel's cron invocations carry `Authorization: Bearer $CRON_SECRET`. Without
// this check the endpoint would be a free anonymous query trigger on a public
// deployment. An unset secret refuses everything rather than opening up: a
// keep-alive that is loudly broken is recoverable, an open one is not.
function isAuthorized(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error('[api/keepalive] refused: CRON_SECRET is not set on this deployment');
    return false;
  }
  const header = request?.headers?.get('authorization') || '';
  const match = /^Bearer (.+)$/.exec(header);
  if (!match) return false;
  const given = Buffer.from(match[1]);
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ ok: false, source: null, reason: 'unauthorized' }, { status: 401 });
  }

  // readLiveOnly, never readWithFallback: a ping answered from the sample graph
  // would report success while the real database slept its way to deletion.
  const result = await readLiveOnly(async () => {
    // A bounded count, not a graph fetch: the mechanism protecting the
    // deployment must not itself be something worth pointing at the database.
    const records = await readQuery(
      'MATCH (n) RETURN count(n) AS count',
      {},
      { timeout: PING_TIMEOUT_MS }
    );
    return records[0]?.get('count') ?? 0;
  });

  // Logged either way — and a failure at `error`, because the whole point of
  // logging the outcome is that a persistently failing ping is discoverable
  // before the 90-day deletion clock matters rather than after.
  if (!result.ok) {
    console.error(`[api/keepalive] failed: ${result.reason}`);
    return NextResponse.json({ ok: false, source: null, reason: result.reason }, { status: 503 });
  }
  console.log(`[api/keepalive] ok: live database answered with ${result.data} nodes`);
  return NextResponse.json({ ok: true, source: 'live', reason: null, nodes: result.data });
}
