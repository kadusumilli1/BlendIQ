import { useEffect, useState } from "react";
import { chipFor } from "../chips";
import { StepProgress, type Step } from "./AnalyzeProgress";
import { findCustomers, loadSampleLeads } from "../api";
import { leadsKey, loadLeads, saveLeads } from "../storage";
import type { AnalyzeResponse, FindCustomersResponse, Gap } from "../types";
import { ExampleBlock, useExample } from "./Example";
import { quoteLink } from "../quoteLink";

const STEPS: readonly Step[] = [
  { label: "Finding review pages for you and your competitors", at: 0 },
  { label: "Reading the reviews", at: 5000 },
  { label: "Pulling out complaints, verifying every quote", at: 10000 },
  { label: "Writing how you can answer each one", at: 20000 },
];


function Badge({ ok, label }: { ok: boolean; label: string }) {
  return <span className={`badge ${ok ? "pass" : "fail"}`}>{ok ? "✓" : "✗"} {label}</span>;
}

function GapItem({ gap, chip, copied, onCopy }: { gap: Gap; chip: string; copied: boolean; onCopy: () => void }) {
  const where = [gap.competitor, gap.site, gap.date].filter(Boolean).join(" · ");
  return (
    <article className="gap">
      <h4>{gap.want}</h4>
      <blockquote>
        “{gap.quote}”
        <a href={quoteLink(gap.review_url, gap.quote)} target="_blank" rel="noreferrer"><span className="swatch" style={{ background: chip }} aria-hidden="true" /> {where} ↗</a>
      </blockquote>
      {gap.pitch ? (
        <div className="gap-pitch">
          <p className="after">{gap.pitch}</p>
          <p className="muted small">Fact used: {gap.fact_used}</p>
          <div className="row">
            {gap.badges && <Badge ok={gap.badges.no_never_say} label="Avoids your banned words" />}
            {gap.badges && <Badge ok={gap.badges.uses_must_mention} label="Mentions your detail" />}
            <button type="button" className="btn ghost sm" onClick={onCopy}>{copied ? "Copied" : "Copy"}</button>
          </div>
        </div>
      ) : (
        <p className="gap-todo">
          Your website doesn't say anything that answers this yet. If you can, add it to your site and check again.
        </p>
      )}
    </article>
  );
}

// A quoted review with its link; used for the owner's own complaints and praise and for competitor praise.
function ReviewQuote({ gap }: { gap: Gap }) {
  return (
    <article className="gap">
      <h4>{gap.want}</h4>
      <blockquote>
        “{gap.quote}”
        <a href={quoteLink(gap.review_url, gap.quote)} target="_blank" rel="noreferrer">
          {[gap.competitor, gap.site, gap.date].filter(Boolean).join(" · ")} ↗
        </a>
      </blockquote>
    </article>
  );
}

// What the owner's own customers say: the first section when the business has public reviews.
function OwnReviews({ own, name }: { own: Gap[]; name: string }) {
  const fix = own.filter((g) => g.kind === "complaint");
  const keep = own.filter((g) => g.kind === "praise");
  if (own.length === 0) {
    return (
      <p className="muted own-none">
        No review text for {name} could be read. Check the business name is spelled as Yelp or Tripadvisor list it. Google reviews are not read yet.
      </p>
    );
  }
  return (
    <div className="own">
      <h4 className="own-head">What your customers say about {name}</h4>
      {fix.length > 0 && <p className="own-label">Worth fixing</p>}
      {fix.map((g) => <ReviewQuote key={g.quote} gap={g} />)}
      {keep.length > 0 && <p className="own-label">Keep saying this</p>}
      {keep.map((g) => <ReviewQuote key={g.quote} gap={g} />)}
    </div>
  );
}

export default function FindCustomers({ run, businessName = "" }: { run: AnalyzeResponse; businessName?: string }) {
  const name = businessName.trim();
  const isSample = run.source === "sample";
  const key = leadsKey(run, businessName);
  const [leads, setLeads] = useState<FindCustomersResponse | null>(() => (isSample ? null : loadLeads(key)));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<number | null>(null);

  // Sample workspaces only ever show sample leads; never call the live search with fictional competitors.
  useEffect(() => {
    if (!isSample) return;
    let live = true;
    loadSampleLeads().then((l) => { if (live) setLeads(l); });
    return () => { live = false; };
  }, [isSample]);

  // A live run with nothing verified shows the labeled example below it, so a demo is never blank.
  const example = useExample(
    !isSample && !!leads && leads.gaps.length === 0 && (leads.praise ?? []).length === 0, loadSampleLeads);

  async function search() {
    if (isSample) return;
    setLoading(true);
    setError("");
    try {
      const r = await findCustomers(run.request, run.competitors, name);
      setLeads(r);
      saveLeads(key, r);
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

  if (loading) return <section className="card"><StepProgress title="Reading what customers say" steps={STEPS} /></section>;
  if (isSample && !leads) return <section className="card"><p className="muted">Loading sample leads…</p></section>;

  if (!leads) {
    const none = run.competitors.length === 0;
    const rivals = none ? "" : run.competitors.map((c) => c.name).join(", ");
    return (
      <section className="card start">
        <h3>{name ? "Reviews of you and your competitors" : "Complaints in your competitors' reviews"}</h3>
        <p className="muted">
          {name && <>BlendIQ reads public reviews of {name}: what to fix and what customers love. </>}
          {!none && <>It also reads reviews of {rivals} and matches each complaint to a fact on your own site. </>}
          Every quote links to its review.
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        {none && (
          <p className="notice">Your last analysis found no competitors to read. Re-run it with a broader neighborhood to compare.</p>
        )}
        {(name || !none) && (
          <button type="button" className="btn primary" onClick={search}>Read reviews</button>
        )}
      </section>
    );
  }

  const answered = leads.gaps.filter((g) => g.pitch).length;
  const praise = leads.praise ?? [];   // older saved results have no praise field
  const own = leads.own ?? [];
  // Older saved results never read own reviews, and the sample shop is fictional: show nothing for either.
  const showOwn = !!name && !isSample && leads.own !== undefined;
  return (
    <section className="card">
      <div className="card-head">
        <h3>What customers want</h3>
        <span className="pill">Quoted from public reviews</span>
      </div>
      <div className="gap-summary">
        <p className="muted">
          {leads.summary}. {answered} of {leads.gaps.length} you can answer today.
        </p>
        {!isSample && (
          <button type="button" className="btn ghost sm" onClick={search}>Check again</button>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {showOwn && <OwnReviews own={own} name={name} />}
      {showOwn && <h4 className="own-head">What your competitors' customers want</h4>}
      {leads.gaps.length === 0 && (
        <p className="notice">
          No verified complaints in their public reviews right now.
          {praise.length > 0 ? " Here is what their customers love, so you can match it." : " Check back next month."}
        </p>
      )}
      {leads.gaps.map((g, i) => (
        <GapItem key={g.quote} gap={g} chip={chipFor(run, g.competitor)} copied={copied === i} onCopy={() => copy(g.pitch, i)} />
      ))}
      {praise.length > 0 && (
        <>
          <h4 className="praise-head">What their customers love</h4>
          {praise.map((p) => <ReviewQuote key={p.quote} gap={p} />)}
        </>
      )}
      {example && (
        <ExampleBlock what="verified competitor gaps">
          {example.gaps.map((g, i) => (
            <GapItem key={`ex-${g.quote}`} gap={g} chip={chipFor(run, g.competitor)} copied={copied === 100 + i} onCopy={() => copy(g.pitch, 100 + i)} />
          ))}
        </ExampleBlock>
      )}
      <p className="muted small gap-foot">
        BlendIQ never posts or contacts anyone for you. Use these lines on your site, menu board or socials.
      </p>
    </section>
  );
}
