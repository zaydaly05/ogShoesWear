import "server-only";
import { GOVERNORATES, STORE } from "./config";

/** Delivery fee per governorate (English name -> EGP). Edited in the admin under Delivery fees. */
export type ShippingRates = Record<string, number>;

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const fallback = (): ShippingRates => Object.fromEntries(GOVERNORATES.map(g => [g, STORE.shippingFee]));

export async function getShippingRates(): Promise<ShippingRates> {
  if (!URL || !KEY) return fallback();
  try {
    const res = await fetch(`${URL}/rest/v1/shipping_rates?select=governorate,fee&order=sort_order`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
      next: { revalidate: 3600, tags: ["shipping"] },
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) throw new Error(`shipping HTTP ${res.status}`);
    const rows = (await res.json()) as { governorate: string; fee: number }[];
    return { ...fallback(), ...Object.fromEntries(rows.map(r => [r.governorate, Number(r.fee)])) };
  } catch (e) {
    console.error("Delivery fees fetch failed, using the flat fee", e instanceof Error ? e.message : e);
    return fallback();
  }
}
