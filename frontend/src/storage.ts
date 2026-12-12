import type { AnalyzeResponse } from "./types";

// The onboarded business lives in this browser only.
const RUN = "blendiq:run";
const NAME = "blendiq:name";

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
}

export function downloadRun(run: AnalyzeResponse) {
  const blob = new Blob([JSON.stringify(run, null, 2) + "\n"], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "sample_run.json";
  a.click();
  URL.revokeObjectURL(a.href);
}
