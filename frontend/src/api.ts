import type { AnalyzeRequest, AnalyzeResponse } from "./types";
import bundledSample from "../../data/sample_run.json";

export async function analyze(req: AnalyzeRequest): Promise<AnalyzeResponse> {
  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
}

// Demo fallback: try the backend, else use the copy bundled at build time.
export async function loadSavedRun(): Promise<AnalyzeResponse> {
  try {
    const res = await fetch("/api/sample-run");
    if (res.ok) return await res.json();
  } catch {
    // backend down: fall through to the bundled copy
  }
  return bundledSample as AnalyzeResponse;
}

export interface Health { ok: boolean; anthropic_key: boolean; tavily_key: boolean }

export async function health(): Promise<Health> {
  const res = await fetch("/health");
  if (!res.ok) throw new Error(`Health check failed (${res.status})`);
  return res.json();
}
