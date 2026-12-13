import { useEffect, useState, type ReactNode } from "react";

/** Loads the bundled example only when a live run came back empty, so a demo never shows a blank page. */
export function useExample<T>(empty: boolean, load: () => Promise<T>): T | null {
  const [example, setExample] = useState<T | null>(null);
  useEffect(() => {
    if (!empty) return;
    let live = true;
    load().then((r) => { if (live) setExample(r); }).catch(() => {});
    return () => { live = false; };
  }, [empty, load]);
  return empty ? example : null;
}

/** A clearly labeled box: these are example results, not the owner's. */
export function ExampleBlock({ what, children }: { what: string; children: ReactNode }) {
  return (
    <div className="example" aria-label={`Example ${what}`}>
      <p className="example-label">
        <span className="example-tag">Example</span>
        Here is what {what} look like for a sample Austin coffee shop. These are not your results.
      </p>
      {children}
    </div>
  );
}
