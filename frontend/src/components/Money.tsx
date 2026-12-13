import { useState, type ChangeEvent } from "react";
import { TYPES, dueDates, exportCsv, flipSigns, readStatement, setAside, summarize, type Txn, type Type } from "../money";
import { clearMoney, loadMoney, saveMoney, type SavedMoney } from "../storage";

const IRS = "https://www.irs.gov/businesses/small-businesses-self-employed/estimated-taxes";
const MAX_BYTES = 2_000_000;

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const day = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function download(name: string, content: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type: "text/csv" }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

function TaxDates() {
  return (
    <section className="card">
      <h3>Tax dates coming up</h3>
      <ul className="money-rows">
        {dueDates().map((d) => (
          <li key={d.date}>
            <span><strong>{day(d.date)}</strong> <span className="muted">Estimated tax on {d.covers}</span></span>
          </li>
        ))}
      </ul>
      <p className="muted small">
        Federal estimated tax for sole owners and partners (Form 1040-ES). Corporations, state taxes, sales tax and
        payroll deposits have their own dates. <a href={IRS} target="_blank" rel="noreferrer">Check the IRS page ↗</a>
      </p>
    </section>
  );
}

export default function Money({ website }: { website: string }) {
  const [money, setMoney] = useState<SavedMoney | null>(() => loadMoney(website));
  const [error, setError] = useState("");
  const [onlyUnsorted, setOnlyUnsorted] = useState(false);

  function keep(next: SavedMoney) {
    setMoney(next);
    setError(saveMoney(website, next) ? "" : "Your browser would not save this file. It is kept until you close the page.");
  }

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // picking the same file again must work
    if (!file) return;
    try {
      if (file.size > MAX_BYTES) throw new Error("That file is over 2 MB. Export a shorter period, such as one quarter.");
      const { rows, skipped } = readStatement(await file.text());
      if (money && !window.confirm("Replace the current statement? Types you chose by hand will be lost.")) return;
      setOnlyUnsorted(false);
      keep({ fileName: file.name, rows, skipped, percent: money?.percent ?? 25 });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  const fileInput = (label: string, kind: string) => (
    <label className={`btn ${kind} file-btn`}>
      {label}
      <input type="file" accept=".csv,text/csv" onChange={pick} />
    </label>
  );
  const failed = error && <p className="error" role="alert">{error}</p>;

  if (!money) {
    return (
      <>
        <section className="card">
          <h3>Add your bank statement</h3>
          <p className="muted money-intro">
            Download a CSV file from your bank or card, then add it here. You get your spending sorted by type, an amount
            to set aside for taxes, and a file for your accountant.
          </p>
          {failed}
          {fileInput("Choose CSV file", "primary")}
          <p className="muted small">
            The file is read in this browser and is not sent anywhere. It needs a header line naming Date, Description and
            Amount (or Debit and Credit).
          </p>
        </section>
        <TaxDates />
      </>
    );
  }

  const rows = money.rows;
  const s = summarize(rows);
  const dates = rows.map((r) => r.date).sort();
  const setType = (i: number, type: Type) => keep({ ...money, rows: rows.map((r, j): Txn => (j === i ? { ...r, type } : r)) });
  const shown = rows.map((r, i) => [r, i] as const).filter(([r]) => !onlyUnsorted || r.type === "Unsorted");

  function remove() {
    if (!window.confirm("Delete the bank data saved in this browser?")) return;
    clearMoney();
    setMoney(null);
    setError("");
  }

  return (
    <>
      <section className="card">
        <div className="card-head">
          <h3>{day(dates[0])} to {day(dates[dates.length - 1])}</h3>
          <span className="pill">Saved only in this browser</span>
        </div>
        <p className="muted small">
          {money.fileName}: {rows.length} lines read{money.skipped > 0 && `, ${money.skipped} skipped for a missing date or amount`}.
        </p>
        {failed}
        <ul className="money-rows totals">
          <li><span>Money in from sales</span><span className="num">{usd(s.income)}</span></li>
          <li><span>Business costs</span><span className="num">{usd(s.expenses)}</span></li>
          <li><span><strong>Left over</strong></span><span className="num"><strong>{usd(s.profit)}</strong></span></li>
        </ul>
        {s.unsorted > 0 && (
          <p className="notice">
            {s.unsorted} {s.unsorted === 1 ? "line needs" : "lines need"} a type and {s.unsorted === 1 ? "is" : "are"} not
            in these totals.{" "}
            <button type="button" className="link" onClick={() => { setOnlyUnsorted(true); document.getElementById("money-lines")?.scrollIntoView(); }}>
              Sort them now
            </button>
          </p>
        )}
        <div className="actions">
          <button type="button" className="btn primary" onClick={() => download("for-accountant.csv", exportCsv(rows))}>Download for your accountant</button>
          {fileInput("Replace file", "ghost")}
          <button type="button" className="btn ghost danger" onClick={remove}>Delete bank data</button>
        </div>
        <p className="muted small">
          Are purchases showing as money in? Some card files do that.{" "}
          <button type="button" className="link" onClick={() => keep({ ...money, rows: flipSigns(rows) })}>Swap money in and out</button>{" "}
          (types are sorted again).
        </p>
      </section>

      <div className="money-grid">
        <section className="card">
          <h3>Set aside for taxes</h3>
          <p className="set-aside">{usd(setAside(s.profit, money.percent))}</p>
          <label className="percent">
            Percent of what is left over
            <input type="number" min={0} max={60} value={money.percent}
              onChange={(e) => keep({ ...money, percent: Math.min(60, Math.max(0, Number(e.target.value) || 0)) })} />
          </label>
          <p className="muted small">
            A savings figure, not your tax bill. 25% is only a starting point: ask your accountant for your rate. Some
            costs, such as meals, are only partly deductible.
          </p>
        </section>
        <section className="card">
          <h3>Spending by type</h3>
          {s.byType.length === 0 && <p className="muted">No business costs sorted yet.</p>}
          <ul className="money-rows">
            {s.byType.map(([type, total]) => <li key={type}><span>{type}</span><span className="num">{usd(total)}</span></li>)}
          </ul>
        </section>
      </div>

      <TaxDates />

      <section className="card" id="money-lines">
        <div className="card-head">
          <h3>Every line</h3>
          <label className="choice">
            <input type="checkbox" checked={onlyUnsorted} onChange={(e) => setOnlyUnsorted(e.target.checked)} />
            Only lines that need a type
          </label>
        </div>
        {shown.length === 0 && <p className="muted">Every line has a type.</p>}
        <ul className="money-rows lines">
          {shown.map(([r, i]) => (
            <li key={i}>
              <span className="muted when">{day(r.date)}</span>
              <span className="what">{r.description}</span>
              <span className="num">{usd(r.amount)}</span>
              <select aria-label={`Type for ${r.description}, ${usd(r.amount)}`} value={r.type} onChange={(e) => setType(i, e.target.value as Type)}>
                {TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
