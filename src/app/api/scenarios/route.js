import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { ensureSchema } from '@/lib/db';
import { evaluateWorkload } from '@/lib/advisor';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const pool = await ensureSchema();
    const { rows } = await pool.query(`
      SELECT id, title, description, workload, result, created_at
      FROM scenarios
      ORDER BY created_at DESC
      LIMIT 100
    `);

    const scenarios = rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      workload: r.workload,
      result: r.result,
      shareUrl: `/scenario/${r.id}`,
      createdAt: r.created_at,
    }));

    return NextResponse.json({ scenarios });
  } catch (err) {
    if (err.code === 'DB_NOT_CONFIGURED') {
      return NextResponse.json({ error: err.message, scenarios: [] }, { status: 503 });
    }
    console.error('GET /api/scenarios error:', err);
    return NextResponse.json({ error: 'Failed to load scenarios from database.' }, { status: 500 });
  }
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const title =
    typeof body.title === 'string' && body.title.trim()
      ? body.title.trim().slice(0, 100)
      : typeof body.workload?.name === 'string' && body.workload.name.trim()
      ? body.workload.name.trim().slice(0, 100)
      : 'Saved Scenario';

  const description =
    typeof body.description === 'string' ? body.description.trim().slice(0, 400) : '';

  const workloadInput = body.workload || body;
  const computed = evaluateWorkload(workloadInput);
  if (!computed.valid) {
    return NextResponse.json(
      { error: 'Validation failed', details: computed.errors },
      { status: 400 }
    );
  }

  const id = crypto.randomBytes(5).toString('hex');

  try {
    const pool = await ensureSchema();
    const { rows } = await pool.query(
      `
        INSERT INTO scenarios (id, title, description, workload, result)
        VALUES ($1, $2, $3, $4::jsonb, $5::jsonb)
        RETURNING id, title, description, workload, result, created_at
      `,
      [id, title, description, JSON.stringify(computed.workload), JSON.stringify(computed)]
    );

    const saved = rows[0];
    return NextResponse.json(
      {
        id: saved.id,
        title: saved.title,
        description: saved.description,
        workload: saved.workload,
        result: saved.result,
        shareUrl: `/scenario/${saved.id}`,
        createdAt: saved.created_at,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err.code === 'DB_NOT_CONFIGURED') {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error('POST /api/scenarios error:', err);
    return NextResponse.json({ error: 'Failed to save scenario to database.' }, { status: 500 });
  }
}
