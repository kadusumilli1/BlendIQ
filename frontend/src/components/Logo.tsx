// The BlendIQ mark: a Main Street storefront whose stepped roofline is a bar chart.
// The grey columns are the shops that sound alike; the tall coloured one is the shop that sounds like itself.
// `stacked` puts the drawing above the wordmark (sidebar); otherwise they sit side by side.
export default function Logo({ stacked = false }: { stacked?: boolean }) {
  return (
    <span className={stacked ? "logo logo-stacked" : "logo"}>
      <svg className="logo-mark" viewBox="3 0 58 49" aria-hidden="true">
        {/* every part is centred on x = 32: walls 7–57, sign band and awning 5–59, pavement 3–61 */}
        <rect x="7" y="9" width="12.5" height="9" fill="var(--logo-g1)" />
        <rect x="19.5" y="5" width="12.5" height="13" fill="var(--logo-g2)" />
        <rect x="32" y="11" width="12.5" height="7" fill="var(--logo-g1)" />
        <rect x="44.5" y="1" width="12.5" height="17" fill="var(--chip-1)" />
        <path d="M7 18V9h12.5V5H32v6h12.5V1H57v17" fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="5" y="18" width="54" height="4" rx="1" fill="var(--ink)" />
        <path
          d="M5 22h54v4a3.375 3.375 0 0 1-6.75 0a3.375 3.375 0 0 1-6.75 0a3.375 3.375 0 0 1-6.75 0a3.375 3.375 0 0 1-6.75 0a3.375 3.375 0 0 1-6.75 0a3.375 3.375 0 0 1-6.75 0a3.375 3.375 0 0 1-6.75 0a3.375 3.375 0 0 1-6.75 0z"
          fill="var(--chip-1)"
        />
        <path d="M11.75 22v4M25.25 22v4M38.75 22v4M52.25 22v4" stroke="var(--card)" strokeWidth="3.4" opacity=".9" />
        <path d="M7.8 26v21.2M56.2 26v21.2" stroke="var(--ink)" strokeWidth="1.6" />
        <rect x="11" y="31" width="14" height="10" rx="1" fill="var(--line)" stroke="var(--ink)" strokeWidth="1.3" />
        <path d="M18 31v10" stroke="var(--ink)" strokeWidth="1" />
        <rect x="39" y="31" width="14" height="10" rx="1" fill="var(--line)" stroke="var(--ink)" strokeWidth="1.3" />
        <path d="M46 31v10" stroke="var(--ink)" strokeWidth="1" />
        <rect x="28" y="30" width="8" height="17.2" rx="1" fill="var(--ink)" />
        <circle cx="34" cy="39" r=".9" fill="var(--card)" />
        <path d="M3.8 47.4h56.4" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span className="logo-word">Blend<span>IQ</span></span>
    </span>
  );
}
