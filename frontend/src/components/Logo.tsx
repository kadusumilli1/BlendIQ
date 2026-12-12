// The BlendIQ mark: a Main Street shop awning whose stripes are paint chips.
// Every stripe matches but one: the shop that sounds like itself.
export default function Logo() {
  return (
    <span className="logo">
      <svg className="logo-mark" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M3 5h26l2 9H1z" fill="#d8d2c5" />
        <path d="M3 5h4.3L6.4 14H1z" fill="#b9b2a3" />
        <path d="M12 5h4.3l-.4 9H11z" fill="#b9b2a3" />
        <path d="M20.7 5h4.3l1.9 9h-5.4z" fill="var(--chip-1)" />
        <path d="M1 14h30a3.75 3.75 0 0 1-7.5 0 3.75 3.75 0 0 1-7.5 0 3.75 3.75 0 0 1-7.5 0A3.75 3.75 0 0 1 1 14z" fill="var(--ink)" />
        <rect x="4" y="20" width="24" height="9" rx="1" fill="none" stroke="var(--ink)" strokeWidth="1.7" />
        <rect x="13.5" y="23" width="5" height="6" fill="var(--ink)" />
      </svg>
      <span className="logo-word">Blend<span>IQ</span></span>
    </span>
  );
}
