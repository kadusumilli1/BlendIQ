import type { Post } from "../types";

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

// Next week at a glance: a dot on each day that has a written post.
export default function WeekCalendar({ posts }: { posts: Post[] }) {
  const week = nextWeek();
  const plan = week.map((_, i) => posts.find((p) => p.day === i) ?? null);
  return (
    <div className="week" role="list">
      {week.map((d, i) => (
        <div className="day" role="listitem" key={d.toISOString()} title={plan[i]?.angle ?? "No post"}>
          <span className="dow">{d.toLocaleDateString("en-US", { weekday: "narrow" })}</span>
          <span className="dnum">{d.getDate()}</span>
          <span className={`dot${plan[i] ? " on" : ""}`} aria-label={plan[i] ? "Post planned" : "No post"} />
        </div>
      ))}
    </div>
  );
}
