'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CompareTotalsChart } from '@/components/Charts';
import { formatINR } from '@/lib/advisor';

export default function CompareClient({ scenarios, initialA, initialB, dbError }) {
  const [idA, setIdA] = useState(initialA || scenarios[0]?.id || '');
  const [idB, setIdB] = useState(initialB || scenarios[1]?.id || scenarios[0]?.id || '');

  const scenarioA = scenarios.find((s) => s.id === idA) || null;
  const scenarioB = scenarios.find((s) => s.id === idB) || null;

  return (
    <div className="stack-lg">
      <div className="card">
        <div className="card-header">
          <div>
            <h1 className="card-title" style={{ fontSize: '1.3rem' }}>
              Side-by-Side Scenario Comparison
            </h1>
            <p className="card-subtitle">
              Pick any two saved scenarios from PostgreSQL to compare models, monthly costs, and elasticity trade-offs.
            </p>
          </div>
          <Link href="/" className="btn btn-primary">
            + Create Scenario
          </Link>
        </div>

        {dbError && <div className="alert alert-amber">{dbError}</div>}

        {!dbError && scenarios.length < 2 && (
          <div className="alert alert-info">
            You currently have {scenarios.length} saved scenario(s). Save at least 2 scenarios from the Advisor to compare them side by side.
          </div>
        )}

        {!dbError && scenarios.length >= 2 && (
          <div className="grid-2">
            <div className="field">
              <label htmlFor="select-a">Scenario A</label>
              <select id="select-a" className="select" value={idA} onChange={(e) => setIdA(e.target.value)}>
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.id})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="select-b">Scenario B</label>
              <select id="select-b" className="select" value={idB} onChange={(e) => setIdB(e.target.value)}>
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.id})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {scenarioA && scenarioB && (
        <>
          <div className="card">
            <h2 className="card-title" style={{ marginBottom: '0.85rem' }}>
              Inputs &amp; Recommendations
            </h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>{scenarioA.title}</th>
                    <th>{scenarioB.title}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Service Model</td>
                    <td>
                      <span className="badge badge-blue">{scenarioA.result.recommendation.serviceModel}</span>
                    </td>
                    <td>
                      <span className="badge badge-indigo">{scenarioB.result.recommendation.serviceModel}</span>
                    </td>
                  </tr>
                  <tr>
                    <td>Deployment Model</td>
                    <td>{scenarioA.result.recommendation.deploymentModel}</td>
                    <td>{scenarioB.result.recommendation.deploymentModel}</td>
                  </tr>
                  <tr>
                    <td>Users / Storage / Egress</td>
                    <td className="tabular">
                      {scenarioA.workload.users} / {scenarioA.workload.storageGb} GB / {scenarioA.workload.dataOutGb} GB
                    </td>
                    <td className="tabular">
                      {scenarioB.workload.users} / {scenarioB.workload.storageGb} GB / {scenarioB.workload.dataOutGb} GB
                    </td>
                  </tr>
                  <tr>
                    <td>Peak / Avg Traffic (Burst Ratio)</td>
                    <td className="tabular">
                      {scenarioA.result.stats.peakRps} / {scenarioA.result.stats.avgRps} req/s ({scenarioA.result.stats.peakToAvgRatio}×)
                    </td>
                    <td className="tabular">
                      {scenarioB.result.stats.peakRps} / {scenarioB.result.stats.avgRps} req/s ({scenarioB.result.stats.peakToAvgRatio}×)
                    </td>
                  </tr>
                  <tr>
                    <td>Over-Provisioning Waste</td>
                    <td className="tabular">
                      {scenarioA.result.elasticity.byVmId[scenarioA.result.elasticity.selectedVmId]?.overProvisionWastePct}%
                    </td>
                    <td className="tabular">
                      {scenarioB.result.elasticity.byVmId[scenarioB.result.elasticity.selectedVmId]?.overProvisionWastePct}%
                    </td>
                  </tr>
                  <tr>
                    <td>SLA Breach Hours (1h delay)</td>
                    <td className="tabular">
                      {scenarioA.result.elasticity.byVmId[scenarioA.result.elasticity.selectedVmId]?.breachCount} / 24
                    </td>
                    <td className="tabular">
                      {scenarioB.result.elasticity.byVmId[scenarioB.result.elasticity.selectedVmId]?.breachCount} / 24
                    </td>
                  </tr>
                  <tr>
                    <td>Optimal Mixed Plan</td>
                    <td className="tabular">
                      {formatINR(scenarioA.result.mixedPlan.best.total)}/mo ({scenarioA.result.mixedPlan.best.reservedCount} res. {scenarioA.result.mixedPlan.best.vmShortName})
                    </td>
                    <td className="tabular">
                      {formatINR(scenarioB.result.mixedPlan.best.total)}/mo ({scenarioB.result.mixedPlan.best.reservedCount} res. {scenarioB.result.mixedPlan.best.vmShortName})
                    </td>
                  </tr>
                  <tr>
                    <td>Break-Even Month (On-Prem)</td>
                    <td className="tabular">
                      {scenarioA.result.breakEven.breakEvenMonth ? `Month ${scenarioA.result.breakEven.breakEvenMonth}` : 'Never (48 mo)'}
                    </td>
                    <td className="tabular">
                      {scenarioB.result.breakEven.breakEvenMonth ? `Month ${scenarioB.result.breakEven.breakEvenMonth}` : 'Never (48 mo)'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h2 className="card-title" style={{ marginBottom: '0.85rem' }}>
              Monthly Cost Comparison (₹)
            </h2>
            <div className="table-wrap" style={{ marginBottom: '1rem' }}>
              <table>
                <thead>
                  <tr>
                    <th>Option</th>
                    <th className="text-right">{scenarioA.title}</th>
                    <th className="text-right">{scenarioB.title}</th>
                    <th className="text-right">Difference (B − A)</th>
                  </tr>
                </thead>
                <tbody>
                  {scenarioA.result.monthlyComparison.map((rowA, idx) => {
                    const rowB = scenarioB.result.monthlyComparison[idx];
                    const delta = rowB.total - rowA.total;
                    return (
                      <tr key={rowA.key}>
                        <td style={{ fontWeight: 600 }}>
                          {rowA.name.replace(/\s*\(.*?\)/, '')}
                        </td>
                        <td className="text-right tabular">{formatINR(rowA.total)}</td>
                        <td className="text-right tabular">{formatINR(rowB.total)}</td>
                        <td
                          className="text-right tabular"
                          style={{
                            fontWeight: 700,
                            color: delta < 0 ? '#059669' : delta > 0 ? '#dc2626' : '#475569',
                          }}
                        >
                          {delta > 0 ? '+' : ''}
                          {formatINR(delta)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <CompareTotalsChart scenarioA={scenarioA} scenarioB={scenarioB} />
          </div>
        </>
      )}
    </div>
  );
}
