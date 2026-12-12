import { useEffect, useState } from "react";
import { findCustomers, loadSampleLeads } from "../api";
import { leadsKey, loadLeads, saveLeads } from "../storage";
import type { AnalyzeResponse, FindCustomersResponse, Gap } from "../types";
import { ExampleBlock, useExample } from "./Example";

// One request runs every step on the server; timings are estimates so the owner sees what's happening.
const STEPS = [
  { who: "tavily", label: "Finding your competitors' review pages", at: 0 },
  { who: "tavily", label: "Reading their reviews", at: 5000 },
  { who: "claude", label: "Pulling out complaints, verifying every quote", at: 10000 },
  { who: "claude", label: "Writing how you can answer each one", at: 20000 },
] as const;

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
      <h2>Reading what their customers say…</h2>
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

function Badge({ ok, label }: { ok: boolean; label: string }) {
  return <span className={`badge ${ok ? "pass" : "fail"}`}>{ok ? "✓" : "✗"} {label}</span>;
}

function GapItem({ gap, copied, onCopy }: { gap: Gap; copied: boolean; onCopy: () => void }) {
  const where = [gap.competitor, gap.site, gap.date].filter(Boolean).join(" · ");
  return (
    <article className="gap">
      <h4>{gap.want}</h4>
      <blockquote>
        “{gap.quote}”
        <a href={gap.review_url} target="_blank" rel="noreferrer">{where} ↗</a>
      </blockquote>
      {gap.pitch ? (
        <div className="gap-pitch">
          <p className="after">{gap.pitch}</p>
          <p className="muted small">Fact used: {gap.fact_used}</p>
          <div className="row">
            {gap.badges && <Badge ok={gap.badges.no_never_say} label="No never-say words" />}
            {gap.badges && <Badge ok={gap.badges.uses_must_mention} label="Uses a must-mention" />}
            <button type="button" className="btn ghost sm" onClick={onCopy}>{copied ? "Copied" : "Copy"}</button>
          </div>
        </div>
      ) : (
        <p className="gap-todo">
          Your website doesn't say anything that answers this yet. If you can, add it to your site and check again.
        </p>
      )}
    </article>
  );
}

export default function FindCustomers({ run }: { run: AnalyzeResponse }) {
  const isSample = run.source === "sample";
  const key = leadsKey(run);
  const [leads, setLeads] = useState<FindCustomersResponse | null>(() => (isSample ? null : loadLeads(key)));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<number | null>(null);

  // Sample workspaces only ever show sample leads; never call the live search with fictional competitors.
  useEffect(() => {
    if (!isSample) return;
    let live = true;
    loadSampleLeads().then((l) => { if (live) setLeads(l); });
    return () => { live = false; };
  }, [isSample]);

  // A live run with nothing verified shows the labeled example below it, so a demo is never blank.
  const example = useExample(
    !isSample && !!leads && leads.gaps.length === 0 && (leads.praise ?? []).length === 0, loadSampleLeads);

  async function search() {
    if (isSample) return;
    setLoading(true);
    setError("");
    try {
      const r = await findCustomers(run.request, run.competitors);
      setLeads(r);
      saveLeads(key, r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  async function copy(text: string, i: number) {
    await navigator.clipboard.writeText(text);
    setCopied(i);
    setTimeout(() => setCopied(null), 1500);
  }

  if (loading) return <section className="card"><Progress /></section>;
  if (isSample && !leads) return <section className="card"><p className="muted">Loading sample leads…</p></section>;

  if (!leads) {
    const none = run.competitors.length === 0;
    return (
      <section className="card start">
        <h3>Win the customers your competitors are letting down</h3>
        <p className="muted">
          BlendIQ reads public reviews of {none ? "your nearby competitors" : `${run.competitors.map((c) => c.name).join(", ")}`},
          finds what their customers complained about, and shows how you can answer it with facts from your own site.
          Every quote is checked against the review page and linked.
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        {none ? (
          <p className="notice">Your last analysis found no competitors to read. Re-run it with a broader neighborhood first.</p>
        ) : (
          <button type="button" className="btn primary" onClick={search}>Read competitor reviews</button>
        )}
      </section>
    );
  }

  const answered = leads.gaps.filter((g) => g.pitch).length;
  const praise = leads.praise ?? [];   // older saved results have no praise field
  return (
    <section className="card">
      <div className="card-head">
        <h3>What their customers want</h3>
        <span className="pill tavily">⌕ Reviews read by Tavily · every quote verified</span>
      </div>
      <div className="gap-summary">
        <p className="muted">
          {leads.summary}. {answered} of {leads.gaps.length} you can answer today.
        </p>
        {!isSample && (
          <button type="button" className="btn ghost sm" onClick={search}>Check again</button>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {leads.gaps.length === 0 && (
        <p className="notice">
          No verified complaints in their public reviews right now.
          {praise.length > 0 ? " Here is what their customers love, so you can match it." : " Check back next month."}
        </p>
      )}
      {leads.gaps.map((g, i) => (
        <GapItem key={g.quote} gap={g} copied={copied === i} onCopy={() => copy(g.pitch, i)} />
      ))}
      {praise.length > 0 && (
        <>
          <h4 className="praise-head">What their customers love</h4>
          {praise.map((p) => (
            <article className="gap" key={p.quote}>
              <h4>{p.want}</h4>
              <blockquote>
                “{p.quote}”
                <a href={p.review_url} target="_blank" rel="noreferrer">
                  {[p.competitor, p.site, p.date].filter(Boolean).join(" · ")} ↗
                </a>
              </blockquote>
            </article>
          ))}
        </>
      )}
      {example && (
        <ExampleBlock what="verified competitor gaps">
          {example.gaps.map((g, i) => (
            <GapItem key={`ex-${g.quote}`} gap={g} copied={copied === 100 + i} onCopy={() => copy(g.pitch, 100 + i)} />
          ))}
        </ExampleBlock>
      )}
      <p className="muted small gap-foot">
        BlendIQ never posts or contacts anyone for you. Use these lines on your site, menu board or socials.
      </p>
    </section>
  );
}
