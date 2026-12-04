"use server";

import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n-server";
import type { Credit, Promo } from "@/lib/cart";

export type PromoResult = { promo: Promo } | { error: string };

/** Looks up a promo code for the signed-in customer. place_order checks it again when the order is placed. */
export async function checkPromo(code: string): Promise<PromoResult> {
  const { t } = await getI18n();
  const E = t.errors as unknown as Record<string, unknown>;
  const clean = String(code ?? "").trim().toUpperCase().slice(0, 20);
  if (!clean) return { error: t.checkout.promoEmpty };
  if (!/^[A-Z0-9_-]+$/.test(clean)) return { error: t.errors.INVALID_PROMO };
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("check_promo", { p_code: clean });
    if (error) {
      const msg = E[error.message];
      return { error: typeof msg === "string" ? msg : t.checkout.promoOff };
    }
    const d = data as { code: string; type: Promo["type"]; value: number; minSpend: number };
    return { promo: { code: d.code, type: d.type, value: Number(d.value), minSpend: Number(d.minSpend ?? 0) } };
  } catch {
    return { error: t.checkout.promoOff };
  }
}

export type CreditResult = { credit: Credit } | { error: string };

/** Looks up a gift card or store credit code. place_order checks the balance again when the order is placed. */
export async function checkCredit(code: string): Promise<CreditResult> {
  const { t } = await getI18n();
  const E = t.errors as unknown as Record<string, unknown>;
  const clean = String(code ?? "").trim().toUpperCase().replace(/\s+/g, "").slice(0, 20);
  if (!clean) return { error: t.checkout.creditEmpty };
  if (!/^OG-?[A-Z0-9]{4}-?[A-Z0-9]{4}$/.test(clean)) return { error: t.errors.CREDIT_INVALID };
  const normal = clean.replace(/^OG-?([A-Z0-9]{4})-?([A-Z0-9]{4})$/, "OG-$1-$2");
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("check_credit", { p_code: normal });
    if (error) {
      const msg = E[error.message];
      return { error: typeof msg === "string" ? msg : t.checkout.creditOff };
    }
    const d = data as { code: string; balance: number };
    return { credit: { code: d.code, balance: Number(d.balance) } };
  } catch {
    return { error: t.checkout.creditOff };
  }
}
