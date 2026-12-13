import { useState } from "react";
import { planContent, sampleContent } from "../api";
import type { AnalyzeResponse, ContentPlanResponse, Post } from "../types";
import { StepProgress, type Step } from "./AnalyzeProgress";
import { nextWeek } from "./WeekCalendar";
import { loadPlan, planKey, savePlan } from "../storage";
import { quoteLink } from "../quoteLink";

const STEPS: readonly Step[] = [
  { label: "Reading your website", at: 0 },
  { label: "Writing a post for each day", at: 3000 },
  { label: "Checking every fact against your site", at: 14000 },
];

const dateLabel = (d: Date) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

function PostItem({ post, copied, onCopy }: { post: Post; copied: boolean; onCopy: () => void }) {
  return (
    <div className="post">
      <p className="post-angle">{post.angle}</p>
      <p className="post-text">{post.text}</p>
      <div className="post-foot">
        <a href={quoteLink(post.source_url, post.fact)} target="_blank" rel="noreferrer" className="muted small" title={post.fact}>
          From your site: “{post.fact}” ↗
        </a>
        <button type="button" className="btn ghost sm" onClick={onCopy}>{copied ? "Copied" : "Copy"}</button>
      </div>
    </div>
  );
}

export default function ContentCalendar({ run }: { run: AnalyzeResponse }) {
  const isSample = run.source === "sample";
  const key = planKey(run);
  // The sample shop only ever shows the bundled sample plan; never write posts for a fictional business.
  const [plan, setPlan] = useState<ContentPlanResponse | null>(() => (isSample ? sampleContent : loadPlan(key)));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<number | null>(null);

  async function write() {
    if (isSample) return;
    setLoading(true);
    setError("");
    try {
      const p = await planContent(run.request, run.shared.slice(0, 40).map((s) => s.owner_line));
      if (p.posts.length === 0) {
        setError("No post passed the fact check against your site this time. Try again.");
      } else {
        setPlan(p);
        savePlan(key, p);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  async function copy(text: string, day: number) {
    await navigator.clipboard.writeText(text);
    setCopied(day);
    setTimeout(() => setCopied(null), 1500);
  }

  if (loading) {
    return <section className="card"><StepProgress title="Writing next week's posts" steps={STEPS} /></section>;
  }

  if (!plan) {
    return (
      <section className="card start">
        <h3>Next week's posts</h3>
        <p className="muted">
          One social post for each day, each with a different angle. Every post is built on a sentence from your own
          website, avoids the lines your competitors also use, and links to where that sentence is.
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        {!isSample && <button type="button" className="btn primary" onClick={write}>Write next week's posts</button>}
      </section>
    );
  }

  const byDay = new Map(plan.posts.map((p) => [p.day, p]));
  return (
    <section className="card">
      <div className="card-head">
        <h3>Next week</h3>
        <span className="pill">{isSample ? "Sample plan" : "Built from facts on your site"}</span>
      </div>
      <div className="gap-summary">
        <p className="muted">{plan.summary}.</p>
        {!isSample && <button type="button" className="btn ghost sm" onClick={write}>Write new posts</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="agenda">
        {nextWeek().map((d, i) => {
          const post = byDay.get(i);
          return (
            <li key={d.toISOString()} className={post ? "" : "empty"}>
              <span className="agenda-date">{dateLabel(d)}</span>
              {post
                ? <PostItem post={post} copied={copied === i} onCopy={() => copy(post.text, i)} />
                : <span>Open. No post passed the fact check for this day.</span>}
            </li>
          );
        })}
      </ul>
      <p className="muted small gap-foot">BlendIQ never posts for you. Copy a post when you're ready to share it.</p>
    </section>
  );
}
