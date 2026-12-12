// The BlendIQ mark: a Main Street shop whose awning rises into a bar chart.
// The grey bars are the shops that sound alike; the tall coloured one is the shop that sounds like itself.
export default function Logo() {
  return (
    <span className="logo">
      <svg className="logo-mark" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="2" y="7.5" width="5.6" height="6.5" rx="1" fill="#b9b2a3" />
        <rect x="9.5" y="5" width="5.6" height="9" rx="1" fill="#d8d2c5" />
        <rect x="17" y="8.5" width="5.6" height="5.5" rx="1" fill="#b9b2a3" />
        <rect x="24.4" y="1" width="5.6" height="13" rx="1" fill="var(--chip-1)" />
        <path d="M1 14h30a3.75 3.75 0 0 1-7.5 0 3.75 3.75 0 0 1-7.5 0 3.75 3.75 0 0 1-7.5 0A3.75 3.75 0 0 1 1 14z" fill="var(--ink)" />
        <rect x="4" y="20" width="24" height="9" rx="1" fill="none" stroke="var(--ink)" strokeWidth="1.7" />
        <rect x="13.5" y="23" width="5" height="6" fill="var(--ink)" />
      </svg>
      <span className="logo-word">Blend<span>IQ</span></span>
    </span>
  );
}
