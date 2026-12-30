import Link from 'next/link';
import { SYSTEM_CONFIG, RECOMMENDATION_RULES } from '@/config/cloudwise';

export default function HowWeDecidePage() {
  return (
    <div className="stack-lg">
      <section className="hero">
        <div>
          <h1>How We Decide</h1>
          <p>
            Every recommendation, cost figure, and elasticity rule in CloudWise is deterministic and
            driven by a single configuration file:{' '}
            <code style={{ background: 'rgba(255,255,255,0.18)', padding: '0.1rem 0.4rem', borderRadius: '5px' }}>
              src/config/cloudwise.js
            </code>
          </p>
        </div>
        <Link href="/" className="btn btn-secondary">
          Back to Advisor
        </Link>
      </section>

      <section className="card">
        <h2 className="card-title" style={{ marginBottom: '0.65rem' }}>
          1. Recommendation Rules
        </h2>
        <p className="card-subtitle" style={{ marginBottom: '0.9rem' }}>
          Rules are checked top-to-bottom within each category (first matching rule wins).
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Rule ID</th>
                <th>Category</th>
                <th>Outcome</th>
                <th>Condition</th>
              </tr>
            </thead>
            <tbody>
              {RECOMMENDATION_RULES.map((rule) => (
                <tr key={rule.id}>
                  <td>
                    <span className="code-inline">{rule.id}</span>
                  </td>
                  <td>{rule.type}</td>
                  <td>
                    <span className="badge badge-blue">{rule.outcome}</span>
                  </td>
                  <td>{rule.condition}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2 className="card-title" style={{ marginBottom: '0.65rem' }}>
          2. Elasticity &amp; Auto-Scaling Formula
        </h2>
        <div className="stack-md">
          <div className="alert alert-info" style={{ fontFamily: 'ui-monospace, Menlo, Consolas, monospace' }}>
            instances_needed(hour) = max({SYSTEM_CONFIG.minInstances}, ceil(rps / (instance_capacity × {SYSTEM_CONFIG.targetUtilisation})))
          </div>
          <ul className="reason-list">
            <li>
              <strong>Target utilisation:</strong> {Math.round(SYSTEM_CONFIG.targetUtilisation * 100)}% per instance — headroom keeps latency predictable.
            </li>
            <li>
              <strong>Minimum instances:</strong> {SYSTEM_CONFIG.minInstances} active instance at every hour, even at 0 req/s.
            </li>
            <li>
              <strong>Scale-up delay:</strong> {SYSTEM_CONFIG.scaleUpDelayHours} hour — hour 0 starts warm at <code>needed[0]</code>. Whenever demand jumps above currently serving capacity, extra instances take 1 full hour to boot, so the spike hour is recorded as an <strong>SLA breach hour</strong>. Scale-down takes effect the following hour once traffic drops.
            </li>
            <li>
              <strong>Over-provisioning waste (%):</strong> <code>((fixed_peak_hours − needed_hours) / fixed_peak_hours) × 100</code>.
            </li>
            <li>
              <strong>Money saved by scaling:</strong> <code>(fixed_peak_hours − needed_hours) × 30 days × hourly_rate</code>.
            </li>
          </ul>
        </div>
      </section>

      <section className="card">
        <h2 className="card-title" style={{ marginBottom: '0.65rem' }}>
          3. Active ABES Cloud Rate Card (30-Day Month = {SYSTEM_CONFIG.hoursPerMonth} Hours)
        </h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Option</th>
                <th>Specs / Notes</th>
                <th className="text-right">Price</th>
                <th className="text-right">Capacity</th>
              </tr>
            </thead>
            <tbody>
              {SYSTEM_CONFIG.iaasVms.map((vm) => (
                <tr key={vm.id}>
                  <td style={{ fontWeight: 600 }}>{vm.name}</td>
                  <td>{vm.specs}</td>
                  <td className="text-right tabular">₹{vm.hourlyRate} / hour</td>
                  <td className="text-right tabular">{vm.capacityRps} req/s</td>
                </tr>
              ))}
              <tr>
                <td style={{ fontWeight: 600 }}>Reserved IaaS (any size)</td>
                <td>All {SYSTEM_CONFIG.hoursPerMonth} hours billed every month</td>
                <td className="text-right tabular">{Math.round(SYSTEM_CONFIG.reservedDiscount * 100)}% off on-demand</td>
                <td className="text-right">Same as on-demand</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>{SYSTEM_CONFIG.paas.name}</td>
                <td>{SYSTEM_CONFIG.paas.specs}</td>
                <td className="text-right tabular">₹{SYSTEM_CONFIG.paas.hourlyRate} / hour</td>
                <td className="text-right tabular">{SYSTEM_CONFIG.paas.capacityRps} req/s</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>{SYSTEM_CONFIG.saas.name}</td>
                <td>{SYSTEM_CONFIG.saas.specs}</td>
                <td className="text-right tabular">₹{SYSTEM_CONFIG.saas.perUserMonthlyRate} / user / month</td>
                <td className="text-right">Unlimited</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>{SYSTEM_CONFIG.onPremise.name}</td>
                <td>
                  ₹{SYSTEM_CONFIG.onPremise.oneTimeCost.toLocaleString('en-IN')} over {SYSTEM_CONFIG.onPremise.amortizationMonths} months + ₹{SYSTEM_CONFIG.onPremise.monthlyPowerAndUpkeep.toLocaleString('en-IN')}/mo power &amp; upkeep
                </td>
                <td className="text-right tabular">
                  ₹{((SYSTEM_CONFIG.onPremise.oneTimeCost / SYSTEM_CONFIG.onPremise.amortizationMonths) + SYSTEM_CONFIG.onPremise.monthlyPowerAndUpkeep).toLocaleString('en-IN', { maximumFractionDigits: 2 })} / server / mo
                </td>
                <td className="text-right tabular">{SYSTEM_CONFIG.onPremise.capacityRps} req/s</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>Storage</td>
                <td>Cloud block/object storage (not charged for on-premise)</td>
                <td className="text-right tabular">₹{SYSTEM_CONFIG.storageRatePerGbMonth} / GB-month</td>
                <td className="text-right">—</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>Data Transfer Out</td>
                <td>Cloud egress bandwidth (not charged for on-premise)</td>
                <td className="text-right tabular">₹{SYSTEM_CONFIG.dataTransferOutRatePerGb} / GB</td>
                <td className="text-right">—</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
