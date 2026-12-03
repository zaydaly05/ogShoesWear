"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface PromoFormState { ok?: string; error?: string }

const ERRORS: Record<string, string> = {
  FORBIDDEN: "Only the store admin can do this. Sign in again.",
  BAD_CODE: "Codes use 3 to 20 letters, numbers, dashes or underscores, for example OG10.",
  BAD_TYPE: "Choose what the code gives.",
  BAD_PERCENT: "A percentage discount must be between 1 and 90.",
  BAD_AMOUNT: "Enter an amount off above 0.",
  CODE_TAKEN: "That code already exists. Choose another, or switch the old one back on.",
  NOT_FOUND: "This code no longer exists."
};

export async function createPromo(_prev: PromoFormState, form: FormData): Promise<PromoFormState> {
  const num = (k: string) => {
    const v = String(form.get(k) ?? "").trim();
    return v === "" ? null : Number(v);
  };
  const expires = String(form.get("expiresAt") ?? "").trim();
  const payload = {
    code: String(form.get("code") ?? ""),
    type: String(form.get("type") ?? ""),
    value: num("value") ?? 0,
    minSpend: num("minSpend") ?? 0,
    usageLimit: num("usageLimit"),
    // End of the chosen day in Cairo.
    expiresAt: /^\d{4}-\d{2}-\d{2}$/.test(expires) ? `${expires}T23:59:59+02:00` : null,
    oncePerCustomer: form.get("oncePerCustomer") === "on"
  };
  if ([payload.value, payload.minSpend, payload.usageLimit ?? 0].some(n => !Number.isFinite(n) || n < 0))
    return { error: "Numbers can't be negative." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_save_promo", { p: payload });
  if (error) return { error: ERRORS[error.message] ?? "Saving failed. Check the fields and try again." };
  revalidatePath("/admin/promos");
  return { ok: `${payload.code.trim().toUpperCase()} is live. Customers can use it at checkout now.` };
}

export async function setPromoActive(id: string, active: boolean) {
  const supabase = await createClient();
  await supabase.rpc("admin_save_promo", { p: { id, active } });
  revalidatePath("/admin/promos");
}
