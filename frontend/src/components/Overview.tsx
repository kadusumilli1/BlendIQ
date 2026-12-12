import type { AnalyzeResponse } from "../types";
import type { Page } from "../nav";
import WeekCalendar from "./WeekCalendar";

interface Props {
  result: AnalyzeResponse;
  done: Set<number>;
  onToggle: (i: number) => void;
  onNavigate: (p: Page) => void;
}

const clip = (s: string, n = 60) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

export default function Overview({ result, done, onToggle, onNavigate }: Props) {
  const { score, shared, rewrites, competitors, read_status } = result;
  const tasks = shared.slice(0, 3).map((s) => ({
    title: `Rewrite “${clip(s.owner_line)}”`,
    sub: `Shared with ${s.matches[0]?.competitor ?? "a competitor"}${s.matches.length > 1 ? ` +${s.matches.length - 1}` : ""}`,
  }));
  const month = new Date().toLocaleDateString("en-US", { month: "long" });

  return (
    <>
      <section className="brief">
        <span className="pill claude">✧ Your daily AI brief</span>
        <h2>{score >= 25 ? "Your next growth opportunity." : "You already sound like yourself."}</h2>
        <p>
          <strong>{score}%</strong> of your website says the same thing as nearby competitors.
          {rewrites.length > 0 && ` Claude wrote ${rewrites.length} rewrites from your own facts, in your voice.`}
        </p>
        <button type="button" className="btn primary" onClick={() => onNavigate("strategy")}>View rewrites →</button>
      </section>

      <section className="stats">
        <button type="button" className="stat" onClick={() => onNavigate("competitors")}>
          <span className="stat-label">Competitors</span>
          <span className="stat-num">{competitors.length}</span>
          <span className="stat-sub tavily-text">Read by Tavily: {read_status.competitors_read} of {read_status.competitors_total}</span>
        </button>
        <button type="button" className="stat" onClick={() => onNavigate("intel")}>
          <span className="stat-label">Sameness score</span>
          <span className="stat-num">{score}<small>/100</small></span>
          <span className="stat-sub">Lower is better</span>
        </button>
        <button type="button" className="stat" onClick={() => onNavigate("strategy")}>
          <span className="stat-label">Rewrites ready</span>
          <span className="stat-num">{rewrites.length}</span>
          <span className="stat-sub claude-text">Written by Claude, each cited</span>
        </button>
        <div className="stat">
          <span className="stat-label">Weekly tasks</span>
          <span className="stat-num">{done.size}/{tasks.length}</span>
          <span className="stat-sub">Your progress</span>
        </div>
      </section>

      <div className="grid2">
        <section className="card">
          <h3>Your priorities today</h3>
          {tasks.length === 0 && <p className="muted">No shared lines to fix. Nice work.</p>}
          <ul className="tasks">
            {tasks.map((t, i) => (
              <li key={t.title}>
                <label className={done.has(i) ? "done" : ""}>
                  <input type="checkbox" checked={done.has(i)} onChange={() => onToggle(i)} />
                  <span>
                    <span className="task-title">{t.title}</span>
                    <span className="task-sub">{t.sub} · Claude rewrite ready</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <button type="button" className="link" onClick={() => onNavigate("strategy")}>View marketing plan →</button>
        </section>

        <section className="card">
          <h3>Market radar</h3>
          <div className="radar">
            <div className="radar-icon tavily-bg" aria-hidden>↗</div>
            <div>
              <h4>Lines you share</h4>
              <p className="muted">{shared.length} of your {result.owner_sentence_count} sentences match a competitor, quote for quote.</p>
              <button type="button" className="link" onClick={() => onNavigate("intel")}>Explore →</button>
            </div>
          </div>
          <div className="radar">
            <div className="radar-icon tavily-bg" aria-hidden>◎</div>
            <div>
              <h4>Competitor watch</h4>
              <p className="muted">{read_status.summary}.</p>
              <button type="button" className="link" onClick={() => onNavigate("competitors")}>Explore →</button>
            </div>
          </div>
        </section>

        <section className="card">
          <h3>Social media command center</h3>
          <p className="muted">{month} content calendar · example plan</p>
          <WeekCalendar rewrites={rewrites} />
          <div className="row">
            <button type="button" className="btn ghost" onClick={() => onNavigate("calendar")}>Calendar</button>
            <button type="button" className="btn primary" onClick={() => onNavigate("strategy")}>Create post</button>
          </div>
        </section>

        <section className="card">
          <h3>Local opportunities</h3>
          <div className="radar">
            <div className="radar-icon claude-bg" aria-hidden>◇</div>
            <div>
              <h4>Community partnerships</h4>
              <p className="muted">Discover nearby events and collaborations.</p>
              <button type="button" className="link" onClick={() => onNavigate("events")}>Explore →</button>
            </div>
          </div>
          <div className="radar">
            <div className="radar-icon claude-bg" aria-hidden>✓</div>
            <div>
              <h4>Compliance center</h4>
              <p className="muted">Permits and licenses, each linked to its City of Austin or Texas source.</p>
              <button type="button" className="link" onClick={() => onNavigate("compliance")}>Explore →</button>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
