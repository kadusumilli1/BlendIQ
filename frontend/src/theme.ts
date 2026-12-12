// Theme preference: follow the system, or force light or dark. Stored on this device only.
export type ThemePref = "system" | "light" | "dark";
const KEY = "blendiq.theme";

export function loadTheme(): ThemePref {
  const v = localStorage.getItem(KEY);
  return v === "light" || v === "dark" ? v : "system";
}

export function applyTheme(pref: ThemePref) {
  const root = document.documentElement;
  if (pref === "system") {
    root.removeAttribute("data-theme");
    localStorage.removeItem(KEY);
  } else {
    root.setAttribute("data-theme", pref);
    localStorage.setItem(KEY, pref);
  }
}
