import { NAV, type Page } from "../nav";
import Logo from "./Logo";
import ThemeSwitch from "./ThemeSwitch";

interface Props { page: Page; onNavigate: (p: Page) => void }

export default function Sidebar({ page, onNavigate }: Props) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <Logo stacked />
        <p className="brand-sub">Stand out on Main Street</p>
      </div>
      <nav aria-label="Main">
        {NAV.map((s) => (
          <div className="nav-section" key={s.section}>
            {s.section && <p className="nav-label">{s.section}</p>}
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
      <ThemeSwitch />
    </aside>
  );
}
