"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface CreditFormState { ok?: string; error?: string; code?: string; amount?: number; phone?: string; expires?: string }

const ERRORS: Record<string, string> = {
  FORBIDDEN: "Only the store admin can do this. Sign in again.",
  BAD_AMOUNT: "Enter an amount above 0, up to EGP 100,000.",
  INVALID_PHONE: "That isn't an Egyptian mobile number. Use the 11-digit form, e.g. 01012345678, or leave it empty.",
  BAD_EXPIRY: "The last day has to be today or later.",
  NOT_FOUND: "This code no longer exists."
};

export async function issueGiftCard(_prev: CreditFormState, form: FormData): Promise<CreditFormState> {
  const amount = Number(String(form.get("amount") ?? "").trim());
  const phone = String(form.get("phone") ?? "").trim();
  const expires = String(form.get("expires") ?? "").trim();
  const note = String(form.get("note") ?? "").trim().slice(0, 300);
  if (!Number.isFinite(amount) || amount <= 0) return { error: ERRORS.BAD_AMOUNT };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_issue_credit", {
    p: { amount, phone: phone || null, note: note || null, expires: /^\d{4}-\d{2}-\d{2}$/.test(expires) ? expires : null }
  });
  if (error) return { error: ERRORS[error.message] ?? "Creating the gift card failed. Try again." };
  const d = data as { code: string; amount: number; linked: boolean };
  revalidatePath("/admin/credit");
  return {
    ok: `Gift card ${d.code} for EGP ${Number(d.amount).toLocaleString("en-US")} is ready.${d.linked ? " It also shows in the customer's account." : ""}`,
    code: d.code, amount: Number(d.amount), phone: phone || undefined, expires: expires || undefined
  };
}

export async function setCreditActive(id: string, active: boolean) {
  const supabase = await createClient();
  await supabase.rpc("admin_set_credit_active", { p_id: id, p_active: active });
  revalidatePath("/admin/credit");
}
