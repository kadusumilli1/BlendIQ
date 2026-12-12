export type Page =
  | "overview" | "intel" | "competitors" | "customers"
  | "strategy" | "social" | "calendar" | "events"
  | "compliance" | "assistant" | "settings";

export interface NavItem { id: Page; label: string; icon: string; soon?: boolean }

export const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Workspace",
    items: [
      { id: "overview", label: "Overview", icon: "▦" },
      { id: "intel", label: "Market Intelligence", icon: "◉" },
      { id: "competitors", label: "Competitors", icon: "◎" },
      { id: "customers", label: "Find Customers", icon: "♧", soon: true },
    ],
  },
  {
    section: "Grow your business",
    items: [
      { id: "strategy", label: "Marketing Strategy", icon: "↗" },
      { id: "social", label: "Social Media Studio", icon: "▣", soon: true },
      { id: "calendar", label: "Content Calendar", icon: "▤" },
      { id: "events", label: "Community Events", icon: "◇", soon: true },
    ],
  },
  {
    section: "Manage",
    items: [
      { id: "compliance", label: "Compliance", icon: "✓", soon: true },
      { id: "assistant", label: "AI Assistant", icon: "✧", soon: true },
      { id: "settings", label: "Business & voice", icon: "⚙" },
    ],
  },
];

export const LABEL: Record<Page, string> = Object.fromEntries(
  NAV.flatMap((s) => s.items.map((i) => [i.id, i.label])),
) as Record<Page, string>;
