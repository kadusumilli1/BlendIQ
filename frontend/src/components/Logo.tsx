// The BlendIQ mark: a Main Street storefront whose stepped roofline is a bar chart.
// The grey columns are the shops that sound alike; the tall coloured one is the shop that sounds like itself.
// `stacked` puts the drawing above the wordmark (sidebar); otherwise they sit side by side.
export default function Logo({ stacked = false }: { stacked?: boolean }) {
  return (
    <span className={stacked ? "logo logo-stacked" : "logo"}>
      <svg className="logo-mark" viewBox="0 0 64 52" aria-hidden="true">
        <rect x="6" y="9" width="12" height="9" fill="var(--logo-g1)" />
        <rect x="18" y="5" width="13" height="13" fill="var(--logo-g2)" />
        <rect x="31" y="11" width="12" height="7" fill="var(--logo-g1)" />
        <rect x="43" y="1" width="15" height="17" fill="var(--chip-1)" />
        <path d="M6 18V9h12V5h13v6h12V1h15v17" fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="4" y="18" width="56" height="4" rx="1" fill="var(--ink)" />
        <path
          d="M5 22h54v4a3.4 3.4 0 0 1-6.75 0a3.4 3.4 0 0 1-6.75 0a3.4 3.4 0 0 1-6.75 0a3.4 3.4 0 0 1-6.75 0a3.4 3.4 0 0 1-6.75 0a3.4 3.4 0 0 1-6.75 0a3.4 3.4 0 0 1-6.75 0a3.4 3.4 0 0 1-6.75 0z"
          fill="var(--chip-1)"
        />
        <path d="M11.75 22v4M25.25 22v4M38.75 22v4M52.25 22v4" stroke="var(--card)" strokeWidth="3.4" opacity=".9" />
        <rect x="7" y="22" width="50" height="25" fill="none" stroke="var(--ink)" strokeWidth="1.6" />
        <rect x="11" y="31" width="14" height="10" rx="1" fill="var(--line)" stroke="var(--ink)" strokeWidth="1.3" />
        <path d="M18 31v10" stroke="var(--ink)" strokeWidth="1" />
        <rect x="39" y="31" width="14" height="10" rx="1" fill="var(--line)" stroke="var(--ink)" strokeWidth="1.3" />
        <path d="M46 31v10" stroke="var(--ink)" strokeWidth="1" />
        <rect x="28" y="30" width="8" height="17" rx="1" fill="var(--ink)" />
        <circle cx="34" cy="39" r=".9" fill="var(--card)" />
        <path d="M2 47.5h60" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span className="logo-word">Blend<span>IQ</span></span>
    </span>
  );
}
