import type { AnalyzeResponse, Rewrite } from "../types";

// One-page sample homepage built only from the response: approved rewrites,
// kept lines, the facts behind each rewrite, and must-mention words.
interface Props {
  result: AnalyzeResponse;
  approved: Record<string, boolean>;
  rewriteFor: (line: string) => Rewrite | undefined;
}

const BOLD_WORDS = ["bold", "nerdy", "precise", "loud", "punchy", "edgy"];

export default function SampleSite({ result, approved, rewriteFor }: Props) {
  const { request, shared, competitors } = result;
  const host = request.website.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const bold = request.voice.tone_words.some((w) => BOLD_WORDS.includes(w.toLowerCase()));

  const lines = shared.map((s) => {
    const rw = approved[s.owner_line] ? rewriteFor(s.owner_line) : undefined;
    return { key: s.owner_line, rw, text: rw ? rw.after : s.owner_line };
  });
  const firstNew = lines.findIndex((l) => l.rw);
  const hero = firstNew >= 0 ? lines[firstNew] : null;
  const body = lines.filter((_, i) => i !== firstNew);
  const facts = lines.filter((l) => l.rw).map((l) => l.rw!);
  const total = competitors.length;

  return (
    <div className="sample-layout">
      <aside className="everyone" aria-label="What everyone near you says">
        <h3>What everyone near you says</h3>
        <ul>
          {shared.map((s) => {
            const names = [...new Set(s.matches.map((m) => m.competitor))];
            return (
              <li key={s.owner_line}>
                <s>{s.owner_line}</s>
                <span>{names.length} of {total} competitors say this: {names.join(", ")}</span>
              </li>
            );
          })}
        </ul>
      </aside>

      <article className={`site ${bold ? "site-bold" : "site-warm"}`}>
        <nav className="site-nav">
          <span className="site-logo">{host}</span>
          <span className="site-kind">{request.business_type} · {request.neighborhood}</span>
        </nav>

        <header className="site-hero">
          <p className="site-eyebrow">{request.business_type} · {request.neighborhood}, {request.city}</p>
          {hero ? (
            <h1 className="site-h1"><mark>{hero.text}</mark></h1>
          ) : (
            <h1 className="site-h1">{request.business_type}</h1>
          )}
          {request.voice.must_mention.length > 0 && (
            <ul className="chips" aria-label="Must mention">
              {request.voice.must_mention.map((m) => <li key={m}>{m}</li>)}
            </ul>
          )}
        </header>

        {facts.length > 0 && (
          <section className="site-only">
            <h2>Only here</h2>
            <p className="site-note">Facts from your own site behind the new lines (not checked against every competitor page)</p>
            <ul>
              {facts.map((r) => (
                <li key={r.before}>
                  {r.fact_used} <a href={r.source_url} target="_blank" rel="noreferrer">source</a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="site-body">
          {body.map((l) => (
            <p key={l.key} className={l.rw ? "site-new" : "site-kept"}>
              {l.rw ? <mark>{l.text}</mark> : l.text}
            </p>
          ))}
        </section>

        <footer className="site-foot">{host} · sample built by BlendIQ, not published</footer>
      </article>
    </div>
  );
}
