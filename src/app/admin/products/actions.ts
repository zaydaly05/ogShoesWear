"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface SaveResult { ok?: boolean; id?: string; slug?: string; error?: string }

const ERRORS: Record<string, string> = {
  FORBIDDEN: "Only the store admin can do this. Sign in again.",
  BAD_NAME: "Give the shoe a name of 2 to 80 characters.",
  BAD_SLUG: "The web address can only use lowercase letters, numbers and single dashes.",
  SLUG_TAKEN: "Another shoe already uses that web address. Change it.",
  SLUG_LOCKED: "The web address can't change once a shoe has been on sale, so existing links keep working.",
  BAD_STATUS: "Choose whether the shoe is on sale or hidden.",
  BAD_PRICE: "Enter a price above 0.",
  BAD_COMPARE: "The \"was\" price must be higher than the price. Leave it empty if the shoe isn't on sale.",
  BAD_CATEGORY: "Choose a style.",
  BAD_SIZES: "Pick at least one size.",
  NO_COLORWAYS: "Add at least one colour.",
  BAD_PALETTE: "Every colour needs all 8 drawing colours set.",
  BAD_COLOR_NAME: "Give every colour a name.",
  BAD_IMAGE: "A photo failed to upload. Remove it and add it again.",
  BAD_LOW_STOCK: "Set the low-stock level between 0 and 50.",
  NOT_FOUND: "This shoe no longer exists."
};

export async function saveProduct(payload: Record<string, unknown>): Promise<SaveResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_save_product", { p: payload });
  if (error) {
    const m = error.message;
    if (m.startsWith("STOCK_BELOW_ORDERS:")) {
      const [, sku, n] = m.split(":");
      return { error: `${sku}: you can't set the shelf count below ${n}, because ${n} ${n === "1" ? "pair is" : "pairs are"} in open orders. Ship or cancel those orders first.` };
    }
    if (error.code === "23505") return { error: "Two colours have the same name. Rename one." };
    return { error: ERRORS[m] ?? "Saving failed. Check the fields and try again." };
  }
  const res = data as { id: string; slug: string };
  updateTag("catalog");
  updateTag("stock");
  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${res.id}`);
  return { ok: true, id: res.id, slug: res.slug };
}
