// The BlendIQ mark: a Main Street shop whose stepped roofline is a bar chart.
// The grey columns are the shops that sound alike; the tall coloured one is the shop that sounds like itself.
export default function Logo() {
  return (
    <span className="logo">
      <svg className="logo-mark" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="4" y="10" width="6" height="5" fill="#b9b2a3" />
        <rect x="10" y="7" width="6" height="8" fill="#d8d2c5" />
        <rect x="16" y="11" width="6" height="4" fill="#b9b2a3" />
        <rect x="22" y="3" width="6" height="12" fill="var(--chip-1)" />
        <path d="M4 29V10h6V7h6v4h6V3h6v26z" fill="none" stroke="var(--ink)" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M3.2 15h25.6a3.2 3.2 0 0 1-6.4 0 3.2 3.2 0 0 1-6.4 0 3.2 3.2 0 0 1-6.4 0 3.2 3.2 0 0 1-6.4 0z" fill="var(--ink)" />
        <rect x="13.5" y="22" width="5" height="7" fill="var(--ink)" />
      </svg>
      <span className="logo-word">Blend<span>IQ</span></span>
    </span>
  );
}
