// Money helper: reads a bank CSV in the browser, sorts it with fixed rules and prepares numbers
// for an accountant. It files nothing and sends nothing. No imports, so Node can test it.

export const TYPES = [
  "Sales and income", "Supplies and stock", "Payroll", "Rent", "Utilities", "Software", "Marketing",
  "Insurance", "Taxes and licenses", "Bank and card fees", "Travel and vehicle", "Meals", "Repairs",
  "Other business cost", "Not counted", "Personal", "Unsorted",
] as const;
export type Type = (typeof TYPES)[number];
export interface Txn { date: string; description: string; amount: number; type: Type }

const MAX_ROWS = 5000;

// First match wins. These sort money out. Money in is sales unless it is clearly the owner's own money,
// except the first rule, which holds in both directions.
const RULES: [Type, RegExp][] = [
  ["Unsorted", /zelle|venmo/i], // can pay a supplier or a friend: the owner decides
  ["Not counted", /\btransfer\b|\bxfer\b|owner'?s? (draw|contribution)|credit ?card (payment|pmt|autopay)|(payment|autopay).{0,15}thank you|\bloan\b/i],
  ["Taxes and licenses", /\birs\b|\btax(es)?\b|comptroller|department of revenue|\bpermit\b|\blicen[sc]e\b/i],
  ["Bank and card fees", /\bfees?\b|service charge|overdraft/i],
  ["Payroll", /gusto|\badp\b|paychex|payroll/i],
  ["Rent", /\brent\b|\blease\b|landlord/i],
  ["Utilities", /\belectric\b|\benergy\b|\bwater\b|gas (co|company)\b|utilit|comcast|xfinity|at&t|verizon|t-mobile|spectrum|internet/i],
  ["Insurance", /insurance|geico|state farm|hiscox/i],
  ["Software", /gsuite|google workspace|microsoft|adobe|squarespace|\bwix\b|shopify|quickbooks|intuit|\bzoom\b|\bslack\b|dropbox|canva\b/i],
  ["Marketing", /facebook|facebk|meta ads|google ads|\byelp\b|instagram|vistaprint|mailchimp|advertis/i],
  ["Supplies and stock", /sysco|restaurant depot|costco|sam'?s club|home depot|lowe'?s|staples|office depot|uline|amazon|webstaurant|supply|supplies|wholesale/i],
  ["Travel and vehicle", /\bshell\b|exxon|chevron|valero|\buber\b(?! ?eats)|\blyft\b|airline|\bhotel\b|airbnb|parking|\btoll\b/i],
  ["Meals", /doordash|grubhub|uber ?eats|restaurant|starbucks|mcdonald/i],
  ["Repairs", /repair|plumb|\bhvac\b|electrician|maintenance/i],
];
const [, PERSON_TO_PERSON] = RULES[0];
const [, NOT_MINE] = RULES[1];
const PAYOUTS = /square|stripe|toast|clover|shopify|paypal/i; // card sales often arrive as a "transfer"

export function categorize(description: string, amount: number): Type {
  if (PERSON_TO_PERSON.test(description)) return "Unsorted"; // both directions
  if (amount > 0) {
    if (/\bloan\b/i.test(description)) return "Not counted";
    if (PAYOUTS.test(description)) return "Sales and income";
    return NOT_MINE.test(description) ? "Not counted" : "Sales and income";
  }
  return RULES.find(([, rule]) => rule.test(description))?.[0] ?? "Unsorted";
}

function parseCsv(text: string): string[][] {
  const lines: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && !cell.trim()) quoted = true; // mid-cell it is an inch mark, not a quote
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(cell); lines.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); lines.push(row); }
  return lines.map((l) => l.map((x) => x.trim())).filter((l) => l.some(Boolean));
}

function parseAmount(s: string): number | null {
  const bare = s.replace(/[$,\s]/g, "");
  const bracketed = /^\((.*)\)$/.exec(bare);
  const n = bracketed ? bracketed[1] : bare;
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(n)) return null;
  return bracketed ? -Math.abs(Number(n)) : Number(n);
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function parseDate(s: string): string | null {
  const ymd = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  const mdy = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})(?:[\sT].*)?$/.exec(s);
  if (!ymd && !mdy) return null;
  const [y, m, d] = ymd ? [+ymd[1], +ymd[2], +ymd[3]] : [+mdy![3] + (mdy![3].length === 2 ? 2000 : 0), +mdy![1], +mdy![2]];
  const date = new Date(y, m - 1, d, 12);
  return date.getMonth() === m - 1 && date.getDate() === d ? iso(date) : null;
}

function column(header: string[], ...wanted: RegExp[]): number {
  for (const w of wanted) {
    const i = header.findIndex((h) => w.test(h) && !/balance/i.test(h));
    if (i >= 0) return i;
  }
  return -1;
}

export function readStatement(text: string): { rows: Txn[]; skipped: number } {
  const lines = parseCsv(text);
  for (let h = 0; h < lines.length; h++) {
    const head = lines[h];
    const date = column(head, /trans.*date/i, /date/i);
    const what = column(head, /desc/i, /payee|merchant/i, /memo/i, /name/i);
    // A money column, not one that only names the card, date or direction of a line.
    const money = (w: RegExp) => head.findIndex((h) => w.test(h) && !/balance|date|type|indicator|card|number/i.test(h));
    const debit = money(/debit|withdrawal|money out|paid out/i);
    const credit = money(/\bcredit\b|deposit|money in|paid in/i);
    // Two different columns win over "amount", so "Debit Amount" is not read as a signed total.
    const pair = debit >= 0 && credit >= 0 && debit !== credit;
    const amount = pair ? -1 : column(head, /amount/i);
    if (date < 0 || what < 0 || (amount < 0 && !pair)) continue;

    const body = lines.slice(h + 1);
    if (body.length > MAX_ROWS) throw new Error(`That file has more than ${MAX_ROWS} lines. Export a shorter period, such as one quarter.`);
    const rows: Txn[] = [];
    for (const line of body) {
      const when = parseDate(line[date] ?? "");
      let value = amount >= 0 ? parseAmount(line[amount] ?? "") : null;
      if (amount < 0) {
        const out = parseAmount(line[debit] ?? ""), into = parseAmount(line[credit] ?? "");
        // Some banks sign these columns. The column already says which way the money went.
        if (out !== null || into !== null) value = Math.abs(into ?? 0) - Math.abs(out ?? 0);
      }
      if (!when || value === null) continue;
      const description = line[what] ?? "";
      rows.push({ date: when, description, amount: value, type: categorize(description, value) });
    }
    if (!rows.length) throw new Error("No line in that file has both a date and an amount.");
    return { rows, skipped: body.length - rows.length };
  }
  throw new Error("Could not find the columns. The file needs a header line naming Date, Description and Amount (or Debit and Credit).");
}

// Some card exports show a purchase as a positive number.
export const flipSigns = (rows: Txn[]): Txn[] =>
  rows.map((r) => ({ ...r, amount: -r.amount, type: categorize(r.description, -r.amount) }));

export function summarize(rows: Txn[]) {
  let income = 0, unsorted = 0;
  const costs = new Map<Type, number>(); // in cents
  for (const r of rows) {
    const cents = Math.round(r.amount * 100);
    if (r.type === "Sales and income") income += cents;
    else if (r.type === "Unsorted") unsorted++;
    else if (r.type !== "Not counted" && r.type !== "Personal") costs.set(r.type, (costs.get(r.type) ?? 0) - cents);
  }
  const expenses = [...costs.values()].reduce((a, b) => a + b, 0);
  return {
    income: income / 100,
    expenses: expenses / 100,
    profit: (income - expenses) / 100,
    unsorted,
    byType: [...costs].map(([t, c]): [Type, number] => [t, c / 100]).sort((a, b) => b[1] - a[1]),
  };
}

export const setAside = (profit: number, percent: number) => Math.round(Math.max(0, profit) * percent) / 100;

// IRS estimated tax (Form 1040-ES): a date on a weekend or legal holiday moves to the next business day.
function isHoliday(d: Date): boolean {
  const day = d.getDay(), date = d.getDate();
  if (d.getMonth() === 0) return day === 1 && date >= 15 && date <= 21; // Martin Luther King Jr. Day
  // Emancipation Day (Washington, D.C.): April 16, observed Friday or Monday when it falls on a weekend.
  if (d.getMonth() === 3) return (date === 16 && day >= 1 && day <= 5) || (date === 15 && day === 5) || (date === 17 && day === 1);
  return false;
}

export function dueDates(today = new Date()): { date: string; covers: string }[] {
  const all: { date: string; covers: string }[] = [];
  for (let y = today.getFullYear() - 1; y <= today.getFullYear() + 1; y++) {
    const year: [number, number, string][] = [
      [y, 3, `January to March ${y}`], [y, 5, `April and May ${y}`], [y, 8, `June to August ${y}`], [y + 1, 0, `September to December ${y}`],
    ];
    for (const [dy, month, covers] of year) {
      const d = new Date(dy, month, 15, 12);
      while (d.getDay() === 0 || d.getDay() === 6 || isHoliday(d)) d.setDate(d.getDate() + 1);
      all.push({ date: iso(d), covers });
    }
  }
  return all.filter((d) => d.date >= iso(today)).slice(0, 4);
}

// A description that starts like a formula would run when the accountant opens the file.
const text = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;

export const exportCsv = (rows: Txn[]) =>
  ["Date,Description,Amount,Type", ...rows.map((r) => `${r.date},${text(r.description)},${r.amount.toFixed(2)},${text(r.type)}`)]
    .join("\r\n") + "\r\n";
