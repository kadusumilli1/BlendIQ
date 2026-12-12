import { useState } from "react";
import type { Rewrite } from "../types";

function Badge({ ok, label }: { ok: boolean; label: string }) {
  return <span className={`badge ${ok ? "pass" : "fail"}`}>{ok ? "✓" : "✗"} {label}</span>;
}

export default function Rewrites({ rewrites }: { rewrites: Rewrite[] }) {
  const [copied, setCopied] = useState<number | null>(null);
  if (!rewrites.length) return null;

  async function copy(text: string, i: number) {
    await navigator.clipboard.writeText(text);
    setCopied(i);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <section className="card">
      <h2>Rewrites in your voice</h2>
      {rewrites.map((r, i) => (
        <article className="rewrite" key={r.before}>
          <p className="before">{r.before}</p>
          <p className="after">{r.after}</p>
          <p className="muted">
            Fact used: {r.fact_used} · <a href={r.source_url} target="_blank" rel="noreferrer">source</a>
          </p>
          <div className="row">
            <Badge ok={r.badges.no_never_say} label="No never-say words" />
            <Badge ok={r.badges.uses_must_mention} label="Uses a must-mention" />
            <button type="button" className="secondary" onClick={() => copy(r.after, i)}>{copied === i ? "Copied" : "Copy"}</button>
          </div>
        </article>
      ))}
    </section>
  );
}
