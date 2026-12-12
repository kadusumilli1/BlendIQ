import { PRESETS } from "../presets";
import { withPreset, type Draft } from "../draft";

interface Props { draft: Draft; onChange: (d: Draft) => void }

export function BusinessFields({ draft, onChange }: Props) {
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...draft, [k]: e.target.value });
  return (
    <div className="fields">
      <label>Business name<input required placeholder="Bloom Coffee Co." value={draft.name} onChange={set("name")} /></label>
      <label>Your website<input required placeholder="bloomcoffee.com" inputMode="url" value={draft.website} onChange={set("website")} /></label>
      <label>Business type<input required placeholder="coffee shop" value={draft.businessType} onChange={set("businessType")} /></label>
      <label>Neighborhood<input required placeholder="East Austin" value={draft.neighborhood} onChange={set("neighborhood")} /></label>
      <label>City<input required value={draft.city} onChange={set("city")} /></label>
    </div>
  );
}

export function VoiceFields({ draft, onChange }: Props) {
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...draft, [k]: e.target.value });
  return (
    <>
      <div className="presets">
        <span className="muted small">Start from a preset:</span>
        {Object.keys(PRESETS).map((name) => (
          <button type="button" key={name} className="btn ghost sm" onClick={() => onChange(withPreset(draft, name))}>{name}</button>
        ))}
      </div>
      <div className="fields">
        <label>3 tone words<input placeholder="warm, neighborly, unhurried" value={draft.tone} onChange={set("tone")} /></label>
        <label>Never say<input placeholder="artisanal, best in town" value={draft.neverSay} onChange={set("neverSay")} /></label>
        <label>Must mention<input placeholder="Rosa, since 2014" value={draft.mustMention} onChange={set("mustMention")} /></label>
      </div>
      <label>A sample you wrote<textarea rows={2} placeholder="Pull up a chair. We probably already know your order." value={draft.sample} onChange={set("sample")} /></label>
    </>
  );
}
