import { useEffect, useState } from "react";

export interface Step { label: string; at: number }

// One request runs every step on the server; step timings are estimates so the owner sees what is happening.
export function StepProgress({ title, note = "This usually takes under a minute.", steps }: {
  title: string;
  note?: string;
  steps: readonly Step[];
}) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - start), 500);
    return () => clearInterval(id);
  }, []);
  const current = steps.filter((s) => elapsed >= s.at).length - 1;

  return (
    <div className="progress" role="status" aria-live="polite">
      <h2>{title}</h2>
      <p className="muted">{note}</p>
      <ol className="steps">
        {steps.map((s, i) => (
          <li key={s.label} className={i < current ? "done" : i === current ? "now" : ""}>
            <span className="step-dot">{i < current ? "✓" : i + 1}</span>
            <span>{s.label}</span>
          </li>
        ))}
      </ol>
      <p className="muted small elapsed">{Math.round(elapsed / 1000)}s</p>
    </div>
  );
}

const STEPS: readonly Step[] = [
  { label: "Finding nearby competitors", at: 0 },
  { label: "Reading your site and theirs", at: 4000 },
  { label: "Comparing lines, verifying every quote", at: 14000 },
  { label: "Writing rewrites from your own facts", at: 32000 },
];

export default function AnalyzeProgress({ website }: { website: string }) {
  return <StepProgress title={`Checking ${website || "your site"} against nearby competitors`} steps={STEPS} />;
}
