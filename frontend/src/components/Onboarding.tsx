import { useEffect, useState, type FormEvent } from "react";
import { health, type Health } from "../api";
import { toRequest, type Draft } from "../draft";
import { BusinessFields, VoiceFields } from "./Fields";
import AnalyzeProgress from "./AnalyzeProgress";

interface Props {
  draft: Draft;
  onDraft: (d: Draft) => void;
  loading: boolean;
  error: string;
  onRun: () => void;
  onSample: () => void;
}

export default function Onboarding({ draft, onDraft, loading, error, onRun, onSample }: Props) {
  const [step, setStep] = useState<1 | 2>(1);
  const [h, setH] = useState<Health | null | "down">(null);
  useEffect(() => { health().then(setH, () => setH("down")); }, []);

  const missing = h && h !== "down" ? [!h.tavily_key && "TAVILY_API_KEY", !h.anthropic_key && "ANTHROPIC_API_KEY"].filter(Boolean) : [];

  function next(e: FormEvent) {
    e.preventDefault();
    const skip = (e.nativeEvent as SubmitEvent).submitter?.dataset.skip === "voice";
    if (step === 1 && !skip) setStep(2);
    else onRun();
  }

  return (
    <div className="onboard">
      <div className="onboard-card">
        <div className="onboard-top">
          <div className="logo dark">Blend<span>IQ</span></div>
          {!loading && <span className="muted small">Step {step} of 2</span>}
        </div>
        {loading ? (
          <AnalyzeProgress website={toRequest(draft).website} />
        ) : (
          <form onSubmit={next}>
            <h1>{step === 1 ? "Which business should we check?" : "How do you sound? (optional)"}</h1>
            <p className="muted lead">
              {step === 1
                ? "Tavily finds 5 competitors near you and reads their sites. Claude finds the lines you share with them."
                : "Claude rewrites your shared lines in this voice, using only facts from your own site. Leave it blank for a neutral tone."}
            </p>

            {h === "down" && <p className="notice">The backend isn't reachable. Start it with <code>uvicorn backend.main:app --port 8000</code>.</p>}
            {missing.length > 0 && <p className="notice">Add {missing.join(" and ")} to <code>.env</code> and restart the backend to run a live analysis.</p>}
            {error && <p className="error" role="alert">{error}</p>}

            <div className="onboard-body">
              {step === 1 ? <BusinessFields draft={draft} onChange={onDraft} /> : <VoiceFields draft={draft} onChange={onDraft} />}
            </div>

            <div className="actions">
              {step === 2 && <button type="button" className="btn ghost" onClick={() => setStep(1)}>← Back</button>}
              <button type="submit" className="btn primary lg">{step === 1 ? "Continue →" : "Run the check"}</button>
              {step === 1 && <button type="submit" className="btn ghost lg" data-skip="voice">Skip voice and run</button>}
            </div>
            <p className="muted small">
              Just looking? <button type="button" className="link" onClick={onSample}>Explore with sample data</button>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
