import { useState } from "react";
import type { AnalyzeResponse } from "../types";
import SampleSite from "./SampleSite";

// Redrawn copy of the owner's site text: shared lines circled in red, then a
// sample page with approved lines swapped for their rewrites. No new score is
// claimed: the backend only scored the original page.
export default function MarkedUp({ result }: { result: AnalyzeResponse }) {
  const { shared, rewrites, score, request, owner_sentence_count } = result;
  const [approved, setApproved] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(shared.map((s) => [s.owner_line, true])),
  );
  const [built, setBuilt] = useState(false);

  if (!shared.length) return null;

  const rewriteFor = (line: string) => rewrites.find((r) => r.before === line);
  const host = request.website.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const replaced = shared.filter((s) => approved[s.owner_line] && rewriteFor(s.owner_line)).length;
  const unshown = Math.max(0, owner_sentence_count - shared.length);

  return (
    <section className="card proof-wrap" aria-labelledby="proof-h">
      <div className="proof-head">
        <div>
          <h2 id="proof-h">{built ? "Your sample page" : "Marked up"}</h2>
          <p className="muted">
            {built
              ? "Approved lines swapped for rewrites. New lines are highlighted."
              : "Your site text, redrawn. Red circles mark lines competitors also use."}
          </p>
        </div>
        <div className="row">
          {built ? (
            <button type="button" className="btn ghost" onClick={() => setBuilt(false)}>Back to markup</button>
          ) : (
            <button type="button" className="btn primary" onClick={() => setBuilt(true)} disabled={!replaced}>Build sample</button>
          )}
        </div>
      </div>

      {built && (
        <p className="sample-summary" role="status">
          Was {score}% like your neighbors · {replaced} of {shared.length} shared lines replaced · each new line cites a fact from your site
        </p>
      )}

      {built ? (
        <SampleSite result={result} approved={approved} rewriteFor={rewriteFor} />
      ) : (
      <article className="paper">
        <header className="paper-mast">
          <span className="paper-url">{host}</span>
          <h3>{request.business_type} · {request.neighborhood}</h3>
        </header>
        {shared.map((s) => {
          const rw = rewriteFor(s.owner_line);
          const on = approved[s.owner_line];
          const n = new Set(s.matches.map((m) => m.competitor)).size;
          if (built && on && rw) {
            return (
              <div className="line-block" key={s.owner_line}>
                <p className="new-line"><mark>{rw.after}</mark></p>
                <p className="cite">Fact: {rw.fact_used} · <a href={rw.source_url} target="_blank" rel="noreferrer">source</a></p>
              </div>
            );
          }
          return (
            <div className="line-block" key={s.owner_line}>
              <p className={built ? "kept-line" : ""}>
                {built ? s.owner_line : <span className="circled">{s.owner_line}</span>}
              </p>
              {!built && <span className="ink-label">{n} competitor{n === 1 ? "" : "s"} say{n === 1 ? "s" : ""} this</span>}
              {!built && (
                <label className="approve">
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={!rw}
                    onChange={(e) => setApproved({ ...approved, [s.owner_line]: e.target.checked })}
                  />
                  {rw ? "Approve fix" : "No rewrite available"}
                </label>
              )}
            </div>
          );
        })}
        {unshown > 0 && (
          <p className="paper-foot">+ {unshown} more sentence{unshown === 1 ? "" : "s"} on your site that no competitor uses (unchanged)</p>
        )}
      </article>
      )}
    </section>
  );
}
