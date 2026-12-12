import type { Rewrite } from "../types";

// Example plan: spread the Claude rewrites over next week (Mon, Wed, Fri, Sat, ...).
const SLOTS = [0, 2, 4, 5, 1, 3, 6];

export function nextWeek(today = new Date()): Date[] {
  const monday = new Date(today);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7 || 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

export function schedule(rewrites: Rewrite[]): (Rewrite | null)[] {
  const days: (Rewrite | null)[] = Array(7).fill(null);
  rewrites.slice(0, 7).forEach((r, i) => { days[SLOTS[i]] = r; });
  return days;
}

export default function WeekCalendar({ rewrites }: { rewrites: Rewrite[] }) {
  const week = nextWeek();
  const plan = schedule(rewrites);
  return (
    <div className="week" role="list">
      {week.map((d, i) => (
        <div className="day" role="listitem" key={d.toISOString()} title={plan[i]?.after ?? "Nothing planned"}>
          <span className="dow">{d.toLocaleDateString("en-US", { weekday: "narrow" })}</span>
          <span className="dnum">{d.getDate()}</span>
          <span className={`dot${plan[i] ? " on" : ""}`} aria-label={plan[i] ? "Post planned" : "No post"} />
        </div>
      ))}
    </div>
  );
}
