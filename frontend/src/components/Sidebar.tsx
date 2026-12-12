import { NAV, type Page } from "../nav";

interface Props { page: Page; onNavigate: (p: Page) => void }

export default function Sidebar({ page, onNavigate }: Props) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="logo">Blend<span>IQ</span></div>
        <p className="brand-sub">Your AI marketing department</p>
      </div>
      <nav aria-label="Main">
        {NAV.map((s) => (
          <div className="nav-section" key={s.section}>
            <p className="nav-label">{s.section}</p>
            {s.items.map((item) => (
              <button
                type="button"
                key={item.id}
                className={`nav-item${page === item.id ? " active" : ""}`}
                aria-current={page === item.id ? "page" : undefined}
                onClick={() => onNavigate(item.id)}
              >
                <span className="nav-icon" aria-hidden>{item.icon}</span>
                <span>{item.label}</span>
                {item.soon && <span className="soon">Soon</span>}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="powered">
        <span className="chip claude">✧ Claude</span>
        <span className="x">×</span>
        <span className="chip tavily">⌕ Tavily</span>
      </div>
    </aside>
  );
}
