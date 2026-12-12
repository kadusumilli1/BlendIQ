import { useState, type FormEvent } from "react";
import type { AnalyzeResponse } from "../types";
import type { Draft } from "../draft";
import { downloadRun } from "../storage";
import { BusinessFields, VoiceFields } from "./Fields";

interface Props {
  initial: Draft;
  run: AnalyzeResponse | null;
  loading: boolean;
  onSubmit: (d: Draft) => void;
  onLoadSaved: () => void;
  onReset: () => void;
}

// "Business & voice": edit the onboarded profile and re-run the analysis.
export default function InputForm({ initial, run, loading, onSubmit, onLoadSaved, onReset }: Props) {
  const [draft, setDraft] = useState(initial);

  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit(draft);
  }

  return (
    <>
      <form className="card" onSubmit={submit}>
        <div className="card-head">
          <h3>Your business</h3>
          <span className="pill tavily">Tavily finds and reads 5 nearby competitors</span>
        </div>
        <BusinessFields draft={draft} onChange={setDraft} />
        <fieldset>
          <legend>How your rewrites should sound</legend>
          <p className="hint voice-intro">Optional. These settings only change the lines Claude writes for you. Leave them blank for a neutral tone.</p>
          <VoiceFields draft={draft} onChange={setDraft} />
        </fieldset>
        <div className="actions">
          <button type="submit" className="btn primary" disabled={loading}>{loading ? "Tavily is reading, Claude is comparing…" : "Re-run analysis"}</button>
          <button type="button" className="btn ghost" disabled={loading} onClick={onLoadSaved}>Load saved run</button>
        </div>
      </form>

      <section className="card">
        <h3>Your data</h3>
        <p className="muted">
          {run ? `Current run: ${run.source} data for ${run.request.website}.` : "No run yet."} Runs are saved in this browser only.
        </p>
        <div className="row">
          {run && <button type="button" className="btn ghost" onClick={() => downloadRun(run)}>Download run JSON</button>}
          <button type="button" className="btn ghost danger" disabled={loading} onClick={onReset}>Start over with a new business</button>
        </div>
      </section>
    </>
  );
}
