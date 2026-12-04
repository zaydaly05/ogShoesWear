import "server-only";
import { sizesFor, type Product } from "./products";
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

async function rest<T>(path: string, init: RequestInit & { next?: { revalidate?: number; tags?: string[] }; token?: string } = {}): Promise<T> {
  if (!URL || !KEY) throw new Error("DB_NOT_CONFIGURED");
  const { token, ...rest } = init;
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    ...rest,
    headers: { apikey: KEY, Authorization: `Bearer ${token ?? KEY}`, "Content-Type": "application/json", ...init.headers },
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

export type StockMap = Record<number, Record<number, number>>; // colourway index -> EU size -> pairs available

interface VariantRow { id: string; sku: string; colorway_id: string; size_eu: number; stock_qty: number; reserved_qty: number }

const variantsFor = (p: Product, init: Parameters<typeof rest>[1]) => {
  const ids = p.colorways.map(c => c.id).filter(Boolean);
  if (!ids.length) return Promise.resolve([] as VariantRow[]);
  return rest<VariantRow[]>(`product_variants?select=id,sku,colorway_id,size_eu,stock_qty,reserved_qty&colorway_id=in.(${ids.join(",")})`, init);
};

/** Live stock for one shoe, cached for 30 seconds. Returns null when the database can't be reached. */
export async function getStock(p: Product): Promise<StockMap | null> {
  if (!dbEnabled() || !p.colorways.every(c => c.id)) return null;
  try {
    const rows = await variantsFor(p, { next: { revalidate: 30, tags: [`stock:${p.id}`, "stock"] } });
    const out: StockMap = {};
    p.colorways.forEach((cw, ci) => {
      out[ci] = {};
      for (const s of sizesFor(p)) {
        const v = rows.find(r => r.colorway_id === cw.id && Number(r.size_eu) === s);
        out[ci][s] = v ? Math.max(0, v.stock_qty - v.reserved_qty) : 0;
      }
    });
    return out;
  } catch {
    return null;
  }
}

/**
 * EU sizes with at least one pair available, per shoe (by web address), across all colours.
 * Cached for 60 seconds. Null when the database can't be reached.
 */
export async function getSizesInStock(): Promise<Record<string, number[]> | null> {
  if (!dbEnabled()) return null;
  try {
    const rows = await rest<{ size_eu: number; stock_qty: number; reserved_qty: number; colorway: { is_active: boolean; product: { slug: string } | null } | null }[]>(
      "product_variants?select=size_eu,stock_qty,reserved_qty,colorway:product_colorways(is_active,product:products(slug))&stock_qty=gt.0",
      { next: { revalidate: 60, tags: ["stock"] } }
    );
    const out: Record<string, Set<number>> = {};
    for (const r of rows) {
      const slug = r.colorway?.product?.slug;
      if (!slug || !r.colorway?.is_active || r.stock_qty - r.reserved_qty <= 0) continue;
      (out[slug] ??= new Set()).add(Number(r.size_eu));
    }
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v].sort((a, b) => a - b)]));
  } catch {
    return null;
  }
}

export interface Customer { name: string; phone: string; email?: string; governorate: string; city: string; address: string; notes?: string }
export interface PlacedOrder {
  order_number: string; subtotal: number; shipping: number; discount: number; total: number;
  credit?: number; method?: "cod" | "card";
  lines: { name: string; desc: string; price: number; qty: number }[];
}

/** Thrown when a size sells out between adding it to the bag and checking out. */
export class OutOfStock extends Error {
  constructor(public lineIndex: number) { super("OUT_OF_STOCK"); }
}

/**
 * Creates an order and reserves its pairs in one database transaction.
 * With a signed-in shopper's token the order is linked to their account.
 * Card orders hold their pairs for 60 minutes while the shopper pays.
 */
export async function placeOrder(lines: CartLine[], catalog: Product[], customer: Customer, method: "cod" | "card",
  promo?: string, token?: string, credit?: string): Promise<PlacedOrder> {
  const shoes = lines.map(l => catalog.find(p => p.id === l.id));
  if (shoes.some(p => !p)) throw new Error("UNAVAILABLE");
  const uniq = [...new Set(shoes as Product[])];
  const rows = (await Promise.all(uniq.map(p => variantsFor(p, { cache: "no-store" })))).flat();
  const items = lines.map((l, i) => {
    const cw = shoes[i]!.colorways[l.ci];
    const v = cw && rows.find(r => r.colorway_id === cw.id && Number(r.size_eu) === l.size);
    return { variant_id: v?.id, sku: v?.sku, qty: l.qty };
  });
  if (items.some(i => !i.variant_id)) throw new Error("UNAVAILABLE");
  try {
    return await rest<PlacedOrder>("rpc/place_order", {
      method: "POST",
      cache: "no-store",
      token,
      body: JSON.stringify({ p_items: items.map(({ variant_id, qty }) => ({ variant_id, qty })), p_customer: customer, p_promo: promo || null, p_payment_method: method, p_credit: credit || null })
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg.startsWith("OUT_OF_STOCK:")) throw new OutOfStock(items.findIndex(i => i.sku === msg.slice(13)));
    throw e;
  }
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
