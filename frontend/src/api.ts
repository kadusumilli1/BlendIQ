import type {
  AnalyzeRequest, AnalyzeResponse, Competitor, ContentPlanResponse, EventsResponse, FindCustomersResponse, PermitsResponse,
} from "./types";
import bundledSample from "../../data/sample_run.json";
import bundledLeads from "../../data/sample_leads.json";
import bundledPermits from "../../data/sample_permits.json";
import bundledEvents from "../../data/sample_events.json";
import bundledContent from "../../data/sample_content.json";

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

export async function findCustomers(request: AnalyzeRequest, competitors: Competitor[], businessName = ""): Promise<FindCustomersResponse> {
  const res = await fetch("/api/find-customers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ request, competitors, business_name: businessName }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
}

// Same fallback as loadSavedRun: backend first, else the copy bundled at build time.
export async function loadSampleLeads(): Promise<FindCustomersResponse> {
  try {
    const res = await fetch("/api/sample-leads");
    if (res.ok) return await res.json();
  } catch {
    // backend down: fall through to the bundled copy
  }
  return bundledLeads as FindCustomersResponse;
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
}

async function sampleOr<T>(path: string, bundled: unknown): Promise<T> {
  try {
    const res = await fetch(path);
    if (res.ok) return await res.json();
  } catch {
    // backend down: fall through to the bundled copy
  }
  return bundled as T;
}

export const findPermits = (req: AnalyzeRequest) => postJson<PermitsResponse>("/api/permits", req);
export const askPermits = (request: AnalyzeRequest, question: string) =>
  postJson<PermitsResponse>("/api/permits/ask", { request, question });
export const loadSamplePermits = () => sampleOr<PermitsResponse>("/api/sample-permits", bundledPermits);
export const findEvents = (req: AnalyzeRequest) => postJson<EventsResponse>("/api/events", req);
export const loadSampleEvents = () => sampleOr<EventsResponse>("/api/sample-events", bundledEvents);
export const planContent = (request: AnalyzeRequest, avoid: string[]) =>
  postJson<ContentPlanResponse>("/api/content-plan", { request, avoid });
export const sampleContent = bundledContent as ContentPlanResponse;
