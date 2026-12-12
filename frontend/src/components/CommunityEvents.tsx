import type { AnalyzeResponse } from "../types";

// Placeholder: replaced by the Community Events build.
export default function CommunityEvents({ run }: { run: AnalyzeResponse }) {
  return (
    <section className="card empty-state">
      <h3>Community Events</h3>
      <p className="muted">Being built for {run.request.business_type} in {run.request.city}.</p>
    </section>
  );
}
