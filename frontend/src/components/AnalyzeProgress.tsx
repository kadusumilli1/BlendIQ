import { useEffect, useState } from "react";

// One request runs all four steps on the server; timings are estimates so the user sees what's happening.
const STEPS = [
  { who: "tavily", label: "Finding nearby competitors", at: 0 },
  { who: "tavily", label: "Reading your site and theirs", at: 4000 },
  { who: "claude", label: "Comparing lines, verifying every quote", at: 14000 },
  { who: "claude", label: "Writing rewrites from your own facts", at: 32000 },
] as const;

export default function AnalyzeProgress({ website }: { website: string }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - start), 500);
    return () => clearInterval(id);
  }, []);
  const current = STEPS.filter((s) => elapsed >= s.at).length - 1;

  return (
    <div className="progress" role="status" aria-live="polite">
      <h2>Building your market intelligence…</h2>
      <p className="muted">Analyzing {website}. This usually takes under a minute.</p>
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
