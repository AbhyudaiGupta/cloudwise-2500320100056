import { NextResponse } from 'next/server';
import { ensureSchema } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(_request, context) {
  const { id } = await context.params;
  if (!id || !/^[a-zA-Z0-9_-]{3,40}$/.test(id)) {
    return NextResponse.json({ error: 'Invalid scenario ID.' }, { status: 400 });
  }

  try {
    const pool = await ensureSchema();
    const { rows } = await pool.query(
      `
        SELECT id, title, description, workload, result, created_at
        FROM scenarios
        WHERE id = $1
      `,
      [id]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Scenario not found.' }, { status: 404 });
    }

    const r = rows[0];
    return NextResponse.json({
      id: r.id,
      title: r.title,
      description: r.description,
      workload: r.workload,
      result: r.result,
      shareUrl: `/scenario/${r.id}`,
      createdAt: r.created_at,
    });
  } catch (err) {
    if (err.code === 'DB_NOT_CONFIGURED') {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error('GET /api/scenarios/[id] error:', err);
    return NextResponse.json({ error: 'Failed to load scenario.' }, { status: 500 });
  }
}

export async function DELETE(_request, context) {
  const { id } = await context.params;
  if (!id || !/^[a-zA-Z0-9_-]{3,40}$/.test(id)) {
    return NextResponse.json({ error: 'Invalid scenario ID.' }, { status: 400 });
  }

  try {
    const pool = await ensureSchema();
    const result = await pool.query(`DELETE FROM scenarios WHERE id = $1 RETURNING id`, [id]);
    if (result.rowCount === 0) {
      return NextResponse.json({ error: 'Scenario not found.' }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    if (err.code === 'DB_NOT_CONFIGURED') {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error('DELETE /api/scenarios/[id] error:', err);
    return NextResponse.json({ error: 'Failed to delete scenario.' }, { status: 500 });
  }
}
