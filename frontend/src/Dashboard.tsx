import { FormEvent, useCallback, useEffect, useState } from "react";

type Metrics = { requests: number; errors: number; error_rate: number; mean_latency_ms: number; mean_risk: number };
type Risk = { risk_score: number; risk_level: string; confidence: number; source: string; factors: string[] };
type Contributor = { signal: string; value: number; relative_weight: number };
type Explained = { risk: Risk; explanation: { summary: string; contributors: Contributor[]; caveats: string[] } };
type RiskEvent = { id: number; source: string; risk_score: number; risk_level: string; confidence: number };

async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, body === undefined ? undefined : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.detail;
    throw new Error(Array.isArray(detail) ? detail.map((d: { loc: string[]; msg: string }) => `${d.loc.at(-1)}: ${d.msg}`).join("\n") : detail || `HTTP ${response.status}`);
  }
  return data as T;
}

const pct = (value: number) => `${(value * 100).toFixed(1)}%`;

export default function Dashboard() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [events, setEvents] = useState<RiskEvent[]>([]);
  const [offline, setOffline] = useState(false);
  const [signals, setSignals] = useState("0.82, 0.64, 0.91, 0.35");
  const [source, setSource] = useState("vendor-review");
  const [result, setResult] = useState<Explained | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    Promise.all([api<Metrics>("/api/v1/monitoring/metrics"), api<RiskEvent[]>("/api/v1/risk/events?limit=10")])
      .then(([m, e]) => { setMetrics(m); setEvents(e); setOffline(false); })
      .catch(() => setOffline(true));
  }, []);
  useEffect(() => { refresh(); const timer = setInterval(refresh, 15000); return () => clearInterval(timer); }, [refresh]);

  async function analyze(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const values = signals.split(",").map(s => s.trim()).filter(Boolean).map(Number);
      if (!values.length || values.some(v => Number.isNaN(v))) throw new Error("Enter numbers between 0 and 1, separated by commas.");
      const payload = { signals: values, source: source.trim() || "unknown" };
      // analyze stores the event and updates telemetry; explain adds the per-signal breakdown.
      const [, explained] = await Promise.all([api<Risk>("/api/v1/risk/analyze", payload), api<Explained>("/api/v1/risk/explain", payload)]);
      setResult(explained); refresh();
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  return <main className="shell">
    <header><span className="eyebrow">AEGISMIND</span><h1>Autonomous Risk Intelligence</h1>
      <p>Multimodal signals, model telemetry and explainable risk analysis.</p>
      {offline && <p className="error">The API is not reachable. Start it with <code>uvicorn backend.app.main:app</code>.</p>}</header>
    <section className="grid">
      <article className="card"><span>Mean Risk</span><strong>{metrics ? pct(metrics.mean_risk) : "—"}</strong><small>Across analyzed requests</small></article>
      <article className="card"><span>Requests</span><strong>{metrics?.requests ?? "—"}</strong><small>Observed API inferences</small></article>
      <article className="card"><span>Latency</span><strong>{metrics ? `${metrics.mean_latency_ms.toFixed(1)} ms` : "—"}</strong><small>Mean inference latency</small></article>
      <article className="card"><span>Error Rate</span><strong>{metrics ? pct(metrics.error_rate) : "—"}</strong><small>Operational health</small></article>
    </section>

    <section className="panel"><h2>Analyze risk</h2>
      <form className="form" onSubmit={analyze}>
        <label>Signals (0–1, comma separated)<input value={signals} onChange={e => setSignals(e.target.value)} required /></label>
        <label>Source<input value={source} onChange={e => setSource(e.target.value)} /></label>
        <button disabled={busy}>{busy ? "Analyzing…" : "Analyze"}</button>
      </form>
      {error && <p className="error">{error}</p>}
      {result && <div className="result">
        <div className={`level ${result.risk.risk_level}`}>{result.risk.risk_level} risk · {result.risk.risk_score.toFixed(1)}%</div>
        <p>{result.explanation.summary} Confidence {pct(result.risk.confidence)}.</p>
        <table><thead><tr><th>Signal</th><th>Value</th><th>Relative weight</th></tr></thead>
          <tbody>{result.explanation.contributors.map(c => <tr key={c.signal}><td>{c.signal}</td><td>{c.value}</td><td>{pct(c.relative_weight)}</td></tr>)}</tbody></table>
        <ul className="caveats">{result.explanation.caveats.map(c => <li key={c}>{c}</li>)}</ul>
      </div>}
    </section>

    <section className="panel"><h2>Recent assessments</h2>
      {events.length ? <table><thead><tr><th>#</th><th>Source</th><th>Score</th><th>Level</th><th>Confidence</th></tr></thead>
        <tbody>{events.map(e => <tr key={e.id}><td>{e.id}</td><td>{e.source}</td><td>{e.risk_score.toFixed(1)}%</td><td><span className={`level ${e.risk_level}`}>{e.risk_level}</span></td><td>{pct(e.confidence)}</td></tr>)}</tbody></table>
        : <p className="muted">No assessments yet.</p>}
    </section>

    <section className="panel"><h2>Intelligence Pipeline</h2><div className="pipeline"><span>Tabular</span><b>→</b><span>Temporal GRU</span><b>→</b><span>NLP / Vision</span><b>→</b><span>Attention Fusion</span><b>→</b><span>Risk Engine</span></div></section>
  </main>;
}
