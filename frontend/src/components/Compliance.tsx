import { useEffect, useState } from "react";
import { askPermits, findPermits, loadSamplePermits } from "../api";
import type { AnalyzeResponse, Permit, PermitsResponse } from "../types";
import "./Compliance.css";
import { ExampleBlock, useExample } from "./Example";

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
      <button type="button" className="btn ghost sm permit-agent" disabled
        title="Coming soon: an AI agent fills in this application and files it for you">
        ✧ Have an AI agent fill and file this <span className="soon">Coming soon</span>
      </button>
    </article>
  );
}

// "Special request": a question about one thing the owner wants to do (e.g. sidewalk tables).
function SpecialRequest({ run, isSample }: { run: AnalyzeResponse; isSample: boolean }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<PermitsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const q = question.trim();

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (isSample || q.length < 3) return;
    setLoading(true);
    setError("");
    try {
      setAnswer(await askPermits(run.request, q));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="special">
      <h4>Planning something new?</h4>
      <p className="muted small">
        Ask about one thing you want to do, like outdoor tables, a sign, live music or a food truck.
        BlendIQ checks official {run.request.city} and Texas pages for the permits it needs.
      </p>
      <form className="special-form" onSubmit={ask}>
        <input
          type="text" value={question} maxLength={200} disabled={isSample || loading}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. put tables and chairs on the sidewalk outside"
          aria-label="Special request"
        />
        <button type="submit" className="btn primary sm" disabled={isSample || loading || q.length < 3}>
          {loading ? "Checking…" : "Ask"}
        </button>
      </form>
      {isSample && <p className="muted small">Set up your own business to ask a special request.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {answer && (
        <div className="special-answer" aria-live="polite">
          <p className="muted">For “{answer.question}”: {answer.summary}.</p>
          {answer.permits.length === 0 && (
            <p className="notice">Nothing could be verified on the pages found. Ask the City of {run.request.city} directly.</p>
          )}
          {answer.permits.map((p) => <PermitItem key={p.name} permit={p} />)}
        </div>
      )}
    </div>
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

  const example = useExample(!isSample && !!result && result.permits.length === 0, loadSamplePermits);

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
      {example && (
        <ExampleBlock what="verified permits">
          {example.permits.map((p) => <PermitItem key={`ex-${p.name}`} permit={p} />)}
        </ExampleBlock>
      )}
      <SpecialRequest run={run} isSample={isSample} />
    </section>
  );
}
