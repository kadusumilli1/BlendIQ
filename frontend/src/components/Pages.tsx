import type { AnalyzeResponse } from "../types";
import { nextWeek, schedule } from "./WeekCalendar";

import { chipFor, sharedCounts } from "../chips";
import BusinessLogo from "./BusinessLogo";

export function CompetitorsPage({ result }: { result: AnalyzeResponse }) {
  const counts = sharedCounts(result);
  return (
    <section className="card">
      <div className="card-head">
        <h3>Competitors nearby</h3>
        <span className="pill">From a web search near you</span>
      </div>
      <p className="muted">{result.read_status.summary}.</p>
      <ul className="comp-list">
        {result.competitors.map((c) => (
          <li key={c.url}>
            <span className="comp-logo" style={{ "--chip": chipFor(result, c.url) } as React.CSSProperties}>
              <BusinessLogo website={c.url} name={c.name} />
            </span>
            <div>
              <a href={c.url} target="_blank" rel="noreferrer" className="comp-name">{c.name}</a>
              <span className="muted comp-url">{c.url.replace(/^https?:\/\//, "")}</span>
            </div>
            <span className="count">{counts.get(c.url) ?? 0} shared</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CalendarPage({ result }: { result: AnalyzeResponse }) {
  const week = nextWeek();
  const plan = schedule(result.rewrites);
  return (
    <section className="card">
      <div className="card-head">
        <h3>Next week</h3>
        <span className="pill">Example plan from your rewrites</span>
      </div>
      <ul className="agenda">
        {week.map((d, i) => (
          <li key={d.toISOString()} className={plan[i] ? "" : "empty"}>
            <span className="agenda-date">{d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</span>
            <span>{plan[i]?.after ?? "Nothing planned"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ComingSoon({ title }: { title: string }) {
  return (
    <section className="card empty-state">
      <h3>{title}</h3>
      <p className="muted">Not built yet. Market Intelligence and Marketing Strategy work today.</p>
    </section>
  );
}
