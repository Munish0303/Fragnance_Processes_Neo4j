import { NextResponse } from 'next/server';
import { deleteSavedQuery } from '../../../../lib/savedQueries';
import { usingSample } from '../../../../lib/sample';

export const dynamic = 'force-dynamic';

export async function DELETE(request, { params }) {
  if (usingSample()) {
    return NextResponse.json({ error: 'Connect a real database to save queries.' }, { status: 400 });
  }
  try {
    const { id } = params;
    const deleted = await deleteSavedQuery(id);
    if (!deleted) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: String(e.message || e) }, { status: 500 });
  }
}
