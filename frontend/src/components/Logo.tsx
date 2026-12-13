// The BlendIQ mark: a stepped roofline of four shops over an awning; the tallest, in terracotta, stands out.
// `stacked` puts the mark above the wordmark (sidebar); otherwise they sit side by side.
export default function Logo({ stacked = false }: { stacked?: boolean }) {
  return (
    <span className={stacked ? "logo logo-stacked" : "logo"}>
      <svg className="logo-mark" viewBox="2 2 40 28.4" aria-hidden="true">
        <rect x="2" y="12" width="9" height="10" fill="currentColor" opacity=".35" />
        <rect x="12" y="7" width="9" height="15" fill="currentColor" opacity=".55" />
        <rect x="22" y="14" width="9" height="8" fill="currentColor" opacity=".35" />
        <rect x="32" y="2" width="10" height="20" fill="var(--chip-1)" />
        <path
          d="M2 24h40v3a3.33 3.33 0 0 1-6.67 0 3.33 3.33 0 0 1-6.66 0 3.33 3.33 0 0 1-6.67 0 3.33 3.33 0 0 1-6.67 0 3.33 3.33 0 0 1-6.66 0A3.33 3.33 0 0 1 2 27z"
          fill="currentColor"
        />
      </svg>
      <span className="logo-word">Blend<span>IQ</span></span>
    </span>
  );
}
