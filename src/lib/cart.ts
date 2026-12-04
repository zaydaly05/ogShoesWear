import { sizesFor, type Product } from "./products";
import { STORE } from "./config";
import type { Dict } from "./i18n";

export interface CartLine {
  id: string;
  ci: number;   // colourway index
  size: number;
  qty: number;
}

export const lineKey = (l: Pick<CartLine, "id" | "ci" | "size">) => `${l.id}|${l.ci}|${l.size}`;

/** Checks a cart sent from the browser against the catalogue. Returns clean lines or an error message. */
export function validateCart(input: unknown, catalog: Product[], E: Dict["errors"]): { lines: CartLine[] } | { error: string } {
  const getProduct = (id: string) => catalog.find(p => p.id === id && !p.hidden);
  if (!Array.isArray(input) || input.length === 0) return { error: E.EMPTY_BAG };
  if (input.length > 15) return { error: E.TOO_MANY_LINES };
  const lines: CartLine[] = [];
  for (const raw of input) {
    if (typeof raw !== "object" || raw === null) return { error: E.badItem };
    const { id, ci, size, qty } = raw as Record<string, unknown>;
    const p = typeof id === "string" ? getProduct(id) : undefined;
    if (!p) return { error: E.UNAVAILABLE };
    if (!Number.isInteger(ci) || (ci as number) < 0 || (ci as number) >= p.colorways.length)
      return { error: E.colourAgain(p.name) };
    if (!Number.isInteger(size) || !sizesFor(p).includes(size as number))
      return { error: E.sizeAgain(p.name) };
    if (!Number.isInteger(qty) || (qty as number) < 1 || (qty as number) > STORE.maxQtyPerLine)
      return { error: E.qtyRange(p.name, STORE.maxQtyPerLine) };
    lines.push({ id: p.id, ci: ci as number, size: size as number, qty: qty as number });
  }
  return { lines };
}

export interface Promo { code: string; type: "percent" | "fixed" | "free_shipping"; value: number; minSpend: number }

/** Bag subtotal. Delivery depends on the governorate, so it is worked out at checkout. */
export function cartSubtotal(lines: CartLine[], getProduct: (id: string) => Product | undefined) {
  return lines.reduce((s, l) => s + (getProduct(l.id)?.price ?? 0) * l.qty, 0);
}

/**
 * Checkout totals, worked out the same way as the place_order database function
 * (which has the final say). shipping is null until a governorate is chosen.
 */
export interface Credit { code: string; balance: number }

export function checkoutTotals(subtotal: number, fee: number | null, promo: Promo | null, credit?: Credit | null) {
  const shipping = fee === null ? null : subtotal >= STORE.freeShippingOver ? 0 : fee;
  const promoOk = !!promo && subtotal >= promo.minSpend;
  let discount = 0;
  if (promo && promoOk) {
    if (promo.type === "percent") discount = Math.round(subtotal * Math.min(promo.value, 100)) / 100;
    else if (promo.type === "fixed") discount = Math.min(promo.value, subtotal);
    else discount = shipping ?? 0;
  }
  const due = subtotal - discount + (shipping ?? 0);
  // Store credit pays what's left after the discount, delivery included.
  const creditUsed = credit && shipping !== null ? Math.min(credit.balance, Math.max(due, 0)) : 0;
  return { subtotal, shipping, discount, promoOk, creditUsed, total: due - creditUsed };
}
