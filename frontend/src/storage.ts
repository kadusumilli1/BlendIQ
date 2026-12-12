import type { AnalyzeResponse, FindCustomersResponse } from "./types";

// The onboarded business lives in this browser only.
const RUN = "blendiq:run";
const NAME = "blendiq:name";
const LEADS = "blendiq:leads";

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

export function clearWorkspace() {
  localStorage.removeItem(RUN);
  localStorage.removeItem(NAME);
  localStorage.removeItem(LEADS);
}

// Leads belong to one business: only return them if they were found for this website.
export function loadLeads(website: string): FindCustomersResponse | null {
  try {
    const raw = localStorage.getItem(LEADS);
    const leads = raw ? (JSON.parse(raw) as FindCustomersResponse) : null;
    return leads && leads.request.website === website ? leads : null;
  } catch {
    return null;
  }
}

export function saveLeads(leads: FindCustomersResponse) {
  try {
    localStorage.setItem(LEADS, JSON.stringify(leads));
  } catch {
    // storage full or disabled: leads still show until reload
  }
}

export function downloadRun(run: AnalyzeResponse) {
  const blob = new Blob([JSON.stringify(run, null, 2) + "\n"], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "sample_run.json";
  a.click();
  URL.revokeObjectURL(a.href);
}
