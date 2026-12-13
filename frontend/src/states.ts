import type { AnalyzeRequest } from "./types";

// Same list as backend/models.py US_STATES.
export const US_STATES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado",
  CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia",
  HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky",
  LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire",
  NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota",
  OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island",
  SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont",
  VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};

// Runs saved in the browser before `state` existed were all Texas.
export const stateOf = (r: AnalyzeRequest) => r.state || "TX";
export const stateName = (r: AnalyzeRequest) => US_STATES[stateOf(r)] ?? stateOf(r);

// "10665 Shaenfield Rd, San Antonio, TX 78254" -> { city: "San Antonio", state: "TX" }
export function cityStateFrom(address: string): { city: string; state: string } | null {
  const m = address.match(/,\s*([^,\d]+?)\s*,\s*([A-Za-z]{2})(?:\s+\d{5}(?:-\d{4})?)?(?:\s*,\s*(?:USA?|United States))?\s*$/);
  const state = m?.[2].toUpperCase() ?? "";
  const unit = /^(suite|ste|unit|apt|floor|fl|bldg|building|po box)\b/i.test(m?.[1] ?? "");
  return m && US_STATES[state] && !unit ? { city: m[1], state } : null;
}

// The location line under the business name, without repeating a city the address already ends with.
export function whereLine(r: AnalyzeRequest): string {
  const inAddress = cityStateFrom(r.neighborhood);
  const repeated = inAddress?.city.toLowerCase() === r.city.toLowerCase() && inAddress.state === stateOf(r);
  return repeated ? r.neighborhood : `${r.neighborhood}, ${r.city}, ${stateOf(r)}`;
}
