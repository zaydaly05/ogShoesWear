/*
 * The stock spreadsheet: shared by the download (server) and the upload preview (browser).
 * People fill in "Pairs arrived" (added to the shelf) or "Counted on shelf" (replaces it).
 */
export const STOCK_COLUMNS = ["SKU", "Shoe", "Colour", "Size EU", "Listed", "On shelf", "Held for orders", "Available", "Pairs arrived", "Counted on shelf", "Low-stock alert at"] as const;

export interface SheetRow { line: number; sku: string; add: string; set: string; low: string }

const ARABIC_DIGITS = /[٠-٩۰-۹]/g;
const toLatin = (s: string) => s.replace(ARABIC_DIGITS, d => { const c = d.charCodeAt(0); return String(c - (c >= 0x6f0 ? 0x6f0 : 0x660)); });

/** Splits CSV text, with quotes, doubled quotes and line breaks inside quotes. */
function parseCsv(text: string, sep: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Reads the sheet people upload. Excel may save with commas, semicolons or tabs, and with
 * Arabic digits; all are accepted. Columns are found by their heading, so order doesn't matter.
 */
export function readStockSheet(raw: string): { rows: SheetRow[]; error?: string } {
  const text = raw.replace(/^﻿/, "");
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const sep = [",", ";", "\t"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const grid = parseCsv(text, sep);
  const head = (grid[0] ?? []).map(norm);
  const col = (name: string) => head.indexOf(norm(name));
  const iSku = col("SKU"), iAdd = col("Pairs arrived"), iSet = col("Counted on shelf"), iLow = col("Low-stock alert at");
  if (iSku < 0) return { rows: [], error: "This file has no SKU column. Download the stock sheet again and fill that one in." };
  if (iAdd < 0 && iSet < 0 && iLow < 0) return { rows: [], error: "This file has no \"Pairs arrived\" or \"Counted on shelf\" column. Download the stock sheet again and fill that one in." };
  const get = (r: string[], i: number) => (i < 0 ? "" : toLatin((r[i] ?? "").trim().replace(/^'/, "")));
  const rows: SheetRow[] = [];
  grid.slice(1).forEach((r, k) => {
    const sku = (r[iSku] ?? "").trim().replace(/^'/, "");
    if (!sku) return;
    rows.push({ line: k + 2, sku, add: get(r, iAdd), set: get(r, iSet), low: get(r, iLow) });
  });
  if (!rows.length) return { rows, error: "The file has no rows with a SKU." };
  return { rows };
}
