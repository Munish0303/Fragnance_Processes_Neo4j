import { NextResponse } from 'next/server';
import { readQuery, extractGraph } from '../../../lib/neo4j';
import { usingSample, sampleCypher } from '../../../lib/sample';
import { isForbiddenCypher } from '../../../lib/cypherSafety';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const { query, params } = await request.json();
    if (!query || !query.trim()) {
      return NextResponse.json({ error: 'query required' }, { status: 400 });
    }
    if (isForbiddenCypher(query)) {
      return NextResponse.json(
        { error: 'Only read-only queries are allowed.' },
        { status: 403 }
      );
    }
    if (usingSample()) return NextResponse.json(sampleCypher(query)); // demo mode
    // Passed straight through as driver params — never interpolated into the query text.
    const records = await readQuery(query, params || {});
    return NextResponse.json(extractGraph(records));
  } catch (e) {
    return NextResponse.json({ error: String(e.message || e) }, { status: 400 });
  }
}
