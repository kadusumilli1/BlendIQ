import type { SharedLine } from "../types";

export default function SharedLines({ shared, ownerUrl }: { shared: SharedLine[]; ownerUrl: string }) {
  if (!shared.length) return <section className="card"><p>No shared lines found. You already sound like yourself.</p></section>;
  return (
    <section className="card">
      <div className="card-head">
        <h3>Lines you share</h3>
        <span className="pill tavily">Every quote verified in the page text</span>
      </div>
      {shared.map((s) => (
        <div className="pair" key={s.owner_line}>
          <blockquote className="owner">
            “{s.owner_line}”
            <a href={ownerUrl} target="_blank" rel="noreferrer">You</a>
          </blockquote>
          <div className="matches">
            {s.matches.map((m) => (
              <blockquote key={m.url + m.line}>
                “{m.line}”
                <a href={m.url} target="_blank" rel="noreferrer">{m.competitor} ↗</a>
              </blockquote>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
