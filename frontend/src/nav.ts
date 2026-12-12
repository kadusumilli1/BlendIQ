export type Page =
  | "overview" | "intel" | "competitors" | "customers"
  | "strategy" | "social" | "calendar" | "events"
  | "compliance" | "assistant" | "settings";

export interface NavItem { id: Page; label: string; soon?: boolean }

export const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Workspace",
    items: [
      { id: "overview", label: "Overview" },
      { id: "intel", label: "Market Intelligence" },
      { id: "competitors", label: "Competitors" },
      { id: "customers", label: "Find Customers" },
    ],
  },
  {
    section: "Grow your business",
    items: [
      { id: "strategy", label: "Marketing Strategy" },
      { id: "social", label: "Social Media Studio", soon: true },
      { id: "calendar", label: "Content Calendar" },
      { id: "events", label: "Community Events" },
    ],
  },
  {
    section: "Manage",
    items: [
      { id: "compliance", label: "Compliance" },
      { id: "assistant", label: "AI Assistant", soon: true },
      { id: "settings", label: "Business & voice" },
    ],
  },
];

export const LABEL: Record<Page, string> = Object.fromEntries(
  NAV.flatMap((s) => s.items.map((i) => [i.id, i.label])),
) as Record<Page, string>;
