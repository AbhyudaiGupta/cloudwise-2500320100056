import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ensureSchema } from '@/lib/db';
import ResultsView from '@/components/ResultsView';

export const dynamic = 'force-dynamic';

export default async function ScenarioDetailPage({ params }) {
  const { id } = await params;

  let scenario = null;
  let dbError = null;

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
    if (rows.length > 0) {
      scenario = rows[0];
    }
  } catch (err) {
    dbError = err.message || 'Database connection unavailable.';
  }

  if (dbError) {
    return (
      <div className="card stack-md">
        <h1 className="card-title">Database Not Connected</h1>
        <div className="alert alert-amber">{dbError}</div>
        <Link href="/" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
          Back to Advisor
        </Link>
      </div>
    );
  }

  if (!scenario) {
    notFound();
  }

  return (
    <div className="stack-lg">
      <div className="card no-print" style={{ padding: '0.9rem 1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div>
            <span className="badge badge-blue">Saved Scenario · ID {scenario.id}</span>
            <p className="card-subtitle" style={{ marginTop: '0.35rem' }}>
              Saved on {new Date(scenario.created_at).toLocaleString('en-IN')}
              {scenario.description ? ` — ${scenario.description}` : ''}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link href="/scenarios" className="btn btn-secondary btn-sm">
              All Scenarios
            </Link>
            <Link href={`/compare?a=${scenario.id}`} className="btn btn-secondary btn-sm">
              Compare with Another
            </Link>
            <Link href="/" className="btn btn-primary btn-sm">
              New Estimate
            </Link>
          </div>
        </div>
      </div>

      <ResultsView
        result={scenario.result}
        title={scenario.title}
        shareUrl={`/scenario/${scenario.id}`}
      />
    </div>
  );
}
