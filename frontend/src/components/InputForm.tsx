import { useState, type FormEvent } from "react";
import { PRESETS } from "../presets";
import type { AnalyzeRequest } from "../types";

const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

interface Props {
  loading: boolean;
  onSubmit: (req: AnalyzeRequest) => void;
  onLoadSaved: () => void;
}

export default function InputForm({ loading, onSubmit, onLoadSaved }: Props) {
  const [website, setWebsite] = useState("");
  const [businessType, setBusinessType] = useState("coffee shop");
  const [neighborhood, setNeighborhood] = useState("East Austin");
  const [tone, setTone] = useState("");
  const [sample, setSample] = useState("");
  const [neverSay, setNeverSay] = useState("");
  const [mustMention, setMustMention] = useState("");

  function applyPreset(name: string) {
    const p = PRESETS[name];
    setTone(p.tone_words.join(", "));
    setSample(p.sample);
    setNeverSay(p.never_say.join(", "));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit({
      website: website.trim(),
      business_type: businessType.trim(),
      neighborhood: neighborhood.trim(),
      city: "Austin",
      voice: { tone_words: list(tone), sample, never_say: list(neverSay), must_mention: list(mustMention) },
    });
  }

  return (
    <form className="card" onSubmit={submit}>
      <div className="card-head">
        <h3>Analyze your website</h3>
        <span className="pill tavily">⌕ Tavily finds and reads 5 nearby competitors</span>
      </div>
      <div className="fields">
        <label>Your website<input type="url" required placeholder="https://yourshop.com" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
        <label>Business type<input required value={businessType} onChange={(e) => setBusinessType(e.target.value)} /></label>
        <label>Neighborhood<input required value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} /></label>
      </div>
      <fieldset>
        <legend>Your voice</legend>
        <div className="presets">
          {Object.keys(PRESETS).map((name) => (
            <button type="button" key={name} className="btn ghost sm" onClick={() => applyPreset(name)}>{name}</button>
          ))}
        </div>
        <div className="fields">
          <label>3 tone words<input placeholder="warm, neighborly, unhurried" value={tone} onChange={(e) => setTone(e.target.value)} /></label>
          <label>Never say<input placeholder="artisanal, best in town" value={neverSay} onChange={(e) => setNeverSay(e.target.value)} /></label>
          <label>Must mention<input placeholder="Rosa, since 2014" value={mustMention} onChange={(e) => setMustMention(e.target.value)} /></label>
        </div>
        <label>A sample you wrote<textarea rows={2} value={sample} onChange={(e) => setSample(e.target.value)} /></label>
      </fieldset>
      <div className="actions">
        <button type="submit" className="btn primary" disabled={loading}>{loading ? "Tavily is reading, Claude is comparing…" : "✧ Analyze"}</button>
        <button type="button" className="btn ghost" disabled={loading} onClick={onLoadSaved}>Load saved run</button>
      </div>
    </form>
  );
}
