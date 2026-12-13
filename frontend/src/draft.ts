import type { AnalyzeRequest } from "./types";
import { PRESETS } from "./presets";
import { cityStateFrom, stateOf } from "./states";

// Editable form state for onboarding and "Business & voice". Lists are comma-separated strings.
export interface Draft {
  name: string; // display only, kept in the browser (not part of the API contract)
  website: string;
  businessType: string;
  neighborhood: string; // a neighborhood name or a street address; both go to the API's `neighborhood`
  place: "area" | "address"; // which one the owner typed (display only)
  city: string;
  state: string;
  tone: string;
  sample: string;
  neverSay: string;
  mustMention: string;
}

export const emptyDraft: Draft = {
  name: "", website: "", businessType: "coffee shop", neighborhood: "", place: "area", city: "", state: "",
  tone: "", sample: "", neverSay: "", mustMention: "",
};

const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

export function normalizeUrl(u: string): string {
  const t = u.trim();
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

// A street address that names its city and state wins over the City and State boxes.
export function withAddressCity(d: Draft): Draft {
  const found = d.place === "address" ? cityStateFrom(d.neighborhood) : null;
  return found ? { ...d, ...found } : d;
}

export function toRequest(draft: Draft): AnalyzeRequest {
  const d = withAddressCity(draft);
  return {
    website: normalizeUrl(d.website),
    business_type: d.businessType.trim(),
    neighborhood: d.neighborhood.trim(),
    city: d.city.trim(),
    state: d.state,
    voice: { tone_words: list(d.tone), sample: d.sample.trim(), never_say: list(d.neverSay), must_mention: list(d.mustMention) },
  };
}

export function fromRequest(r: AnalyzeRequest, name = ""): Draft {
  return withAddressCity({
    name,
    website: r.website,
    businessType: r.business_type,
    neighborhood: r.neighborhood,
    place: /^\d/.test(r.neighborhood.trim()) ? "address" : "area",
    city: r.city,
    state: stateOf(r),
    tone: r.voice.tone_words.join(", "),
    sample: r.voice.sample,
    neverSay: r.voice.never_say.join(", "),
    mustMention: r.voice.must_mention.join(", "),
  });
}

export function withPreset(d: Draft, preset: string): Draft {
  const p = PRESETS[preset];
  return { ...d, tone: p.tone_words.join(", "), sample: p.sample, neverSay: p.never_say.join(", ") };
}
