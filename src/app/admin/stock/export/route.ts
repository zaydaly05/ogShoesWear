import { getSessionUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { STOCK_COLUMNS } from "@/lib/stock-sheet";

/* Every size of every shoe as a spreadsheet, to fill in after a supplier delivery. */
const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

interface Row {
  name: string; status: string; sort_order: number;
  colorways: { color_name: string; sort_order: number; is_active: boolean;
    variants: { sku: string; size_eu: number; stock_qty: number; reserved_qty: number; low_stock_threshold: number }[] }[];
}

export async function GET() {
  const user = await getSessionUser();
  if (!user?.isAdmin) return new Response("Only the store admin can download stock.", { status: 403 });
  const supabase = await createClient();
  const { data, error } = await supabase.from("products")
    .select("name, status, sort_order, colorways:product_colorways(color_name, sort_order, is_active, variants:product_variants(sku, size_eu, stock_qty, reserved_qty, low_stock_threshold))")
    .order("sort_order").order("name");
  if (error) return new Response("Stock couldn't load. Try again.", { status: 500 });

  const lines = [STOCK_COLUMNS.map(cell).join(",")];
  for (const p of data as unknown as Row[]) {
    for (const c of [...p.colorways].sort((a, b) => a.sort_order - b.sort_order)) {
      for (const v of [...c.variants].sort((a, b) => Number(a.size_eu) - Number(b.size_eu))) {
        const listed = p.status === "active" && c.is_active ? "Yes" : "No";
        lines.push([v.sku, p.name, c.color_name, Number(v.size_eu), listed, v.stock_qty, v.reserved_qty, Math.max(0, v.stock_qty - v.reserved_qty), "", "", v.low_stock_threshold].map(cell).join(","));
      }
    }
  }
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
  return new Response("﻿" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="og-stock-${day}.csv"`,
      "Cache-Control": "no-store"
    }
  });
}
