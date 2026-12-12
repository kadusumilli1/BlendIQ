// The BlendIQ mark: a paint-chip card. Two shop colours and, between them, the colour they blend into.
export default function Logo() {
  return (
    <span className="logo">
      <svg className="logo-mark" viewBox="0 0 22 30" aria-hidden="true">
        <rect x="0.75" y="0.75" width="20.5" height="28.5" rx="3" fill="var(--card)" stroke="var(--ink)" strokeWidth="1.5" />
        <rect x="3.5" y="3.5" width="15" height="5.5" fill="var(--chip-1)" />
        <rect x="3.5" y="9" width="15" height="5.5" fill="#9c7879" />
        <rect x="3.5" y="14.5" width="15" height="5.5" fill="var(--chip-3)" />
        <rect x="3.5" y="23.5" width="9" height="1.6" rx="0.8" fill="var(--ink)" />
      </svg>
      <span className="logo-word">Blend<span>IQ</span></span>
    </span>
  );
}
