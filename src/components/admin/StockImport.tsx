"use client";

import { useRef, useState, useTransition } from "react";
import { readStockSheet, type SheetRow } from "@/lib/stock-sheet";
import { checkStock, type StockResult } from "@/app/admin/stock/actions";

const PROBLEM: Record<string, string> = {
  UNKNOWN_SKU: "No shoe has this SKU. Check it wasn't changed.",
  DUPLICATE_SKU: "This SKU is in the file twice. Keep one row.",
  BOTH: "Fill either Pairs arrived or Counted on shelf, not both.",
  BAD_NUMBER: "Use a whole number, like 6.",
  BAD_LOW: "Low-stock alert must be a whole number from 0 to 50.",
  BELOW_HELD: "That's fewer than the pairs held for open orders. Count those pairs too, or ship or cancel the orders first."
};

/** Upload the filled-in stock sheet, preview the changes against live stock, then save them all at once. */
export default function StockImport() {
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<SheetRow[] | null>(null);
  const [file, setFile] = useState("");
  const [res, setRes] = useState<StockResult | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function reset() {
    setRows(null); setRes(null); setFile(""); setError("");
    if (input.current) input.current.value = "";
  }

  async function onFile(f: File | undefined) {
    setRes(null); setSaved(null); setError("");
    if (!f) return;
    if (f.size > 2_000_000) { setError("That file is too big. Upload the stock sheet you downloaded here, saved as CSV."); return; }
    if (/\.xlsx?$/i.test(f.name)) { setError("That's an Excel workbook. In Excel choose File, Save As, then CSV UTF-8, and upload that file."); return; }
    const { rows: parsed, error: err } = readStockSheet(await f.text());
    if (err) { setError(err); return; }
    setFile(f.name); setRows(parsed);
    start(async () => {
      const r = await checkStock(parsed, false);
      if (r.error) setError(r.error); else setRes(r);
    });
  }

  function save() {
    if (!rows) return;
    start(async () => {
      const r = await checkStock(rows, true);
      if (r.error) { setError(r.error); return; }
      if (r.applied) { setSaved(r.changed ?? 0); reset(); }
      else setRes(r);
    });
  }

  const changes = res?.rows?.filter(r => !r.error) ?? [];
  const problems = res?.rows?.filter(r => r.error) ?? [];

  return (
    <div className="stock-import">
      <label className="field">
        <span>Stock sheet (CSV)</span>
        <input ref={input} type="file" accept=".csv,text/csv" onChange={e => onFile(e.target.files?.[0])} disabled={pending} />
      </label>
      {saved !== null && <p className="notice" role="status">Saved. {saved} {saved === 1 ? "size was" : "sizes were"} updated, and the shop shows the new stock now.</p>}
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {pending && <p className="fine-print" role="status">{res ? "Saving…" : `Checking ${file}…`}</p>}

      {res && !pending && (
        <div className="stock-preview">
          {problems.length > 0 && (
            <>
              <p className="notice notice-error" role="alert">
                {problems.length} {problems.length === 1 ? "row needs" : "rows need"} fixing before anything can be saved. Fix {problems.length === 1 ? "it" : "them"} in the file and upload it again.
              </p>
              <div className="report-scroll">
                <table className="report-table">
                  <thead><tr><th scope="col">SKU</th><th scope="col">Shoe and size</th><th scope="col">Problem</th></tr></thead>
                  <tbody>
                    {problems.map((r, i) => (
                      <tr key={`${r.sku}-${i}`}>
                        <th scope="row">{r.sku}</th>
                        <td>{r.shoe ? `${r.shoe}, ${r.colour}, EU ${r.size}` : "Unknown"}</td>
                        <td>{PROBLEM[r.error!] ?? "Check this row."}{r.error === "BELOW_HELD" ? ` (${r.held} held)` : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {changes.length === 0 && problems.length === 0 ? (
            <p className="notice" role="status">Nothing to change: every count in {file} matches the shop. Fill in Pairs arrived or Counted on shelf, then upload again.</p>
          ) : changes.length > 0 && (
            <>
              <h3>{changes.length} {changes.length === 1 ? "size changes" : "sizes change"}</h3>
              <div className="report-scroll">
                <table className="report-table stock-changes">
                  <thead><tr><th scope="col">Shoe and size</th><th scope="col">On shelf now</th><th scope="col">After saving</th><th scope="col">Held for orders</th><th scope="col">Low-stock alert</th></tr></thead>
                  <tbody>
                    {changes.map(r => (
                      <tr key={r.sku}>
                        <th scope="row">{r.shoe}, {r.colour}, EU {r.size}<span className="fine-print"> {r.sku}</span></th>
                        <td>{r.from}</td>
                        <td><strong>{r.to}</strong>{r.to! !== r.from! && <span className={r.to! > r.from! ? "text-ok" : "text-warn"}> ({r.to! > r.from! ? "+" : ""}{r.to! - r.from!})</span>}</td>
                        <td>{r.held}</td>
                        <td>{r.lowTo !== r.lowFrom ? `${r.lowFrom} to ${r.lowTo}` : r.lowTo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="stock-actions">
                <button type="button" className="btn btn-primary" onClick={save} disabled={problems.length > 0}>
                  Save {changes.length} {changes.length === 1 ? "change" : "changes"}
                </button>
                <button type="button" className="btn btn-ghost" onClick={reset}>Cancel</button>
              </div>
              {problems.length > 0 && <p className="fine-print">Saving is off until every row is fixed.</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
