import type { AnalyzeResponse } from "../types";
import { OWNER_CHIP, chipFor } from "../chips";
import { quoteLink } from "../quoteLink";

export default function SharedLines({ run }: { run: AnalyzeResponse }) {
  const { shared } = run;
  const ownerUrl = run.request.website;
  if (!shared.length) return <section className="card"><p>No shared lines found. You already sound like yourself.</p></section>;
  return (
    <section className="card">
      <div className="card-head">
        <h3>Lines you share</h3>
        <span className="pill">Quotes verified in the page text</span>
      </div>
      {shared.map((s) => (
        <div className="pair" key={s.owner_line}>
          <blockquote className="owner">
            “{s.owner_line}”
            <a href={quoteLink(ownerUrl, s.owner_line)} target="_blank" rel="noreferrer"><span className="swatch" style={{ background: OWNER_CHIP }} aria-hidden="true" /> You</a>
          </blockquote>
          <div className="matches">
            {s.matches.map((m) => (
              <blockquote key={m.url + m.line}>
                “{m.line}”
                <a href={quoteLink(m.url, m.line)} target="_blank" rel="noreferrer"><span className="swatch" style={{ background: chipFor(run, m.url, m.competitor) }} aria-hidden="true" /> {m.competitor} ↗</a>
              </blockquote>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
