import { useState } from "react";
import { applyTheme, loadTheme, type ThemePref } from "../theme";

const OPTIONS: { id: ThemePref; label: string }[] = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

export default function ThemeSwitch() {
  const [pref, setPref] = useState<ThemePref>(loadTheme);
  return (
    <div className="theme-switch" role="radiogroup" aria-label="Appearance">
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={pref === o.id}
          className={pref === o.id ? "on" : undefined}
          onClick={() => { setPref(o.id); applyTheme(o.id); }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
