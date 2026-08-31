import { NextResponse } from 'next/server';
import { deleteSavedQuery } from '../../../../lib/savedQueries';
import { attemptWrite, writeUnavailable } from '../../../../lib/dataSource';

export const dynamic = 'force-dynamic';

export async function DELETE(request, { params }) {
  const { id } = params;

  const written = await attemptWrite(() => deleteSavedQuery(id));
  if (!written.ok) {
    const { status, error } = writeUnavailable(written.reason);
    return NextResponse.json({ error }, { status });
  }
  if (!written.data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
