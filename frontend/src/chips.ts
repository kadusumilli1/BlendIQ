import type { AnalyzeResponse } from "./types";

// Each competitor owns one paint chip, by its position in the run's competitor list.
// The owner's chip is the accent (teal). Chip colours are data: show them only as swatches, never as text.
const CHIPS = ["var(--chip-1)", "var(--chip-2)", "var(--chip-3)", "var(--chip-4)", "var(--chip-5)", "var(--chip-6)"];
export const OWNER_CHIP = "var(--accent)";

export function chipFor(run: AnalyzeResponse, ...keys: string[]): string {
  // Keys may be competitor URLs or names (review data carries names); the first match wins.
  const i = run.competitors.findIndex((c) => keys.includes(c.url) || keys.includes(c.name));
  return i < 0 ? "var(--border)" : CHIPS[i % CHIPS.length];
}

/** Shared-line count per competitor URL. */
export function sharedCounts(run: AnalyzeResponse): Map<string, number> {
  const counts = new Map<string, number>();
  run.shared.forEach((s) => s.matches.forEach((m) => counts.set(m.url, (counts.get(m.url) ?? 0) + 1)));
  return counts;
}
