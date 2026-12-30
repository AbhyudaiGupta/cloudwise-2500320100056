'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatINR } from '@/lib/advisor';

export default function ScenariosListClient({ initialScenarios, dbError }) {
  const [scenarios, setScenarios] = useState(initialScenarios);
  const [deletingId, setDeletingId] = useState(null);
  const [notice, setNotice] = useState('');

  async function handleDelete(id) {
    if (!window.confirm('Delete this saved scenario from PostgreSQL?')) return;
    setDeletingId(id);
    setNotice('');
    try {
      const res = await fetch(`/api/scenarios/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || 'Failed to delete scenario.');
        return;
      }
      setScenarios((prev) => prev.filter((s) => s.id !== id));
    } catch {
      setNotice('Network error while deleting scenario.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="stack-lg">
      <div className="card">
        <div className="card-header">
          <div>
            <h1 className="card-title" style={{ fontSize: '1.3rem' }}>
              Saved Scenarios
            </h1>
            <p className="card-subtitle">
              Every scenario is persisted in PostgreSQL and gets its own shareable <span className="code-inline">/scenario/{'{id}'}</span> link.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link href="/compare" className="btn btn-secondary">
              Compare Two
            </Link>
            <Link href="/" className="btn btn-primary">
              + Create Scenario
            </Link>
          </div>
        </div>

        {dbError && (
          <div className="alert alert-amber" style={{ marginBottom: '0.85rem' }}>
            {dbError}
          </div>
        )}
        {notice && (
          <div className="alert alert-danger" style={{ marginBottom: '0.85rem' }}>
            {notice}
          </div>
        )}

        {!dbError && scenarios.length === 0 ? (
          <div className="alert alert-info">
            No saved scenarios yet. Go to the Advisor, run an estimate, and click &quot;Save Scenario to Cloud DB&quot;.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Recommendation</th>
                  <th className="text-right">Users / Peak</th>
                  <th className="text-right">Lowest Core Cost</th>
                  <th>Saved</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {scenarios.map((s) => {
                  const cheapest = [...(s.result?.monthlyComparison || [])].sort((a, b) => a.total - b.total)[0];
                  return (
                    <tr key={s.id}>
                      <td>
                        <Link href={`/scenario/${s.id}`} style={{ fontWeight: 700, color: '#1d4ed8' }}>
                          {s.title}
                        </Link>
                        {s.description && (
                          <div className="card-subtitle" style={{ fontSize: '0.76rem' }}>
                            {s.description}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="badge badge-blue" style={{ marginRight: '0.3rem' }}>
                          {s.result?.recommendation?.serviceModel}
                        </span>
                        <span className="badge badge-indigo">
                          {s.result?.recommendation?.deploymentModel}
                        </span>
                      </td>
                      <td className="text-right tabular">
                        {s.workload?.users} · {s.result?.stats?.peakRps} req/s
                      </td>
                      <td className="text-right tabular" style={{ fontWeight: 700 }}>
                        {cheapest ? `${formatINR(cheapest.total)}/mo` : '—'}
                      </td>
                      <td style={{ fontSize: '0.78rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                        {new Date(s.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <Link href={`/scenario/${s.id}`} className="btn btn-secondary btn-sm">
                            Open
                          </Link>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/scenario/${s.id}`)}
                          >
                            Copy Link
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={deletingId === s.id}
                            onClick={() => handleDelete(s.id)}
                          >
                            {deletingId === s.id ? '...' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
