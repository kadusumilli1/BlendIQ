import { useEffect, useState } from "react";
import { askPermits, findPermits, loadSamplePermits } from "../api";
import type { AnalyzeResponse, Permit, PermitsResponse } from "../types";
import "./Compliance.css";
import { StepProgress, type Step } from "./AnalyzeProgress";
import { ExampleBlock, useExample } from "./Example";
import { loadDonePermits, saveDonePermits } from "../storage";
import { stateName, stateOf } from "../states";
import { quoteLink } from "../quoteLink";

const STEPS: readonly Step[] = [
  { label: "Searching official city, county and state sites", at: 0 },
  { label: "Reading the official pages", at: 3000 },
  { label: "Listing permits, verifying every quote", at: 8000 },
];

// Results survive switching pages (not a reload), so coming back doesn't search again.
const found = new Map<string, PermitsResponse>();


function host(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

// `onMark` adds the "I already have this" button; `onUndo` shows the short Completed form.
function PermitItem({ permit, onMark, onUndo }: { permit: Permit; onMark?: () => void; onUndo?: () => void }) {
  if (onUndo) {
    return (
      <article className="permit permit-done">
        <div>
          <h4>{permit.name}</h4>
          <p className="permit-issuer muted small">
            Issued by {permit.issuer} · <a href={permit.source_url} target="_blank" rel="noreferrer">{host(permit.source_url)} ↗</a>
          </p>
        </div>
        <button type="button" className="btn ghost sm" onClick={onUndo}>Move back</button>
      </article>
    );
  }
  return (
    <article className="permit">
      <h4>{permit.name}</h4>
      <p className="permit-issuer muted small">Issued by {permit.issuer}</p>
      {permit.why && <p className="permit-why">{permit.why}</p>}
      <blockquote>
        “{permit.quote}”
        <a href={quoteLink(permit.source_url, permit.quote)} target="_blank" rel="noreferrer">{host(permit.source_url)} ↗</a>
      </blockquote>
      <div className="permit-actions">
        {onMark && <button type="button" className="btn ghost sm" onClick={onMark}>I already have this</button>}
        <button type="button" className="btn ghost sm permit-agent" disabled
          title="Coming soon: an AI agent fills in this application and files it for you">
          Have an AI agent fill and file this <span className="soon">Coming soon</span>
        </button>
      </div>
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
        BlendIQ checks official {run.request.city} and {stateName(run.request)} government pages for the permits it needs.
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
  const state = stateOf(run.request);
  const key = JSON.stringify([website, business_type, neighborhood, city, state]);
  const [result, setResult] = useState<PermitsResponse | null>(() => (isSample ? null : found.get(key) ?? null));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"todo" | "done">("todo");
  const [done, setDone] = useState<string[]>(() => loadDonePermits(key));

  function mark(name: string, isDone: boolean) {
    const next = isDone ? [...done, name] : done.filter((n) => n !== name);
    setDone(next);
    saveDonePermits(key, next);
  }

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

  if (loading) return <section className="card"><StepProgress title="Checking the official pages" steps={STEPS} /></section>;
  if (isSample && !result) return <section className="card"><p className="muted">Loading sample permits…</p></section>;

  if (!result) {
    return (
      <section className="card start">
        <h3>Permits a {business_type} in {city}, {state} likely needs</h3>
        <p className="muted">
          BlendIQ reads official city, county and {stateName(run.request)} government pages. Every permit quotes its page and links to it.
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
        <span className="pill">Quoted from official pages</span>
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
        checked against the page; the short explanations are generated.
      </p>
      {result.permits.length === 0 && (
        <p className="notice">
          No permit could be verified on the pages found. That does not mean you need none: ask the City of {city}.
        </p>
      )}
      {result.permits.length > 0 && (() => {
        const todo = result.permits.filter((p) => !done.includes(p.name));
        const have = result.permits.filter((p) => done.includes(p.name));
        return (
          <>
            <div className="permit-tabs" role="tablist" aria-label="Permits">
              <button type="button" role="tab" id="tab-todo" aria-selected={tab === "todo"} aria-controls="panel-permits"
                className={tab === "todo" ? "on" : ""} onClick={() => setTab("todo")}>
                To check <span className="count">{todo.length}</span>
              </button>
              <button type="button" role="tab" id="tab-done" aria-selected={tab === "done"} aria-controls="panel-permits"
                className={tab === "done" ? "on" : ""} onClick={() => setTab("done")}>
                Completed <span className="count">{have.length}</span>
              </button>
            </div>
            <div id="panel-permits" role="tabpanel" aria-labelledby={tab === "todo" ? "tab-todo" : "tab-done"}>
              {tab === "todo" && todo.map((p) => <PermitItem key={p.name} permit={p} onMark={() => mark(p.name, true)} />)}
              {tab === "todo" && todo.length === 0 && (
                <p className="permit-empty muted">You have every permit on this list. They are under Completed.</p>
              )}
              {tab === "done" && have.map((p) => <PermitItem key={p.name} permit={p} onUndo={() => mark(p.name, false)} />)}
              {tab === "done" && have.length === 0 && (
                <p className="permit-empty muted">Nothing here yet. Press “I already have this” on a permit to move it here.</p>
              )}
            </div>
          </>
        );
      })()}
      {example && (
        <ExampleBlock what="verified permits">
          {example.permits.map((p) => <PermitItem key={`ex-${p.name}`} permit={p} />)}
        </ExampleBlock>
      )}
      <SpecialRequest run={run} isSample={isSample} />
    </section>
  );
}
