export type Page =
  | "overview" | "intel" | "competitors" | "customers"
  | "strategy" | "social" | "calendar" | "events"
  | "compliance" | "money" | "assistant" | "settings";

export interface NavItem { id: Page; label: string; soon?: boolean }

export const NAV: { section: string; items: NavItem[] }[] = [
  { section: "", items: [{ id: "overview", label: "Today" }] },
  {
    section: "Customers",
    items: [
      { id: "customers", label: "Find Customers" },
      { id: "events", label: "Community Events" },
      { id: "competitors", label: "Competitors" },
    ],
  },
  {
    section: "Marketing",
    items: [
      { id: "intel", label: "Market Intelligence" },
      { id: "strategy", label: "Marketing Strategy" },
      { id: "calendar", label: "Content Calendar" },
      { id: "social", label: "Social Media Studio", soon: true },
    ],
  },
  { section: "Legal", items: [{ id: "compliance", label: "Compliance" }] },
  { section: "Money", items: [{ id: "money", label: "Money", soon: true }] },
  { section: "Your business", items: [{ id: "settings", label: "Business & voice" }] },
];

export const LABEL: Record<Page, string> = {
  ...(Object.fromEntries(NAV.flatMap((s) => s.items.map((i) => [i.id, i.label]))) as Record<Page, string>),
  assistant: "AI Assistant",
};
