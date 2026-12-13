import { useState, type CSSProperties } from "react";
import type { AnalyzeResponse } from "../types";
import type { Page } from "../nav";
import WeekCalendar from "./WeekCalendar";
import { OWNER_CHIP, chipFor, sharedCounts } from "../chips";
import { stateOf } from "../states";
import { sampleContent } from "../api";
import { loadPlan, planKey } from "../storage";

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
    chip: chipFor(result, s.matches[0]?.url ?? ""),
    sub: `Shared with ${s.matches[0]?.competitor ?? "a competitor"}${s.matches.length > 1 ? ` +${s.matches.length - 1}` : ""}`,
  }));

  const plan = result.source === "sample" ? sampleContent : loadPlan(planKey(result));
  const counts = sharedCounts(result);
  const top = [...shared].sort((a, b) => b.matches.length - a.matches.length)[0];
  const post = plan?.posts[0];
  const [copied, setCopied] = useState("");

  async function copyPost(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("Copied");
    } catch {
      setCopied("Could not copy"); // permission denied, or the page is not on https
    }
    setTimeout(() => setCopied(""), 1500);
  }

  const host = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");

  return (
    <>
      <h1 className="page-title">Three things to do next</h1>
      <section className="card today" aria-label="Three things to do next">
        <ul>
          <li>
            <span className="today-chip" style={{ "--c": top ? chipFor(result, top.matches[0]?.url ?? "") : OWNER_CHIP } as CSSProperties} aria-hidden="true" />
            <div>
              <h2>{top ? "Replace your most copied line" : "Your lines are your own"}</h2>
              <p>{top ? `“${clip(top.owner_line, 70)}” Also said by ${top.matches[0]?.competitor.replace(/\.$/, "")}.` : "No competitor says what your site says. Check again after you change it."}</p>
            </div>
            <button type="button" className="btn primary" onClick={() => onNavigate(!top ? "settings" : rewrites.length ? "strategy" : "intel")}>
              {!top ? "Check again" : rewrites.length ? "See the rewrite" : "See the line"}
            </button>
          </li>
          <li>
            <span className="today-chip" style={{ "--c": OWNER_CHIP } as CSSProperties} aria-hidden="true" />
            <div>
              <h2>{post ? `Post next week's first story: ${post.angle}` : "Write next week's posts"}</h2>
              <p>{post ? "Built from a fact on your site." : "One a day, each built on a fact from your site."}</p>
            </div>
            {post
              ? <button type="button" className="btn ghost" onClick={() => copyPost(post.text)}>{copied || "Copy post"}</button>
              : <button type="button" className="btn ghost" onClick={() => onNavigate("calendar")}>Write posts</button>}
          </li>
          <li>
            <span className="today-chip" style={{ "--c": "var(--border)" } as CSSProperties} aria-hidden="true" />
            <div>
              <h2>Check your permits</h2>
              <p>For a {request.business_type} in {request.city}, {stateOf(request)}. Official pages only.</p>
            </div>
            <button type="button" className="btn ghost" onClick={() => onNavigate("compliance")}>Open list</button>
          </li>
        </ul>
      </section>

      <header className="ov-head">
        <div className="ov-head-main">
        <h2>
          {score >= 25
            ? `${score}% of your website says what the shops near you say.`
            : `Only ${score}% of your website matches nearby competitors.`}
        </h2>
        <p>
          We compared your site with {competitors.length} shops nearby. {shared.length} of your {owner_sentence_count} sentences say the same thing as one of theirs.
          {rewrites.length > 0 && ` ${rewrites.length} rewrites are ready, each built from a fact on your own site.`}
        </p>
        {rewrites.length > 0 && (
          <button type="button" className="btn ghost" onClick={() => onNavigate("strategy")}>See all rewrites</button>
        )}
        </div>
        <section className="chips" aria-label="Shared lines by shop">
          <h2 className="chips-title"><span>Shared lines by shop</span><span>Shared</span></h2>
          <ul>
            <li className="chip-row" style={{ "--c": OWNER_CHIP } as React.CSSProperties}>
              <span className="chip-label">
                <span className="chip-name">{host(request.website) || "Your shop"}<small>Your site · {owner_sentence_count} lines read</small></span>
                <span className="chip-code">{shared.length}</span>
              </span>
            </li>
            {competitors.map((c) => (
              <li className="chip-row" key={c.url} style={{ "--c": chipFor(result, c.url) } as React.CSSProperties}>
                <span className="chip-label">
                  <span className="chip-name">{c.name}<small>{host(c.url)}</small></span>
                  <span className="chip-code">{counts.get(c.url) ?? 0}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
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
                    <span className="swatch" style={{ background: t.chip }} aria-hidden="true" />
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
              <span className="pill">{plan ? `${plan.posts.length} posts written` : "No posts yet"}</span>
            </div>
            <WeekCalendar posts={plan?.posts ?? []} />
            <button type="button" className="btn ghost sm" onClick={() => onNavigate("calendar")}>
              {plan ? "Open calendar" : "Write next week's posts"}
            </button>
          </section>
        </div>

        <aside className="ov-side card">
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
                  <span className="fact-sub">{read_status.competitors_read} of {read_status.competitors_total} sites read</span>
                </button>
              </li>
              <li>
                <button type="button" className="fact" onClick={() => onNavigate("strategy")}>
                  <span className="fact-label">Rewrites</span>
                  <span className="fact-num">{rewrites.length}</span>
                  <span className="fact-sub">Each cites your site</span>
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
                  <span>Permits for a {request.business_type} in {request.city}, {stateOf(request)}, each linked to its official page</span>
                </button>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
