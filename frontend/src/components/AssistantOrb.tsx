import { useEffect, useState } from "react";

// The AI Assistant lives in a floating orb, bottom right, on every page.
// The assistant itself is not built yet, so the panel says so plainly.
export default function AssistantOrb() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="orb-dock">
      {open && (
        <section className="orb-panel" role="dialog" aria-label="AI Assistant">
          <div className="orb-panel-head">
            <strong>AI Assistant</strong>
            <span className="soon">Coming soon</span>
            <button type="button" className="orb-close" onClick={() => setOpen(false)} aria-label="Close">×</button>
          </div>
          <p>Soon you can ask about this run here: why a line matched, how to say it your way, or what a permit needs.</p>
        </section>
      )}
      <button
        type="button"
        className="orb"
        aria-label={open ? "Close AI Assistant" : "Open AI Assistant"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="orb-core" aria-hidden="true" />
      </button>
    </div>
  );
}
