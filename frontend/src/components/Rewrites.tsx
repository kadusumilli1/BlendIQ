import { useState } from "react";
import type { Rewrite } from "../types";

function Badge({ ok, label }: { ok: boolean; label: string }) {
  return <span className={`badge ${ok ? "pass" : "fail"}`}>{ok ? "✓" : "✗"} {label}</span>;
}

export default function Rewrites({ rewrites }: { rewrites: Rewrite[] }) {
  const [copied, setCopied] = useState<number | null>(null);
  if (!rewrites.length) return <section className="card"><p className="muted">No rewrites yet. Run an analysis first.</p></section>;

  async function copy(text: string, i: number) {
    await navigator.clipboard.writeText(text);
    setCopied(i);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <section className="card">
      <div className="card-head">
        <h3>Rewrites in your voice</h3>
        <span className="pill claude">✧ Written by Claude, checked in code</span>
      </div>
      {rewrites.map((r, i) => (
        <article className="rewrite" key={r.before}>
          <p className="before">{r.before}</p>
          <p className="after">{r.after}</p>
          <p className="muted small">
            Fact used: {r.fact_used} · <a href={r.source_url} target="_blank" rel="noreferrer">source ↗</a>
          </p>
          <div className="row">
            <Badge ok={r.badges.no_never_say} label="No never-say words" />
            <Badge ok={r.badges.uses_must_mention} label="Uses a must-mention" />
            <button type="button" className="btn ghost sm" onClick={() => copy(r.after, i)}>{copied === i ? "Copied" : "Copy"}</button>
          </div>
        </article>
      ))}
    </section>
  );
}
