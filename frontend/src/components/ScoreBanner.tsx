import type { AnalyzeResponse } from "../types";
import { chipFor } from "../chips";

export default function ScoreBanner({ result }: { result: AnalyzeResponse }) {
  const { score, shared, owner_sentence_count, read_status, source } = result;
  // Your sentences, grouped by the competitor each one matches first.
  const tally = new Map<string, { name: string; count: number; chip: string }>();
  shared.forEach((l) => {
    const m = l.matches[0];
    if (!m) return;
    const t = tally.get(m.url) ?? { name: m.competitor, count: 0, chip: chipFor(result, m.url, m.competitor) };
    t.count += 1;
    tally.set(m.url, t);
  });
  const byShop = [...tally.values()].sort((a, b) => b.count - a.count);
  const ownOnly = Math.max(owner_sentence_count - shared.length, 0);
  const level = score >= 50 ? "high" : score >= 25 ? "mid" : "low";
  return (
    <section className={`card banner ${level}`}>
      <div className="score">
        <span className="score-num">{score}</span>
        <span className="score-label">/100 sounds like everyone else</span>
      </div>
      <div className="mix" role="img" aria-label={`${shared.length} of ${owner_sentence_count} sentences match a competitor`}>
        {byShop.map((b) => (
          <span key={b.name} style={{ flexGrow: b.count, background: b.chip }} title={`${b.name}: ${b.count}`} />
        ))}
        {ownOnly > 0 && <span className="own" style={{ flexGrow: ownOnly }} title={`Only on your site: ${ownOnly}`} />}
      </div>
      <ul className="mix-legend">
        {byShop.map((b) => (
          <li key={b.name}><span className="swatch" style={{ background: b.chip }} aria-hidden="true" />{b.name}<b>{b.count}</b></li>
        ))}
        <li><span className="swatch own" aria-hidden="true" />Only on your site<b>{ownOnly}</b></li>
      </ul>
      <p>{shared.length} of your {owner_sentence_count} sentences say the same thing as a competitor. The bar shows which shop each one matches.</p>
      <p className="muted">
        {read_status.summary}
        {source !== "live" && ` · ${source} run`}
      </p>
    </section>
  );
}
