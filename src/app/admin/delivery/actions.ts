"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { GOVERNORATES } from "@/lib/config";

export interface FeeFormState { ok?: string; error?: string }

export async function saveFees(_prev: FeeFormState, form: FormData): Promise<FeeFormState> {
  const rates: { governorate: string; fee: number }[] = [];
  for (const g of GOVERNORATES) {
    const raw = String(form.get(`fee:${g}`) ?? "").trim();
    const fee = Number(raw);
    if (raw === "" || !Number.isFinite(fee) || fee < 0 || fee > 1000) return { error: `Enter a fee from 0 to 1000 for ${g}.` };
    rates.push({ governorate: g, fee: Math.round(fee) });
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_shipping", { p: { rates } });
  if (error) return { error: error.message === "FORBIDDEN" ? "Only the store admin can do this. Sign in again." : "Saving failed. Try again." };
  updateTag("shipping");
  revalidatePath("/admin/delivery");
  return { ok: "Delivery fees saved. Checkout uses them now." };
}
