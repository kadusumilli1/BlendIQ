import { NAV, type Page } from "../nav";

interface Props { page: Page; onNavigate: (p: Page) => void }

export default function Sidebar({ page, onNavigate }: Props) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="logo">Blend<span>IQ</span></div>
        <p className="brand-sub">Marketing checks for Main Street shops</p>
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
                <span>{item.label}</span>
                {item.soon && <span className="soon">Soon</span>}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="legend" aria-label="Color key">
        <p><span className="key tavily" aria-hidden />Blue: found on the web by Tavily</p>
        <p><span className="key claude" aria-hidden />Clay: written by Claude</p>
      </div>
    </aside>
  );
}
