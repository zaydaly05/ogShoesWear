"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface StockChange {
  sku: string; shoe: string | null; colour: string | null; size: number | null;
  from: number | null; to?: number; held: number | null; lowFrom?: number; lowTo?: number; error?: string;
}
export interface StockResult { rows?: StockChange[]; problems?: number; changed?: number; applied?: boolean; error?: string }

/** Checks the sheet against live stock (apply = false), or saves it (apply = true). Nothing saves if any row has a problem. */
export async function checkStock(rows: { sku: string; add: string; set: string; low: string }[], apply: boolean): Promise<StockResult> {
  if (!Array.isArray(rows) || rows.length === 0) return { error: "The file has no rows with a SKU." };
  if (rows.length > 3000) return { error: "The file has more than 3,000 rows. Upload the stock sheet you downloaded here." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_bulk_stock", {
    p_rows: rows.map(r => ({ sku: String(r.sku).slice(0, 80), add: String(r.add).slice(0, 12), set: String(r.set).slice(0, 12), low: String(r.low).slice(0, 12) })),
    p_apply: apply
  });
  if (error) return { error: error.message === "FORBIDDEN" ? "Only the store admin can do this. Sign in again." : "Stock couldn't be checked. Try again." };
  const res = data as StockResult;
  if (res.applied) {
    updateTag("stock");
    revalidatePath("/admin/products");
    revalidatePath("/admin");
  }
  return res;
}
