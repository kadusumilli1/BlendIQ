import { useEffect, useRef, useState, type FormEvent } from "react";
import Logo from "./Logo";
import { health, type Health } from "../api";
import { toRequest, type Draft } from "../draft";
import { BusinessFields, VoiceFields } from "./Fields";
import AnalyzeProgress from "./AnalyzeProgress";
import sample from "../../../data/sample_run.json";

interface Props {
  draft: Draft;
  onDraft: (d: Draft) => void;
  loading: boolean;
  error: string;
  onRun: () => void;
  onSample: () => void;
}

// The first screen shows one real pair from the bundled sample run, labelled as a sample.
const example = sample.shared[0];
const exampleShops = [
  { who: "Your site", line: example.owner_line, chip: "var(--accent)" },
  { who: example.matches[0].competitor, line: example.matches[0].line, chip: "var(--chip-1)" },
];

// Step 0 is the first screen (one field). Steps 1 and 2 collect what the search needs.
export default function Onboarding({ draft, onDraft, loading, error, onRun, onSample }: Props) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [h, setH] = useState<Health | null | "down">(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { health().then(setH, () => setH("down")); }, []);
  // The website is already typed, so the keyboard lands on the next empty field.
  useEffect(() => { if (step === 1) form.current?.querySelector("input")?.focus(); }, [step]);

  const missing = h && h !== "down" ? [!h.tavily_key && "TAVILY_API_KEY", !h.anthropic_key && "ANTHROPIC_API_KEY"].filter(Boolean) : [];
  const failed = error && <p className="error" role="alert">{error}</p>;

  function next(e: FormEvent) {
    e.preventDefault();
    const skip = (e.nativeEvent as SubmitEvent).submitter?.dataset.skip === "voice";
    if (step === 0) setStep(1);
    else if (step === 1 && !skip) setStep(2);
    else onRun();
  }

  if (step === 0 && !loading) {
    return (
      <div className="landing">
        <header className="landing-top">
          <Logo />
          <button type="button" className="btn ghost" onClick={onSample}>Load sample</button>
        </header>
        <main className="landing-main">
          <h1>Do you sound like every shop on your street?</h1>
          <p className="landing-sub">Paste your website. See the lines you share with neighbors, and what to say instead.</p>
          {failed}
          <form className="site-form" onSubmit={next}>
            <input required pattern=".*\S.*" inputMode="url" autoComplete="url" aria-label="Your website" placeholder="yourshop.com"
              value={draft.website} onChange={(e) => onDraft({ ...draft, website: e.target.value })} />
            <button type="submit" className="btn primary lg">Check my site</button>
          </form>
          <div className="compare">
            {exampleShops.map((s) => (
              <figure key={s.who} style={{ "--c": s.chip } as React.CSSProperties}>
                <blockquote>“{s.line}”</blockquote>
                <figcaption>{s.who}</figcaption>
              </figure>
            ))}
          </div>
          <p className="muted small">Sample shops, not real businesses.</p>
        </main>
      </div>
    );
  }

  return (
    <div className="onboard">
      <div className="onboard-card">
        <div className="onboard-top">
          <Logo />
          {!loading && <span className="muted small">Step {step} of 2</span>}
        </div>
        {loading ? (
          <AnalyzeProgress website={toRequest(draft).website} />
        ) : (
          <form ref={form} onSubmit={next}>
            <h1>{step === 1 ? "Which business should we check?" : "How do you sound? (optional)"}</h1>
            <p className="muted lead">
              {step === 1
                ? "We find 5 competitors near you, read their websites and show the lines you share with them."
                : "Your shared lines are rewritten in this voice, using only facts from your own site. Leave it blank for a neutral tone."}
            </p>

            {h === "down" && <p className="notice">The backend isn't reachable. Start it with <code>uvicorn backend.main:app --port 8000</code>.</p>}
            {missing.length > 0 && <p className="notice">Add {missing.join(" and ")} to <code>.env</code> and restart the backend to run a live analysis.</p>}
            {failed}

            <div className="onboard-body">
              {step === 1 ? <BusinessFields draft={draft} onChange={onDraft} /> : <VoiceFields draft={draft} onChange={onDraft} />}
            </div>

            <div className="actions">
              <button type="button" className="btn ghost" onClick={() => setStep(step === 2 ? 1 : 0)}>← Back</button>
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
