import { useEffect, useState } from "react";

// The owner's logo, taken from their own website (no third-party icon service).
// First asks the backend for the icon the homepage declares in its <link> tags,
// then tries the usual touch icon and favicon paths; if none loads, shows the business's initial.
export default function BusinessLogo({ website, name }: { website: string; name: string }) {
  const origin = toOrigin(website);
  const [declared, setDeclared] = useState<string | null | undefined>(undefined);
  const [i, setI] = useState(0);

  useEffect(() => {
    setI(0);
    setDeclared(undefined);
    if (!origin) return;
    let live = true;
    fetch(`/api/logo?website=${encodeURIComponent(origin)}`)
      .then((r) => (r.ok ? r.json() : { url: null }))
      .then((d: { url: string | null }) => live && setDeclared(d.url))
      .catch(() => live && setDeclared(null)); // no backend (sample mode): fall back to the usual paths
    return () => { live = false; };
  }, [origin]);

  const initial = (name.trim()[0] ?? "?").toUpperCase();
  const fallback = <span className="biz-logo biz-logo-initial" aria-hidden="true">{initial}</span>;
  if (!origin || declared === undefined) return fallback;

  const sources = [declared, `${origin}/apple-touch-icon.png`, `${origin}/favicon.ico`].filter(
    (s): s is string => !!s,
  );
  if (i >= sources.length) return fallback;
  return (
    <img
      key={sources[i]}
      className="biz-logo"
      src={sources[i]}
      alt=""
      onError={() => setI((n) => n + 1)}
      onLoad={(e) => { if (e.currentTarget.naturalWidth < 8) setI((n) => n + 1); }}
    />
  );
}

function toOrigin(website: string): string | null {
  try {
    return new URL(/^https?:\/\//.test(website) ? website : `https://${website}`).origin;
  } catch {
    return null;
  }
}
