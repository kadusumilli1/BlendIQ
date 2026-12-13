// Run from frontend/: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { categorize, dueDates, exportCsv, flipSigns, readStatement, setAside, summarize } from "../src/money.ts";

const day = (s: string) => new Date(`${s}T12:00:00`);

test("reads a signed Amount column, with quotes, commas, $ and brackets", () => {
  const { rows, skipped } = readStatement(
    '﻿Date,Description,Amount\r\n01/05/2026,"SQUARE DEPOSIT, CARD SALES","$1,234.56"\r\n2026-01-06,Austin Energy,(80.00)\r\n\r\n',
  );
  assert.equal(skipped, 0);
  assert.deepEqual(rows.map((r) => [r.date, r.description, r.amount]), [
    ["2026-01-05", "SQUARE DEPOSIT, CARD SALES", 1234.56],
    ["2026-01-06", "Austin Energy", -80],
  ]);
});

test("reads Debit and Credit columns, and finds the header under a bank's summary lines", () => {
  const { rows } = readStatement("Account summary\nTotal,9\n\nPosted Date,Payee,Debit,Credit\n1/2/26,Gusto payroll,500.00,\n1/3/26,Deposit,,900\n");
  assert.deepEqual(rows.map((r) => r.amount), [-500, 900]);
});

test("a line with no readable date or amount is counted, not guessed", () => {
  const { rows, skipped } = readStatement("Date,Description,Amount\n02/31/2026,Bad day,5\n01/02/2026,No money,\n01/03/2026,Fine,-5\n");
  assert.equal(rows.length, 1);
  assert.equal(skipped, 2);
});

test("a file without the needed columns says which columns it needs", () => {
  assert.throws(() => readStatement("1/2/26,-5,*,,coffee\n"), /Date, Description/);
});

test("sorts by rules, and leaves what it does not know unsorted", () => {
  assert.equal(categorize("GUSTO PAYROLL 0042", -900), "Payroll");
  assert.equal(categorize("Austin Energy autopay", -80), "Utilities");
  assert.equal(categorize("RESTAURANT DEPOT #12", -200), "Supplies and stock");
  assert.equal(categorize("Online transfer to savings", -1000), "Not counted");
  assert.equal(categorize("Transfer from savings", 1000), "Not counted");
  assert.equal(categorize("SQUARE DEPOSIT", 500), "Sales and income");
  assert.equal(categorize("TAXI 123", -20), "Unsorted");
  assert.equal(categorize("STRIPE TRANSFER", 500), "Sales and income");
  assert.equal(categorize("Zelle transfer to Sam", -75), "Unsorted");
  assert.equal(categorize("CHECK 1001", -300), "Unsorted");
});

test("totals count sorted business lines only", () => {
  const { rows } = readStatement(
    "Date,Description,Amount\n1/1/26,SQUARE DEPOSIT,1000\n1/2/26,Gusto,-400\n1/3/26,CHECK 9,-100\n1/4/26,Transfer to savings,-200\n",
  );
  const s = summarize(rows);
  assert.equal(s.income, 1000);
  assert.equal(s.expenses, 400);
  assert.equal(s.profit, 600);
  assert.equal(s.unsorted, 1);
  assert.deepEqual(s.byType, [["Payroll", 400]]);
  assert.equal(setAside(s.profit, 25), 150);
  assert.equal(setAside(-50, 25), 0);
});

test("a refund of a cost lowers that cost and is not income", () => {
  const rows = [
    { date: "2026-01-01", description: "Staples", amount: -100, type: "Supplies and stock" as const },
    { date: "2026-01-02", description: "Staples refund", amount: 30, type: "Supplies and stock" as const },
  ];
  assert.equal(summarize(rows).expenses, 70);
  assert.equal(summarize(rows).income, 0);
});

test("card files that show spending as positive can be flipped and re-sorted", () => {
  const { rows } = readStatement("Date,Description,Amount\n1/1/26,Sysco,250\n");
  assert.deepEqual(flipSigns(rows).map((r) => [r.amount, r.type]), [[-250, "Supplies and stock"]]);
});

test("estimated tax dates move past weekends and holidays", () => {
  assert.deepEqual(dueDates(day("2026-12-13")).map((d) => d.date), ["2027-01-15", "2027-04-15", "2027-06-15", "2027-09-15"]);
  // Jan 15 2028 is a Saturday and Jan 17 is Martin Luther King Jr. Day.
  assert.equal(dueDates(day("2027-12-01"))[0].date, "2028-01-18");
  // Apr 15 2028 is a Saturday and Emancipation Day is observed on Monday the 17th.
  assert.equal(dueDates(day("2028-02-01"))[0].date, "2028-04-18");
});

test("the accountant file quotes text and disarms spreadsheet formulas", () => {
  const csv = exportCsv([{ date: "2026-01-01", description: '=HYPERLINK("x")', amount: -5, type: "Unsorted" }]);
  assert.equal(csv, 'Date,Description,Amount,Type\r\n2026-01-01,"\'=HYPERLINK(""x"")",-5.00,"Unsorted"\r\n');
});
