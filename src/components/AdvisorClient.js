'use client';

import { useState } from 'react';
import Link from 'next/link';
import ResultsView from '@/components/ResultsView';

const HOUR_LABELS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);

export default function AdvisorClient({ templates, initialResult, initialTemplateId }) {
  const initialTemplate = templates[initialTemplateId] || Object.values(templates)[0];

  const [selectedTemplate, setSelectedTemplate] = useState(initialTemplate.id);
  const [name, setName] = useState(initialTemplate.label);
  const [users, setUsers] = useState(initialTemplate.users);
  const [storageGb, setStorageGb] = useState(initialTemplate.storageGb);
  const [dataOutGb, setDataOutGb] = useState(initialTemplate.dataOutGb);
  const [osControlNeeded, setOsControlNeeded] = useState(initialTemplate.osControlNeeded);
  const [dataOnCampus, setDataOnCampus] = useState(initialTemplate.dataOnCampus);
  const [customApp, setCustomApp] = useState(initialTemplate.customApp);
  const [sharedWithColleges, setSharedWithColleges] = useState(initialTemplate.sharedWithColleges);
  const [trafficCurve, setTrafficCurve] = useState(initialTemplate.curve);

  const [result, setResult] = useState(initialResult);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [saveTitle, setSaveTitle] = useState('');
  const [saveDescription, setSaveDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);

  function buildPayload(overrides = {}) {
    return {
      name: overrides.name ?? name,
      users: Number(overrides.users ?? users),
      storageGb: Number(overrides.storageGb ?? storageGb),
      dataOutGb: Number(overrides.dataOutGb ?? dataOutGb),
      osControlNeeded: overrides.osControlNeeded ?? osControlNeeded,
      dataOnCampus: overrides.dataOnCampus ?? dataOnCampus,
      customApp: overrides.customApp ?? customApp,
      sharedWithColleges: overrides.sharedWithColleges ?? sharedWithColleges,
      trafficCurve: (overrides.trafficCurve ?? trafficCurve).map((v) => Math.max(0, Number(v) || 0)),
    };
  }

  async function runEstimate(payloadOverride) {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadOverride || buildPayload()),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.details ? data.details.join(' ') : data.error || 'Calculation failed.');
        return;
      }
      setResult(data);
    } catch {
      setError('Network error calling /api/estimate. Check that the server is running.');
    } finally {
      setLoading(false);
    }
  }

  function applyTemplate(tpl) {
    setSelectedTemplate(tpl.id);
    setName(tpl.label);
    setUsers(tpl.users);
    setStorageGb(tpl.storageGb);
    setDataOutGb(tpl.dataOutGb);
    setOsControlNeeded(tpl.osControlNeeded);
    setDataOnCampus(tpl.dataOnCampus);
    setCustomApp(tpl.customApp);
    setSharedWithColleges(tpl.sharedWithColleges);
    setTrafficCurve([...tpl.curve]);
    setSaveMessage(null);
    runEstimate({
      name: tpl.label,
      users: tpl.users,
      storageGb: tpl.storageGb,
      dataOutGb: tpl.dataOutGb,
      osControlNeeded: tpl.osControlNeeded,
      dataOnCampus: tpl.dataOnCampus,
      customApp: tpl.customApp,
      sharedWithColleges: tpl.sharedWithColleges,
      trafficCurve: [...tpl.curve],
    });
  }

  function handleCurveChange(hourIndex, rawValue) {
    const val = rawValue === '' ? 0 : Math.max(0, Number(rawValue));
    setSelectedTemplate('custom');
    setTrafficCurve((prev) => prev.map((item, idx) => (idx === hourIndex ? val : item)));
  }

  async function handleSaveScenario(e) {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch('/api/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: saveTitle.trim() || name || 'Untitled Scenario',
          description: saveDescription.trim(),
          workload: buildPayload(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveMessage({
          type: 'danger',
          text: data.error || 'Could not save scenario to the cloud database.',
        });
        return;
      }
      setSaveTitle('');
      setSaveDescription('');
      setSaveMessage({
        type: 'success',
        text: 'Saved to PostgreSQL! Shareable link ready:',
        shareUrl: data.shareUrl,
        id: data.id,
      });
    } catch {
      setSaveMessage({
        type: 'danger',
        text: 'Network error while saving scenario.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <section className="hero no-print">
        <div>
          <h1>CloudWise Service-Model &amp; Cost Advisor</h1>
          <p>
            Decide between IaaS, PaaS, and SaaS for your startup workload, compare 30-day costs on the
            fictional ABES Cloud rate card, simulate 24-hour auto-scaling with 1-hour boot delay, and
            save shareable scenarios to PostgreSQL.
          </p>
          <div className="hero-pills">
            <span className="hero-pill">Target util: 70%</span>
            <span className="hero-pill">Min instances: 1</span>
            <span className="hero-pill">Scale-up delay: 1 hour</span>
            <span className="hero-pill">Reserved discount: 40%</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Link href="/how-we-decide" className="btn btn-secondary">
            How We Decide
          </Link>
          <Link href="/compare" className="btn btn-primary">
            Compare Scenarios
          </Link>
        </div>
      </section>

      <div className="advisor-layout">
        {/* Left column: Workload input form */}
        <aside className="stack-md no-print">
          <form
            className="card stack-md"
            onSubmit={(e) => {
              e.preventDefault();
              runEstimate();
            }}
          >
            <div>
              <h2 className="card-title">1. Describe Your Workload</h2>
              <p className="card-subtitle">Start from a template or tweak any parameter</p>
            </div>

            <div className="field">
              <label>Traffic Templates</label>
              <div className="template-chips">
                {Object.values(templates).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`chip ${selectedTemplate === tpl.id ? 'chip-active' : ''}`}
                    onClick={() => applyTemplate(tpl)}
                    title={tpl.description}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="wl-name">Workload Name</label>
              <input
                id="wl-name"
                className="input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. ABES Campus Food App"
              />
            </div>

            <div className="grid-3">
              <div className="field">
                <label htmlFor="wl-users">Users</label>
                <input
                  id="wl-users"
                  className="input tabular"
                  type="number"
                  min="0"
                  step="1"
                  value={users}
                  onChange={(e) => setUsers(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="wl-storage">Storage (GB)</label>
                <input
                  id="wl-storage"
                  className="input tabular"
                  type="number"
                  min="0"
                  step="1"
                  value={storageGb}
                  onChange={(e) => setStorageGb(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="wl-egress">Data Out (GB)</label>
                <input
                  id="wl-egress"
                  className="input tabular"
                  type="number"
                  min="0"
                  step="1"
                  value={dataOutGb}
                  onChange={(e) => setDataOutGb(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field">
              <label>Architecture &amp; Compliance Requirements</label>
              <div className="toggle-list">
                <label className="toggle-item">
                  <input
                    type="checkbox"
                    checked={osControlNeeded}
                    onChange={(e) => setOsControlNeeded(e.target.checked)}
                  />
                  <span>
                    <span className="toggle-label">OS-level control needed</span>
                    <span className="toggle-desc">Custom kernel, system libraries, or root access (IaaS)</span>
                  </span>
                </label>

                <label className="toggle-item">
                  <input
                    type="checkbox"
                    checked={dataOnCampus}
                    onChange={(e) => setDataOnCampus(e.target.checked)}
                  />
                  <span>
                    <span className="toggle-label">Data must stay on campus</span>
                    <span className="toggle-desc">Triggers Private or Hybrid deployment recommendation</span>
                  </span>
                </label>

                <label className="toggle-item">
                  <input
                    type="checkbox"
                    checked={customApp}
                    onChange={(e) => setCustomApp(e.target.checked)}
                  />
                  <span>
                    <span className="toggle-label">Custom startup application</span>
                    <span className="toggle-desc">Uncheck for standard turnkey software like CRM/email (SaaS)</span>
                  </span>
                </label>

                <label className="toggle-item">
                  <input
                    type="checkbox"
                    checked={sharedWithColleges}
                    onChange={(e) => setSharedWithColleges(e.target.checked)}
                  />
                  <span>
                    <span className="toggle-label">Shared with partner colleges</span>
                    <span className="toggle-desc">Enables Community Cloud deployment recommendation</span>
                  </span>
                </label>
              </div>
            </div>

            <div className="field">
              <label>24-Hour Traffic Curve (req/s for each hour 00–23)</label>
              <div className="curve-grid">
                {trafficCurve.map((val, idx) => (
                  <div key={idx} className="curve-cell">
                    <span>{HOUR_LABELS[idx].slice(0, 2)}h</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={val}
                      onChange={(e) => handleCurveChange(idx, e.target.value)}
                      aria-label={`Traffic at ${HOUR_LABELS[idx]} in requests per second`}
                    />
                  </div>
                ))}
              </div>
            </div>

            {error && <div className="alert alert-danger">{error}</div>}

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Calculating...' : 'Calculate Estimate & Simulate'}
            </button>
          </form>

          {/* Save scenario card */}
          <form className="card stack-md" onSubmit={handleSaveScenario}>
            <div>
              <h2 className="card-title">2. Save &amp; Share Scenario</h2>
              <p className="card-subtitle">
                Persists to Neon/Supabase PostgreSQL with a unique <span className="code-inline">/scenario/{'{id}'}</span> link
              </p>
            </div>
            <div className="field">
              <label htmlFor="save-title">Scenario Title</label>
              <input
                id="save-title"
                className="input"
                type="text"
                value={saveTitle}
                onChange={(e) => setSaveTitle(e.target.value)}
                placeholder={name || 'e.g. Launch Plan v1'}
              />
            </div>
            <div className="field">
              <label htmlFor="save-desc">Notes (optional)</label>
              <textarea
                id="save-desc"
                className="textarea"
                rows={2}
                value={saveDescription}
                onChange={(e) => setSaveDescription(e.target.value)}
                placeholder="Assumptions for evaluators or co-founders..."
              />
            </div>
            <button type="submit" className="btn btn-secondary" disabled={saving}>
              {saving ? 'Saving to PostgreSQL...' : 'Save Scenario to Cloud DB'}
            </button>

            {saveMessage && (
              <div className={`alert ${saveMessage.type === 'success' ? 'alert-success' : 'alert-danger'}`}>
                {saveMessage.text}{' '}
                {saveMessage.shareUrl && (
                  <div style={{ marginTop: '0.45rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <Link href={saveMessage.shareUrl} className="code-inline" style={{ fontWeight: 700, textDecoration: 'underline' }}>
                      {saveMessage.shareUrl}
                    </Link>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => navigator.clipboard?.writeText(`${window.location.origin}${saveMessage.shareUrl}`)}
                    >
                      Copy URL
                    </button>
                  </div>
                )}
              </div>
            )}
          </form>
        </aside>

        {/* Right column: Full Results & Charts */}
        <div>
          <ResultsView result={result} title={name} />
        </div>
      </div>
    </div>
  );
}
