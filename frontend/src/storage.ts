import type { AnalyzeResponse, ContentPlanResponse, FindCustomersResponse } from "./types";
import { stateOf } from "./states";
import type { Txn } from "./money";
import { nextWeek } from "./components/WeekCalendar";

// The onboarded business lives in this browser only.
const RUN = "blendiq:run";
const NAME = "blendiq:name";
const LEADS = "blendiq:leads";
const PERMITS_DONE = "blendiq:permits-done";
const PICTURE = "blendiq:picture";
const PLAN = "blendiq:content-plan";
const MONEY = "blendiq:money";

export function loadWorkspace(): { run: AnalyzeResponse | null; name: string } {
  try {
    const raw = localStorage.getItem(RUN);
    return { run: raw ? (JSON.parse(raw) as AnalyzeResponse) : null, name: localStorage.getItem(NAME) ?? "" };
  } catch {
    return { run: null, name: "" };
  }
}

export function saveWorkspace(run: AnalyzeResponse, name: string) {
  try {
    localStorage.setItem(RUN, JSON.stringify(run));
    localStorage.setItem(NAME, name);
  } catch {
    // storage full or disabled: the session still works, it just won't survive a reload
  }
}

export function hasMoney(): boolean {
  try {
    return localStorage.getItem(MONEY) !== null;
  } catch {
    return false; // storage disabled: nothing is saved
  }
}

export function clearWorkspace() {
  localStorage.removeItem(RUN);
  localStorage.removeItem(NAME);
  localStorage.removeItem(LEADS);
  localStorage.removeItem(PERMITS_DONE);
  localStorage.removeItem(PICTURE);
  localStorage.removeItem(PLAN);
  localStorage.removeItem(MONEY);
}

// Leads belong to one analysis: same business, place and competitors. Anything else is stale.
export function leadsKey(run: AnalyzeResponse, name = ""): string {
  const r = run.request;
  return JSON.stringify([r.website, r.business_type, r.neighborhood, r.city, stateOf(r), run.competitors.map((c) => c.url), name.trim()]);
}

export function loadLeads(key: string): FindCustomersResponse | null {
  try {
    const raw = localStorage.getItem(LEADS);
    const saved = raw ? (JSON.parse(raw) as { key: string; leads: FindCustomersResponse }) : null;
    return saved && saved.key === key ? saved.leads : null;
  } catch {
    return null;
  }
}

export function saveLeads(key: string, leads: FindCustomersResponse) {
  try {
    localStorage.setItem(LEADS, JSON.stringify({ key, leads }));
  } catch {
    // storage full or disabled: leads still show until reload
  }
}

// Permits the owner says they already hold, by name, for one business (same key idea as leads).
export function loadDonePermits(key: string): string[] {
  try {
    const raw = localStorage.getItem(PERMITS_DONE);
    const saved = raw ? (JSON.parse(raw) as { key: string; names: string[] }) : null;
    return saved && saved.key === key ? saved.names : [];
  } catch {
    return [];
  }
}

export function saveDonePermits(key: string, names: string[]) {
  try {
    localStorage.setItem(PERMITS_DONE, JSON.stringify({ key, names }));
  } catch {
    // storage full or disabled: the list still works until reload
  }
}

// The owner's uploaded picture, kept for one website so another business never shows it.
export function loadPicture(website: string): string | null {
  try {
    const raw = localStorage.getItem(PICTURE);
    const saved = raw ? (JSON.parse(raw) as { website: string; data: string }) : null;
    return saved && saved.website === website ? saved.data : null;
  } catch {
    return null;
  }
}

export function savePicture(website: string, data: string): boolean {
  try {
    localStorage.setItem(PICTURE, JSON.stringify({ website, data }));
    return true;
  } catch {
    return false; // storage full or disabled
  }
}

export function clearPicture() {
  localStorage.removeItem(PICTURE);
}

// Next week's posts belong to one business, voice and week; any change makes them stale.
export function planKey(run: AnalyzeResponse): string {
  const r = run.request;
  return JSON.stringify([r.website, r.business_type, r.neighborhood, r.city, stateOf(r), r.voice, nextWeek()[0].toDateString()]);
}

export function loadPlan(key: string): ContentPlanResponse | null {
  try {
    const raw = localStorage.getItem(PLAN);
    const saved = raw ? (JSON.parse(raw) as { key: string; plan: ContentPlanResponse }) : null;
    return saved && saved.key === key ? saved.plan : null;
  } catch {
    return null;
  }
}

export function savePlan(key: string, plan: ContentPlanResponse) {
  try {
    localStorage.setItem(PLAN, JSON.stringify({ key, plan }));
  } catch {
    // storage full or disabled: the plan still shows until reload
  }
}

// Bank lines the owner added, kept for one website like the picture. They never leave the browser.
export interface SavedMoney { fileName: string; rows: Txn[]; skipped: number; percent: number }

export function loadMoney(website: string): SavedMoney | null {
  try {
    const raw = localStorage.getItem(MONEY);
    const saved = raw ? (JSON.parse(raw) as { website: string; money: SavedMoney }) : null;
    return saved && saved.website === website ? saved.money : null;
  } catch {
    return null;
  }
}

export function saveMoney(website: string, money: SavedMoney): boolean {
  try {
    localStorage.setItem(MONEY, JSON.stringify({ website, money }));
    return true;
  } catch {
    return false; // storage full or disabled
  }
}

export function clearMoney() {
  localStorage.removeItem(MONEY);
}

export function downloadRun(run: AnalyzeResponse) {
  const blob = new Blob([JSON.stringify(run, null, 2) + "\n"], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "sample_run.json";
  a.click();
  URL.revokeObjectURL(a.href);
}
