import ScenariosListClient from '@/components/ScenariosListClient';
import { ensureSchema } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function ScenariosPage() {
  let scenarios = [];
  let dbError = null;

  try {
    const pool = await ensureSchema();
    const { rows } = await pool.query(`
      SELECT id, title, description, workload, result, created_at
      FROM scenarios
      ORDER BY created_at DESC
      LIMIT 100
    `);
    scenarios = rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      workload: r.workload,
      result: r.result,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }));
  } catch (err) {
    dbError = err.message || 'Database connection unavailable.';
  }

  return <ScenariosListClient initialScenarios={scenarios} dbError={dbError} />;
}
