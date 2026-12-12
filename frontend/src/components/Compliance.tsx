import { useEffect, useState } from "react";
import { findPermits, loadSamplePermits } from "../api";
import type { AnalyzeResponse, Permit, PermitsResponse } from "../types";
import "./Compliance.css";

// One request runs every step on the server; timings are estimates so the owner sees what's happening.
const STEPS = [
  { who: "tavily", label: "Searching City of Austin and Texas sites", at: 0 },
  { who: "tavily", label: "Reading the official pages", at: 3000 },
  { who: "claude", label: "Listing permits, verifying every quote", at: 8000 },
] as const;

// Results survive switching pages (not a reload), so coming back doesn't search again.
const found = new Map<string, PermitsResponse>();

function Progress() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - start), 500);
    return () => clearInterval(id);
  }, []);
  const current = STEPS.filter((s) => elapsed >= s.at).length - 1;
  return (
    <div className="progress" role="status" aria-live="polite">
      <h2>Checking the official pages…</h2>
      <p className="muted">This usually takes under a minute.</p>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s.label} className={i < current ? "done" : i === current ? "now" : ""}>
            <span className={`step-dot ${s.who}`}>{i < current ? "✓" : i + 1}</span>
            <span>{s.label}</span>
            <span className={`pill ${s.who}`}>{s.who === "tavily" ? "⌕ Tavily" : "✧ Claude"}</span>
          </li>
        ))}
      </ol>
      <p className="muted small">{Math.round(elapsed / 1000)}s</p>
    </div>
  );
}

function host(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

function PermitItem({ permit }: { permit: Permit }) {
  return (
    <article className="permit">
      <h4>{permit.name}</h4>
      <p className="permit-issuer muted small">Issued by {permit.issuer}</p>
      {permit.why && <p className="permit-why">{permit.why}</p>}
      <blockquote>
        “{permit.quote}”
        <a href={permit.source_url} target="_blank" rel="noreferrer">{host(permit.source_url)} ↗</a>
      </blockquote>
    </article>
  );
}

export default function Compliance({ run }: { run: AnalyzeResponse }) {
  const isSample = run.source === "sample";
  const { website, business_type, neighborhood, city } = run.request;
  const key = JSON.stringify([website, business_type, neighborhood, city]);
  const [result, setResult] = useState<PermitsResponse | null>(() => (isSample ? null : found.get(key) ?? null));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Sample workspaces only ever show sample permits; never call the live search for a fictional shop.
  useEffect(() => {
    if (!isSample) return;
    let live = true;
    loadSamplePermits().then((r) => { if (live) setResult(r); });
    return () => { live = false; };
  }, [isSample]);

  async function search() {
    if (isSample) return;
    setLoading(true);
    setError("");
    try {
      const r = await findPermits(run.request);
      found.set(key, r);
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <section className="card"><Progress /></section>;
  if (isSample && !result) return <section className="card"><p className="muted">Loading sample permits…</p></section>;

  if (!result) {
    return (
      <section className="card start">
        <h3>Know which permits your {business_type} likely needs</h3>
        <p className="muted">
          BlendIQ reads official City of {city} and State of Texas pages and lists the permits and licenses
          that apply to a {business_type}. Every entry quotes the page it came from and links to it.
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" className="btn primary" onClick={search}>Find my permits</button>
      </section>
    );
  }

  return (
    <section className="card">
      <div className="card-head">
        <h3>Permits and licenses to check</h3>
        <span className="pill tavily">⌕ Pages read by Tavily · every quote verified</span>
      </div>
      <div className="gap-summary">
        <p className="muted">{result.summary}.</p>
        {!isSample && (
          <button type="button" className="btn ghost sm" onClick={search}>Check again</button>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="notice permit-legal">
        <strong>Not legal advice. Confirm with the issuer.</strong> This list may be incomplete. The quotes are
        checked against the page; the short explanations are written by Claude.
      </p>
      {result.permits.length === 0 && (
        <p className="notice">
          No permit could be verified on the pages found. That does not mean you need none: ask the City of {city}.
        </p>
      )}
      {result.permits.map((p) => <PermitItem key={p.name} permit={p} />)}
    </section>
  );
}
