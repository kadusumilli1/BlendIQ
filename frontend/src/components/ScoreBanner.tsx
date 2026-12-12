import type { AnalyzeResponse } from "../types";
import { chipFor } from "../chips";

export default function ScoreBanner({ result }: { result: AnalyzeResponse }) {
  const { score, shared, owner_sentence_count, read_status, source } = result;
  const level = score >= 50 ? "high" : score >= 25 ? "mid" : "low";
  return (
    <section className={`card banner ${level}`}>
      <div className="score">
        <span className="score-num">{score}</span>
        <span className="score-label">/100 sounds like everyone else</span>
      </div>
      <ul className="sentence-chips" aria-label={`${shared.length} of ${owner_sentence_count} sentences match a competitor`}>
        {Array.from({ length: Math.min(owner_sentence_count, 60) }, (_, i) => {
          const s = shared[i];
          return (
            <li key={i} title={s ? `“${s.owner_line}” · ${s.matches[0]?.competitor ?? ""}` : "Only on your site"}
              className={s ? "matched" : undefined}
              style={s ? { background: chipFor(result, s.matches[0]?.url ?? "", s.matches[0]?.competitor ?? "") } : undefined} />
          );
        })}
      </ul>
      <p>Each chip is one sentence on your site. {shared.length} of {owner_sentence_count} are painted in the colour of the competitor they match.</p>
      <p className="muted">
        {read_status.summary}
        {source !== "live" && ` · ${source} run`}
      </p>
    </section>
  );
}
