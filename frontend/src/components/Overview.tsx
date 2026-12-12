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
  const { score, shared, rewrites, competitors, read_status, owner_sentence_count, request } = result;
  const tasks = shared.slice(0, 3).map((s) => ({
    title: `Rewrite “${clip(s.owner_line)}”`,
    sub: `Shared with ${s.matches[0]?.competitor ?? "a competitor"}${s.matches.length > 1 ? ` +${s.matches.length - 1}` : ""}`,
  }));

  return (
    <>
      <header className="ov-head">
        <h1>
          {score >= 25
            ? `${score}% of your website says what the shops near you say.`
            : `Only ${score}% of your website matches nearby competitors.`}
        </h1>
        <p>
          {shared.length} of your {owner_sentence_count} sentences match a competitor word for word.
          {rewrites.length > 0 && ` Claude wrote ${rewrites.length} replacements from facts on your own site.`}
        </p>
        {rewrites.length > 0 && (
          <button type="button" className="btn primary" onClick={() => onNavigate("strategy")}>See the rewrites</button>
        )}
      </header>

      <div className="ov-grid">
        <div>
          <section className="card">
            <h3>Fix these lines first</h3>
            {tasks.length === 0 && <p className="muted">None of your lines match a competitor.</p>}
            <ul className="tasks">
              {tasks.map((t, i) => (
                <li key={t.title}>
                  <label className={done.has(i) ? "done" : ""}>
                    <input type="checkbox" checked={done.has(i)} onChange={() => onToggle(i)} />
                    <span>
                      <span className="task-title">{t.title}</span>
                      <span className="task-sub">{t.sub} · rewrite ready</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <button type="button" className="link" onClick={() => onNavigate("intel")}>Compare every shared line</button>
          </section>

          <section className="card">
            <div className="card-head">
              <h3>Next week</h3>
              <span className="pill claude">Example plan from your rewrites</span>
            </div>
            <WeekCalendar rewrites={rewrites} />
            <button type="button" className="btn ghost sm" onClick={() => onNavigate("calendar")}>Open calendar</button>
          </section>
        </div>

        <aside className="ov-side">
          <section>
            <h3>This run</h3>
            <ul className="facts">
              <li>
                <button type="button" className="fact" onClick={() => onNavigate("intel")}>
                  <span className="fact-label">Sameness score</span>
                  <span className="fact-num">{score}<small>/100</small></span>
                  <span className="fact-sub">Lower is better</span>
                </button>
              </li>
              <li>
                <button type="button" className="fact" onClick={() => onNavigate("competitors")}>
                  <span className="fact-label">Competitors</span>
                  <span className="fact-num">{competitors.length}</span>
                  <span className="fact-sub tavily-text">Tavily read {read_status.competitors_read} of {read_status.competitors_total} sites</span>
                </button>
              </li>
              <li>
                <button type="button" className="fact" onClick={() => onNavigate("strategy")}>
                  <span className="fact-label">Rewrites</span>
                  <span className="fact-num">{rewrites.length}</span>
                  <span className="fact-sub claude-text">Written by Claude, each cites your site</span>
                </button>
              </li>
              <li>
                <div className="fact">
                  <span className="fact-label">Lines fixed</span>
                  <span className="fact-num">{done.size}<small>/{tasks.length}</small></span>
                </div>
              </li>
            </ul>
          </section>

          <section>
            <h3>More for your shop</h3>
            <ul className="more">
              <li>
                <button type="button" onClick={() => onNavigate("customers")}>
                  <strong>Find Customers</strong>
                  <span>Complaints in competitor reviews you can answer</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate("events")}>
                  <strong>Community Events</strong>
                  <span>Upcoming events near {request.neighborhood}</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate("compliance")}>
                  <strong>Compliance</strong>
                  <span>Permits for a {request.business_type} in {request.city}, each linked to its official page</span>
                </button>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
