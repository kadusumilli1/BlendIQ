import type { AnalyzeResponse } from "../types";

export default function ScoreBanner({ result }: { result: AnalyzeResponse }) {
  const { score, shared, owner_sentence_count, read_status, source } = result;
  const level = score >= 50 ? "high" : score >= 25 ? "mid" : "low";
  return (
    <section className={`card banner ${level}`}>
      <div className="score">
        <span className="score-num">{score}</span>
        <span className="score-label">/100 sounds like everyone else</span>
      </div>
      <div className="meter" aria-hidden><span style={{ width: `${score}%` }} /></div>
      <p>{shared.length} of {owner_sentence_count} of your sentences match a competitor.</p>
      <p className="muted">
        <span className="pill tavily">⌕ Tavily</span> {read_status.summary}
        {source !== "live" && ` · ${source} run`}
      </p>
    </section>
  );
}
