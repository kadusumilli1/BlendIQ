import { useEffect, useState } from "react";

// The owner's logo, loaded straight from their own website (no third-party icon service).
// Tries the touch icon, then the favicon; if neither loads, shows the business's initial.
export default function BusinessLogo({ website, name }: { website: string; name: string }) {
  const origin = toOrigin(website);
  const sources = origin ? [`${origin}/apple-touch-icon.png`, `${origin}/favicon.ico`] : [];
  const [i, setI] = useState(0);
  useEffect(() => setI(0), [origin]);

  const initial = (name.trim()[0] ?? "?").toUpperCase();
  if (i >= sources.length) {
    return <span className="biz-logo biz-logo-initial" aria-hidden="true">{initial}</span>;
  }
  return (
    <img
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
