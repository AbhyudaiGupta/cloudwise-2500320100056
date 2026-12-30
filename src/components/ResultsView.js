'use client';

import { useState } from 'react';
import {
  CostComparisonChart,
  ElasticityChart,
  BreakEvenChart,
  TrafficCurveChart,
} from '@/components/Charts';

function fmtINR(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0';
  const hasDecimals = Math.abs(num - Math.round(num)) >= 0.005;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  })}`;
}

export default function ResultsView({ result, title, shareUrl }) {
  const [elasticityKey, setElasticityKey] = useState(result.elasticity.selectedVmId || 'large');
  const [showHourlyTable, setShowHourlyTable] = useState(false);

  const simOptions = [
    { key: 'small', label: 'VM Small (100 req/s)' },
    { key: 'medium', label: 'VM Medium (200 req/s)' },
    { key: 'large', label: 'VM Large (400 req/s)' },
    { key: 'paas', label: 'PaaS (150 req/s)' },
  ];

  const activeSim =
    elasticityKey === 'paas'
      ? result.elasticity.paas
      : result.elasticity.byVmId[elasticityKey] || result.elasticity.byVmId[result.elasticity.selectedVmId];

  const cheapestCore = [...result.monthlyComparison].sort((a, b) => a.total - b.total)[0];
  const mixedBest = result.mixedPlan.best;

  function handleDownloadJson() {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(result.workload.name || 'cloudwise-scenario').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="stack-lg">
      {/* Header actions */}
      <div className="card" style={{ padding: '0.9rem 1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>
              {title || result.workload.name}
            </div>
            <div className="card-subtitle">
              {result.workload.users} users · {result.workload.storageGb} GB storage ·{' '}
              {result.workload.dataOutGb} GB egress/mo · Peak {result.stats.peakRps} req/s · Avg{' '}
              {result.stats.avgRps} req/s ({result.stats.peakToAvgRatio}× burst ratio)
            </div>
          </div>
          <div className="no-print" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {shareUrl && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigator.clipboard?.writeText(`${window.location.origin}${shareUrl}`)}
              >
                Copy Share Link
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownloadJson}>
              Export JSON
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
              Export PDF Report
            </button>
          </div>
        </div>
      </div>

      {/* Recommendation Engine Banner */}
      <section className="rec-banner">
        <div className="card-header" style={{ marginBottom: '0.65rem' }}>
          <div>
            <div className="card-title">CloudWise Recommendation</div>
            <div className="card-subtitle">
              Deterministic rules evaluated from your workload inputs (documented on How We Decide)
            </div>
          </div>
          <span className="badge badge-indigo">
            {result.recommendation.serviceRuleId} + {result.recommendation.deploymentRuleId}
          </span>
        </div>

        <div className="rec-models">
          <div className="rec-model-box">
            <div className="rec-model-label">Recommended Service Model</div>
            <div className="rec-model-value">{result.recommendation.serviceModel}</div>
          </div>
          <div className="rec-model-box">
            <div className="rec-model-label">Recommended Deployment Model</div>
            <div className="rec-model-value">{result.recommendation.deploymentModel}</div>
          </div>
          <div className="rec-model-box">
            <div className="rec-model-label">Lowest 30-Day Core Option</div>
            <div className="rec-model-value" style={{ color: '#059669' }}>
              {fmtINR(cheapestCore.total)}/mo
            </div>
            <div className="card-subtitle" style={{ fontSize: '0.75rem' }}>{cheapestCore.name}</div>
          </div>
        </div>

        <ul className="reason-list">
          {result.recommendation.reasons.map((reason, idx) => (
            <li key={idx}>{reason}</li>
          ))}
        </ul>
      </section>

      {/* KPI Strip */}
      <div className="grid-4">
        <div className="kpi-card">
          <div className="kpi-label">Over-Provisioning Waste</div>
          <div className="kpi-value tabular">{activeSim.overProvisionWastePct}%</div>
          <div className="kpi-note">
            {activeSim.wastedInstanceHours} wasted inst-hrs/day vs fixed peak
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Monthly Scaling Savings</div>
          <div className="kpi-value tabular" style={{ color: '#059669' }}>
            {fmtINR(activeSim.monthlyMoneySaved)}
          </div>
          <div className="kpi-note">Auto-scale vs fixed {activeSim.peakInstances} peak inst.</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">SLA Breach Hours</div>
          <div
            className="kpi-value tabular"
            style={{ color: activeSim.breachCount > 0 ? '#dc2626' : '#059669' }}
          >
            {activeSim.breachCount} / 24
          </div>
          <div className="kpi-note">
            {activeSim.breachCount > 0
              ? `Hours: ${activeSim.breachHours.map((h) => `${String(h).padStart(2, '0')}:00`).join(', ')}`
              : 'No breaches from 1h scale-up delay'}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Best Mixed Plan</div>
          <div className="kpi-value tabular" style={{ color: '#4f46e5' }}>
            {fmtINR(mixedBest.total)}
          </div>
          <div className="kpi-note">
            {mixedBest.reservedCount} reserved + burst {mixedBest.vmShortName}
          </div>
        </div>
      </div>

      {/* Monthly Cost Comparison Table + Chart */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Monthly Cost Comparison (30 Days / 720 Hours)</h2>
            <p className="card-subtitle">
              Compute, storage (₹2/GB-mo), and data transfer out (₹5/GB) shown separately from ABES Cloud rate card
            </p>
          </div>
          <span className="badge badge-emerald">Cheapest core: {cheapestCore.name}</span>
        </div>

        <div className="table-wrap" style={{ marginBottom: '1.1rem' }}>
          <table>
            <thead>
              <tr>
                <th>Option</th>
                <th className="text-right">Compute / Hardware</th>
                <th className="text-right">Storage</th>
                <th className="text-right">Data Out</th>
                <th className="text-right">Monthly Total</th>
              </tr>
            </thead>
            <tbody>
              {result.monthlyComparison.map((row) => {
                const isWinner = row.key === result.cheapestOverallKey;
                return (
                  <tr key={row.key} className={isWinner ? 'row-winner' : ''}>
                    <td>
                      <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        {row.name}
                        {isWinner && <span className="badge badge-emerald">Lowest Core</span>}
                      </div>
                      <div className="card-subtitle" style={{ fontSize: '0.76rem' }}>
                        {row.detail}
                      </div>
                    </td>
                    <td className="text-right tabular">{fmtINR(row.compute)}</td>
                    <td className="text-right tabular">{fmtINR(row.storage)}</td>
                    <td className="text-right tabular">{fmtINR(row.transfer)}</td>
                    <td className="text-right tabular" style={{ fontWeight: 800 }}>
                      {fmtINR(row.total)}
                    </td>
                  </tr>
                );
              })}
              <tr style={{ background: '#eef2ff' }}>
                <td>
                  <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    Mixed Plan Optimizer ({mixedBest.vmShortName})
                    <span className="badge badge-indigo">Bonus</span>
                  </div>
                  <div className="card-subtitle" style={{ fontSize: '0.76rem' }}>
                    {mixedBest.reservedCount} reserved base + up to {mixedBest.maxOnDemandBurst} on-demand burst
                  </div>
                </td>
                <td className="text-right tabular">{fmtINR(mixedBest.compute)}</td>
                <td className="text-right tabular">{fmtINR(mixedBest.storage)}</td>
                <td className="text-right tabular">{fmtINR(mixedBest.transfer)}</td>
                <td className="text-right tabular" style={{ fontWeight: 800, color: '#4f46e5' }}>
                  {fmtINR(mixedBest.total)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card-subtitle" style={{ marginBottom: '0.6rem', fontSize: '0.78rem' }}>
          Note: On-premise uses campus disk and ISP, so ABES Cloud storage and egress charges are ₹0; amortized capex (₹2,40,000 ÷ 36) + ₹3,000/mo power & upkeep per VM-Large-equivalent server cover local hosting.
        </div>

        <CostComparisonChart
          monthlyComparison={result.monthlyComparison}
          mixedBest={mixedBest}
        />

        {/* All IaaS VM sizes breakdown */}
        <div style={{ marginTop: '1.1rem' }}>
          <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: '0.45rem' }}>
            All IaaS VM Size Options (On-Demand vs Reserved)
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>VM Size</th>
                  <th>Specs</th>
                  <th className="text-right">Capacity</th>
                  <th className="text-right">Peak Inst.</th>
                  <th className="text-right">On-Demand Total</th>
                  <th className="text-right">Reserved Total (40% off)</th>
                </tr>
              </thead>
              <tbody>
                {result.iaasBreakdown.map((vm) => (
                  <tr key={vm.vmId}>
                    <td style={{ fontWeight: 600 }}>{vm.name}</td>
                    <td>{vm.specs}</td>
                    <td className="text-right tabular">{vm.capacityRps} req/s</td>
                    <td className="text-right tabular">{vm.peakInstances}</td>
                    <td className="text-right tabular">{fmtINR(vm.onDemand.total)}</td>
                    <td className="text-right tabular">{fmtINR(vm.reserved.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Elasticity Simulator */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">24-Hour Elasticity Simulator</h2>
            <p className="card-subtitle">
              Target utilisation: {Math.round(result.parametersUsed.targetUtilisation * 100)}% ·
              Min instances: {result.parametersUsed.minInstances} · Scale-up delay:{' '}
              {result.parametersUsed.scaleUpDelayHours} hour
            </p>
          </div>
          <div className="tabs no-print">
            {simOptions.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`tab-btn ${elasticityKey === opt.key ? 'active' : ''}`}
                onClick={() => setElasticityKey(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {activeSim.breachCount > 0 ? (
          <div className="alert alert-danger" style={{ marginBottom: '0.9rem' }}>
            <strong>{activeSim.breachCount} SLA breach hour(s)</strong> caused by the 1-hour scale-up delay:{' '}
            {activeSim.breachHours.map((h) => `${String(h).padStart(2, '0')}:00`).join(', ')}.
            Red dots on the chart mark hours where demand exceeded the 70% target capacity of currently running instances.
            {activeSim.hardOverloadHours.length > 0 && (
              <>
                {' '}
                (Hard 100% overload at:{' '}
                {activeSim.hardOverloadHours.map((h) => `${String(h).padStart(2, '0')}:00`).join(', ')}.)
              </>
            )}
          </div>
        ) : (
          <div className="alert alert-success" style={{ marginBottom: '0.9rem' }}>
            Zero SLA breach hours for this instance size under the 1-hour scale-up delay.
          </div>
        )}

        <ElasticityChart simulation={activeSim} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.9rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div className="card-subtitle">
            Effective capacity per instance: <strong>{activeSim.effectiveCapacityPerInstance} req/s</strong> (70% of {activeSim.capacityRps} req/s) ·
            Needed inst-hrs/day: <strong>{activeSim.dailyNeededInstanceHours}</strong> vs Fixed peak: <strong>{activeSim.dailyFixedInstanceHours}</strong>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm no-print"
            onClick={() => setShowHourlyTable((v) => !v)}
          >
            {showHourlyTable ? 'Hide Hourly Table' : 'Show 24-Hour Table'}
          </button>
        </div>

        {showHourlyTable && (
          <div className="table-wrap" style={{ marginTop: '0.85rem' }}>
            <table>
              <thead>
                <tr>
                  <th>Hour</th>
                  <th className="text-right">Traffic</th>
                  <th className="text-right">Needed</th>
                  <th className="text-right">Serving</th>
                  <th className="text-right">Fixed Peak</th>
                  <th className="text-right">Util. %</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {activeSim.hourly.map((h) => (
                  <tr key={h.hour} className={h.slaBreach ? 'row-breach' : ''}>
                    <td className="tabular">{h.label}</td>
                    <td className="text-right tabular">{h.rps} req/s</td>
                    <td className="text-right tabular">{h.needed}</td>
                    <td className="text-right tabular">{h.serving}</td>
                    <td className="text-right tabular">{h.fixedPeak}</td>
                    <td className="text-right tabular">{h.utilisationPct}%</td>
                    <td>
                      {h.slaBreach ? (
                        <span className="badge badge-red">{h.scalingAction}</span>
                      ) : (
                        <span style={{ fontSize: '0.8rem', color: '#475569' }}>{h.scalingAction}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bonus Grid: Mixed Plan Optimizer + Traffic Curve */}
      <div className="grid-2">
        <section className="card bonus-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Mixed Plan Optimizer</h2>
              <p className="card-subtitle">Reserved base load + On-Demand bursts automatically optimized</p>
            </div>
            <span className="badge badge-indigo">Bonus Feature</span>
          </div>

          <div className="stack-md">
            <div className="alert alert-info">
              Optimal mix: <strong>{mixedBest.reservedCount} reserved {mixedBest.vmShortName}</strong>{' '}
              ({mixedBest.specs}) + up to <strong>{mixedBest.maxOnDemandBurst} on-demand burst</strong>{' '}
              = <strong>{fmtINR(mixedBest.total)}/mo</strong>
            </div>

            <div className="grid-2">
              <div className="kpi-card" style={{ boxShadow: 'none', background: '#f8fafc' }}>
                <div className="kpi-label">Savings vs Pure On-Demand</div>
                <div className="kpi-value tabular" style={{ fontSize: '1.18rem', color: '#059669' }}>
                  {fmtINR(mixedBest.savingsVsPureOnDemand)}/mo
                </div>
              </div>
              <div className="kpi-card" style={{ boxShadow: 'none', background: '#f8fafc' }}>
                <div className="kpi-label">Savings vs Pure Reserved</div>
                <div className="kpi-value tabular" style={{ fontSize: '1.18rem', color: '#059669' }}>
                  {fmtINR(mixedBest.savingsVsPureReserved)}/mo
                </div>
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>VM Size</th>
                    <th className="text-right">Res.</th>
                    <th className="text-right">Max Burst</th>
                    <th className="text-right">Total/mo</th>
                  </tr>
                </thead>
                <tbody>
                  {result.mixedPlan.byVmSize.map((c, idx) => (
                    <tr key={c.vmId} className={idx === 0 ? 'row-winner' : ''}>
                      <td style={{ fontWeight: idx === 0 ? 700 : 500 }}>{c.vmShortName}</td>
                      <td className="text-right tabular">{c.reservedCount}</td>
                      <td className="text-right tabular">{c.maxOnDemandBurst}</td>
                      <td className="text-right tabular" style={{ fontWeight: 700 }}>
                        {fmtINR(c.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">24-Hour Traffic Profile</h2>
              <p className="card-subtitle">
                Min {result.stats.minRps} · Avg {result.stats.avgRps} · Peak {result.stats.peakRps} req/s
              </p>
            </div>
            <span className="badge badge-blue">Input Curve</span>
          </div>
          <TrafficCurveChart curve={result.workload.trafficCurve} />
        </section>
      </div>

      {/* Bonus: Break-even Chart */}
      <section className="card bonus-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">On-Premise vs Cloud Break-Even Chart</h2>
            <p className="card-subtitle">
              Cumulative 48-month total cost: upfront capex ({fmtINR(result.breakEven.onPremUpfrontCapex)}) + power/upkeep ({fmtINR(result.breakEven.onPremMonthlyOpex)}/mo) vs {result.breakEven.comparedCloudOption}
            </p>
          </div>
          <span className="badge badge-indigo">
            {result.breakEven.breakEvenMonth
              ? `Break-even: Month ${result.breakEven.breakEvenMonth}`
              : 'Never breaks even (48 mo)'}
          </span>
        </div>

        <div className="alert alert-amber" style={{ marginBottom: '0.9rem' }}>
          {result.breakEven.summary}
        </div>

        <BreakEvenChart breakEven={result.breakEven} />
      </section>
    </div>
  );
}
