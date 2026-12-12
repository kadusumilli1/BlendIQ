import { useState } from "react";
import { analyze, loadSavedRun } from "./api";
import type { AnalyzeResponse } from "./types";
import { LABEL, type Page } from "./nav";
import { emptyDraft, fromRequest, toRequest, type Draft } from "./draft";
import { clearWorkspace, leadsKey, loadWorkspace, saveWorkspace } from "./storage";
import Sidebar from "./components/Sidebar";
import Onboarding from "./components/Onboarding";
import AnalyzeProgress from "./components/AnalyzeProgress";
import Overview from "./components/Overview";
import InputForm from "./components/InputForm";
import ScoreBanner from "./components/ScoreBanner";
import SharedLines from "./components/SharedLines";
import Rewrites from "./components/Rewrites";
import FindCustomers from "./components/FindCustomers";
import Compliance from "./components/Compliance";
import CommunityEvents from "./components/CommunityEvents";
import { CalendarPage, ComingSoon, CompetitorsPage } from "./components/Pages";

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function host(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

const saved = loadWorkspace();

export default function App() {
  const [result, setResult] = useState<AnalyzeResponse | null>(saved.run);
  const [name, setName] = useState(saved.name);
  const [draft, setDraft] = useState<Draft>(saved.run ? fromRequest(saved.run.request, saved.name) : emptyDraft);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState<Page>("overview");
  const [done, setDone] = useState<Set<number>>(new Set());

  async function run(task: () => Promise<AnalyzeResponse>, displayName: string) {
    setLoading(true);
    setError("");
    try {
      const r = await task();
      setResult(r);
      setName(displayName);
      setDraft(fromRequest(r.request, displayName));
      saveWorkspace(r, displayName);
      setDone(new Set());
      setPage("overview");
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  const runLive = (d: Draft) => run(() => analyze(toRequest(d)), d.name.trim());
  const runSample = () => run(loadSavedRun, "");

  function reset() {
    clearWorkspace();
    setResult(null);
    setName("");
    setDraft(emptyDraft);
    setError("");
    setPage("overview");
  }

  if (!result) {
    return (
      <Onboarding
        draft={draft}
        onDraft={setDraft}
        loading={loading}
        error={error}
        onRun={() => runLive(draft)}
        onSample={runSample}
      />
    );
  }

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

  const r = result;
  const req = r.request;
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  function body() {
    if (loading) return <section className="card"><AnalyzeProgress website={toRequest(draft).website} /></section>;
    switch (page) {
      case "overview": return <Overview result={r} done={done} onToggle={toggle} onNavigate={navigate} />;
      case "intel": return <><ScoreBanner result={r} /><SharedLines shared={r.shared} ownerUrl={req.website} /></>;
      case "competitors": return <CompetitorsPage result={r} />;
      case "customers": return <FindCustomers key={leadsKey(r)} run={r} />;
      case "compliance": return <Compliance key={req.website + req.city} run={r} />;
      case "events": return <CommunityEvents key={req.website + req.neighborhood + req.city} run={r} />;
      case "strategy": return <Rewrites rewrites={r.rewrites} />;
      case "calendar": return <CalendarPage result={r} />;
      case "settings":
        return (
          <InputForm
            key={req.website + r.score}
            initial={draft}
            run={r}
            loading={loading}
            onSubmit={(d) => { setDraft(d); runLive(d); }}
            onLoadSaved={runSample}
            onReset={reset}
          />
        );
      default: return <ComingSoon title={LABEL[page]} />;
    }
  }

  return (
    <div className="shell">
      <Sidebar page={page} onNavigate={navigate} />
      <main className="main">
        <header className="topbar">
          <div>
            <p className="biz">{name || host(req.website)}</p>
            <p className="biz-sub">
              {`${req.neighborhood}, ${req.city} · ${req.business_type}`}
              {r.source === "sample" && <span className="pill quiet">sample data</span>}
            </p>
          </div>
          <button type="button" className="btn primary lg" onClick={() => navigate("settings")}>✧ Re-run analysis</button>
        </header>

        <div className="hello">
          <p className="eyebrow">{today}</p>
          {page === "overview" ? (
            <>
              <h1>{greeting()}{name ? `, ${name.split(" ")[0]}` : ""}.</h1>
              <p className="muted lead">Here's what Claude and Tavily found for you today.</p>
            </>
          ) : (
            <h1>{LABEL[page]}</h1>
          )}
        </div>

        {r.source === "sample" && page === "overview" && (
          <p className="notice">
            You're exploring sample data.{" "}
            <button type="button" className="link" onClick={reset}>Onboard your business →</button>
          </p>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {body()}
      </main>
    </div>
  );
}
