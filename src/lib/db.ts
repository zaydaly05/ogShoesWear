import "server-only";
import { getProduct, sizesFor } from "./products";
import type { CartLine } from "./cart";

/*
 * Minimal Supabase REST client. The publishable key is safe to expose:
 * every table is protected by row level security, and orders can only be
 * created through the place_order database function, which checks stock and
 * prices itself.
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const dbEnabled = () => Boolean(URL && KEY);

async function rest<T>(path: string, init: RequestInit & { next?: { revalidate?: number; tags?: string[] } } = {}): Promise<T> {
  if (!URL || !KEY) throw new Error("DB_NOT_CONFIGURED");
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", ...init.headers },
    signal: init.signal ?? AbortSignal.timeout(6000)
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const err = new Error(body?.message || `DB_HTTP_${res.status}`);
    (err as Error & { code?: string }).code = body?.code;
    throw err;
  }
  return body as T;
}

/** SKU format used in the database: OG-ONE-HIGH-ORIG-42 */
export function skuFor(productId: string, ci: number, size: number) {
  const p = getProduct(productId);
  if (!p) return null;
  const letters = p.colorways[ci]?.name.replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase();
  return letters ? `${productId.toUpperCase()}-${letters}-${size}` : null;
}

export type StockMap = Record<number, Record<number, number>>; // colourway index -> EU size -> pairs available

/** Live stock for one product, cached for 30 seconds. Returns null when the database can't be reached. */
export async function getStock(productId: string): Promise<StockMap | null> {
  const p = getProduct(productId);
  if (!p || !dbEnabled()) return null;
  try {
    const rows = await rest<{ sku: string; stock_qty: number; reserved_qty: number }[]>(
      `product_variants?select=sku,stock_qty,reserved_qty&sku=like.${encodeURIComponent(productId.toUpperCase())}-*`,
      { next: { revalidate: 30, tags: [`stock:${productId}`, "stock"] } }
    );
    const bySku = new Map(rows.map(r => [r.sku, Math.max(0, r.stock_qty - r.reserved_qty)]));
    const out: StockMap = {};
    p.colorways.forEach((_, ci) => {
      out[ci] = {};
      for (const s of sizesFor(p)) out[ci][s] = bySku.get(skuFor(p.id, ci, s)!) ?? 0;
    });
    return out;
  } catch {
    return null;
  }
}

export interface Customer { name: string; phone: string; email?: string; governorate: string; city: string; address: string; notes?: string }
export interface PlacedOrder {
  order_number: string; subtotal: number; shipping: number; discount: number; total: number;
  lines: { name: string; desc: string; price: number; qty: number }[];
}

/**
 * Creates an order and takes the pairs out of stock in one database transaction.
 * Card orders hold their stock for 60 minutes while the shopper pays.
 */
export async function placeOrder(lines: CartLine[], customer: Customer, method: "cod" | "card", promo?: string): Promise<PlacedOrder> {
  const skus = lines.map(l => skuFor(l.id, l.ci, l.size));
  if (skus.some(s => !s)) throw new Error("UNAVAILABLE");
  const list = skus.map(s => `"${s}"`).join(",");
  const variants = await rest<{ id: string; sku: string }[]>(
    `product_variants?select=id,sku&sku=in.(${encodeURIComponent(list)})`, { cache: "no-store" }
  );
  const idBySku = new Map(variants.map(v => [v.sku, v.id]));
  const items = lines.map((l, i) => ({ variant_id: idBySku.get(skus[i]!), qty: l.qty }));
  if (items.some(i => !i.variant_id)) throw new Error("UNAVAILABLE");
  return rest<PlacedOrder>("rpc/place_order", {
    method: "POST",
    cache: "no-store",
    body: JSON.stringify({ p_items: items, p_customer: customer, p_promo: promo || null, p_payment_method: method })
  });
}

/* ---- Payment functions. These need the private server token, so they only work from this server. ---- */

const TOKEN = process.env.PAYMENT_SERVER_TOKEN;
export const paymentsEnabled = () => dbEnabled() && Boolean(TOKEN);

const rpc = <T>(fn: string, args: Record<string, unknown>) =>
  rest<T>(`rpc/${fn}`, { method: "POST", cache: "no-store", body: JSON.stringify({ p_token: TOKEN, ...args }) });

export const paymentAttach = (orderNumber: string, intentionId: string, gatewayOrderId: string | null) =>
  rpc<null>("payment_attach", { p_order_number: orderNumber, p_intention_id: intentionId, p_gateway_order_id: gatewayOrderId });

export const paymentAbandon = (orderNumber: string) => rpc<boolean>("payment_abandon", { p_order_number: orderNumber });

export interface PaymentResult { result: string; status?: string; order_number?: string }
export const paymentRecord = (p: {
  orderNumber: string | null; gatewayOrderId: string | null; txnId: string;
  success: boolean; pending: boolean; amountCents: number; currency: string;
}) => rpc<PaymentResult>("payment_record", {
  p_order_number: p.orderNumber, p_gateway_order_id: p.gatewayOrderId, p_txn_id: p.txnId,
  p_success: p.success, p_pending: p.pending, p_amount_cents: p.amountCents, p_currency: p.currency,
  p_provider: "kashier"
});

export interface OrderStatus { status: string; payment_method: string; total: number; first_name: string }
export async function orderStatus(orderNumber: string): Promise<OrderStatus | null> {
  if (!dbEnabled() || !/^OG-\d{6}-[0-9A-F]{5}$/.test(orderNumber)) return null;
  try {
    return await rest<OrderStatus | null>("rpc/order_payment_status", {
      method: "POST", cache: "no-store", body: JSON.stringify({ p_order_number: orderNumber })
    });
  } catch {
    return null;
  }
}
