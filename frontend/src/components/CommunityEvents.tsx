import { useEffect, useState } from "react";
import { findEvents, loadSampleEvents } from "../api";
import type { AnalyzeResponse, CommunityEvent, EventsResponse } from "../types";
import "./CommunityEvents.css";
import { ExampleBlock, useExample } from "./Example";

const STEPS = [
  { who: "tavily", label: "Searching neighborhood events", at: 0 },
  { who: "tavily", label: "Reading event pages", at: 4000 },
  { who: "claude", label: "Picking fits for your shop", at: 9000 },
  { who: "claude", label: "Verifying every quote", at: 16000 },
] as const;

const CACHE_PREFIX = "blendiq:events:v1:";

function cacheKey(run: AnalyzeResponse): string {
  const r = run.request;
  return `${CACHE_PREFIX}${r.website}|${r.neighborhood}|${r.city}|${r.business_type}`;
}

function loadCached(key: string): EventsResponse | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as EventsResponse) : null;
  } catch {
    return null;
  }
}

function saveCached(key: string, data: EventsResponse) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    /* quota — ignore */
  }
}

function Progress() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - start), 500);
    return () => clearInterval(id);
  }, []);
  const current = STEPS.filter((s) => elapsed >= s.at).length - 1;
  return (
    <div className="progress" role="status" aria-live="polite">
      <h2>Finding community events…</h2>
      <p className="muted">This usually takes under a minute.</p>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s.label} className={i < current ? "done" : i === current ? "now" : ""}>
            <span className={`step-dot ${s.who}`}>{i < current ? "✓" : i + 1}</span>
            <span>{s.label}</span>
            <span className={`pill ${s.who}`}>{s.who === "tavily" ? "⌕ Tavily" : "✧ Claude"}</span>
          </li>
        ))}
      </ol>
      <p className="muted small">{Math.round(elapsed / 1000)}s</p>
    </div>
  );
}

function EventItem({
  event: e,
  copied,
  onCopy,
}: {
  event: CommunityEvent;
  copied: boolean;
  onCopy: () => void;
}) {
  const where = [e.date, e.place].filter(Boolean).join(" · ");
  return (
    <article className="event">
      <h4>{e.name}</h4>
      {where && <p className="event-meta muted">{where}</p>}
      {e.why && <p className="event-why">{e.why}</p>}
      {e.idea && (
        <div className="event-idea">
          <p className="after">{e.idea}</p>
          <div className="row">
            <button type="button" className="btn ghost sm" onClick={onCopy}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}
      <blockquote>
        “{e.quote}”
        <a href={e.source_url} target="_blank" rel="noreferrer">
          Source ↗
        </a>
      </blockquote>
    </article>
  );
}

export default function CommunityEvents({ run }: { run: AnalyzeResponse }) {
  const isSample = run.source === "sample";
  const key = cacheKey(run);
  const [data, setData] = useState<EventsResponse | null>(() => (isSample ? null : loadCached(key)));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<number | null>(null);

  // Sample workspaces only ever show sample events; never call the live search with fictional shops.
  useEffect(() => {
    if (!isSample) return;
    let live = true;
    loadSampleEvents().then((r) => {
      if (live) setData(r);
    });
    return () => {
      live = false;
    };
  }, [isSample]);

  const example = useExample(!isSample && !!data && data.events.length === 0, loadSampleEvents);

  async function search() {
    if (isSample) return;
    setLoading(true);
    setError("");
    try {
      const r = await findEvents(run.request);
      setData(r);
      saveCached(key, r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  async function copy(text: string, i: number) {
    await navigator.clipboard.writeText(text);
    setCopied(i);
    setTimeout(() => setCopied(null), 1500);
  }

  if (loading) {
    return (
      <section className="card">
        <Progress />
      </section>
    );
  }
  if (isSample && !data) {
    return (
      <section className="card">
        <p className="muted">Loading sample events…</p>
      </section>
    );
  }

  if (!data) {
    const { business_type, neighborhood, city } = run.request;
    return (
      <section className="card start">
        <h3>Show up where your neighbors already gather</h3>
        <p className="muted">
          BlendIQ finds upcoming community events near {neighborhood}, {city} that a {business_type}{" "}
          could join, sponsor, run a pop-up at, or partner with. Every quote is checked against the
          event page and linked.
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="btn primary" onClick={search}>
          Find community events
        </button>
      </section>
    );
  }

  return (
    <section className="card">
      <div className="card-head">
        <h3>Community events near you</h3>
        <span className="pill tavily">⌕ Events read by Tavily · every quote verified</span>
      </div>
      <div className="gap-summary">
        <p className="muted">{data.summary}.</p>
        {!isSample && (
          <button type="button" className="btn ghost sm" onClick={search}>
            Check again
          </button>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {data.events.length === 0 && (
        <p className="notice">
          No verified upcoming events on the pages we could read right now. Try again next week.
        </p>
      )}
      {data.events.map((e, i) => (
        <EventItem key={`${e.name}-${e.source_url}`} event={e} copied={copied === i} onCopy={() => copy(e.idea, i)} />
      ))}
      {example && (
        <ExampleBlock what="verified events">
          {example.events.map((e, i) => (
            <EventItem key={`ex-${e.name}`} event={e} copied={copied === 100 + i} onCopy={() => copy(e.idea, 100 + i)} />
          ))}
        </ExampleBlock>
      )}
      <p className="muted small gap-foot">
        BlendIQ never signs you up or contacts organizers. Use these ideas when you reach out.
      </p>
    </section>
  );
}
