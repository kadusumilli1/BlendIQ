import { PRESETS } from "../presets";
import { withAddressCity, withPreset, type Draft } from "../draft";
import { US_STATES } from "../states";

interface Props { draft: Draft; onChange: (d: Draft) => void }

export function BusinessFields({ draft, onChange }: Props) {
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...draft, [k]: e.target.value });
  const isAddress = draft.place === "address";
  // Switching clears the field so a neighborhood name is never sent as an address, or the reverse.
  const setPlace = (place: Draft["place"]) => { if (place !== draft.place) onChange({ ...draft, place, neighborhood: "" }); };
  return (
    <>
      <div className="fields">
        <label>Business name<input required placeholder="Bloom Coffee Co." value={draft.name} onChange={set("name")} /></label>
        <label>Your website<input required placeholder="bloomcoffee.com" inputMode="url" value={draft.website} onChange={set("website")} /></label>
        <label>Business type<input required placeholder="coffee shop" value={draft.businessType} onChange={set("businessType")} /></label>
      </div>
      <div className="place" role="radiogroup" aria-label="Where is the business?">
        <span className="place-q">Where is it?</span>
        <label className="choice"><input type="radio" name="place" checked={isAddress} onChange={() => setPlace("address")} />Street address</label>
        <label className="choice"><input type="radio" name="place" checked={!isAddress} onChange={() => setPlace("area")} />Neighborhood</label>
      </div>
      <div className="fields">
        {isAddress
          ? <label>Street address<input required placeholder="1200 E 6th St, Austin, TX 78702" autoComplete="street-address" value={draft.neighborhood}
              onChange={(e) => {
                const next = { ...draft, neighborhood: e.target.value };
                // A finished ZIP means the address is complete, so Enter submits with the right city.
                onChange(/\d{5}(-\d{4})?\s*$/.test(e.target.value) ? withAddressCity(next) : next);
              }}
              onBlur={() => onChange(withAddressCity(draft))} /></label>
          : <label>Neighborhood<input required placeholder="East Austin" value={draft.neighborhood} onChange={set("neighborhood")} /></label>}
        <div className="city-state">
          <label>City<input required pattern=".*\S.*" placeholder="Austin" value={draft.city} onChange={set("city")} /></label>
          <label>State
            <select required value={draft.state} onChange={(e) => onChange({ ...draft, state: e.target.value })}>
              <option value="" disabled>Select</option>
              {Object.entries(US_STATES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </select>
          </label>
        </div>
      </div>
      <p className="hint place-hint">Competitors are searched near {isAddress ? "this address" : "this neighborhood"}.</p>
    </>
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
        <label>3 words for how you sound
          <input placeholder="warm, neighborly, unhurried" value={draft.tone} onChange={set("tone")} />
          <span className="hint">Rewrites use this tone.</span>
        </label>
        <label>Words to avoid
          <input placeholder="artisanal, best in town" value={draft.neverSay} onChange={set("neverSay")} />
          <span className="hint">Code checks that no rewrite uses them.</span>
        </label>
        <label>Always mention
          <input placeholder="Rosa, since 2014" value={draft.mustMention} onChange={set("mustMention")} />
          <span className="hint">A name, a year or a detail only you have.</span>
        </label>
      </div>
      <label>Something you wrote yourself
        <textarea rows={2} placeholder="Pull up a chair. We probably already know your order." value={draft.sample} onChange={set("sample")} />
        <span className="hint">A line from your menu board, Instagram or a sign. Rewrites follow its style.</span>
      </label>
    </>
  );
}
