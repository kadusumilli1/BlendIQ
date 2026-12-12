import { useEffect, useState } from "react";
import { analyze, loadSavedRun } from "./api";
import type { AnalyzeRequest, AnalyzeResponse } from "./types";
import { LABEL, type Page } from "./nav";
import Sidebar from "./components/Sidebar";
import Overview from "./components/Overview";
import InputForm from "./components/InputForm";
import ScoreBanner from "./components/ScoreBanner";
import SharedLines from "./components/SharedLines";
import Rewrites from "./components/Rewrites";
import MarkedUp from "./components/MarkedUp";
import { CalendarPage, ComingSoon, CompetitorsPage } from "./components/Pages";

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function host(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

export default function App() {
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState<Page>("overview");
  const [done, setDone] = useState<Set<number>>(new Set());

  async function run(task: () => Promise<AnalyzeResponse>, then?: Page) {
    setLoading(true);
    setError("");
    try {
      setResult(await task());
      setDone(new Set());
      if (then) setPage(then);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  // Open on the saved run so the dashboard is never empty (works with no backend).
  useEffect(() => { run(loadSavedRun); }, []);

  function navigate(p: Page) {
    setPage(p);
    window.scrollTo({ top: 0 });
  }

  function toggle(i: number) {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i); else next.add(i);
      return next;
    });
  }

  const req = result?.request;
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  function body() {
    if (page === "settings") {
      return (
        <InputForm
          loading={loading}
          onSubmit={(r: AnalyzeRequest) => run(() => analyze(r), "overview")}
          onLoadSaved={() => run(loadSavedRun, "overview")}
        />
      );
    }
    if (!result) {
      return <section className="card empty-state"><p className="muted">{loading ? "Loading your workspace…" : "No analysis yet."}</p></section>;
    }
    switch (page) {
      case "overview": return <Overview result={result} done={done} onToggle={toggle} onNavigate={navigate} />;
      case "intel": return <><ScoreBanner result={result} /><SharedLines shared={result.shared} ownerUrl={result.request.website} /></>;
      case "competitors": return <CompetitorsPage result={result} />;
      case "strategy": return <><MarkedUp key={result.request.website + result.score} result={result} /><Rewrites rewrites={result.rewrites} /></>;
      case "calendar": return <CalendarPage result={result} />;
      default: return <ComingSoon title={LABEL[page]} />;
    }
  }

  return (
    <div className="shell">
      <Sidebar page={page} onNavigate={navigate} />
      <main className="main">
        <header className="topbar">
          <div>
            <p className="biz">{req ? host(req.website) : "Your business"}</p>
            <p className="biz-sub">
              {req ? `${req.neighborhood}, ${req.city} · ${req.business_type}` : "Add your website to begin"}
              {result && result.source !== "live" && <span className="pill quiet">{result.source} data</span>}
            </p>
          </div>
          <button type="button" className="btn primary lg" onClick={() => navigate("settings")}>✧ Analyze my site</button>
        </header>

        {page === "overview" ? (
          <div className="hello">
            <p className="eyebrow">{today}</p>
            <h1>{greeting()}.</h1>
            <p className="muted lead">Here's what Claude and Tavily found for you today.</p>
          </div>
        ) : (
          <div className="hello">
            <p className="eyebrow">{today}</p>
            <h1>{LABEL[page]}</h1>
          </div>
        )}

        {error && <p className="error" role="alert">{error}</p>}
        {body()}
      </main>
    </div>
  );
}
