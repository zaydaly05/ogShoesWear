import { sizesFor, type Product } from "./products";
import { STORE } from "./config";

export interface CartLine {
  id: string;
  ci: number;   // colourway index
  size: number;
  qty: number;
}

export const lineKey = (l: Pick<CartLine, "id" | "ci" | "size">) => `${l.id}|${l.ci}|${l.size}`;

/** Checks a cart sent from the browser against the catalogue. Returns clean lines or an error message. */
export function validateCart(input: unknown, catalog: Product[]): { lines: CartLine[] } | { error: string } {
  const getProduct = (id: string) => catalog.find(p => p.id === id && !p.hidden);
  if (!Array.isArray(input) || input.length === 0) return { error: "Your bag is empty." };
  if (input.length > 15) return { error: "That is a lot of different pairs for one order. Split it into two orders, or contact us." };
  const lines: CartLine[] = [];
  for (const raw of input) {
    if (typeof raw !== "object" || raw === null) return { error: "Your bag has an item we couldn't read." };
    const { id, ci, size, qty } = raw as Record<string, unknown>;
    const p = typeof id === "string" ? getProduct(id) : undefined;
    if (!p) return { error: "A shoe in your bag is no longer available. Remove it and try again." };
    if (!Number.isInteger(ci) || (ci as number) < 0 || (ci as number) >= p.colorways.length)
      return { error: `Choose a colour for ${p.name} again.` };
    if (!Number.isInteger(size) || !sizesFor(p).includes(size as number))
      return { error: `Choose a size for ${p.name} again.` };
    if (!Number.isInteger(qty) || (qty as number) < 1 || (qty as number) > STORE.maxQtyPerLine)
      return { error: `Quantity for ${p.name} must be between 1 and ${STORE.maxQtyPerLine}.` };
    lines.push({ id: p.id, ci: ci as number, size: size as number, qty: qty as number });
  }
  return { lines };
}

export function cartTotals(lines: CartLine[], getProduct: (id: string) => Product | undefined) {
  const subtotal = lines.reduce((s, l) => s + (getProduct(l.id)?.price ?? 0) * l.qty, 0);
  const shipping = subtotal === 0 || subtotal >= STORE.freeShippingOver ? 0 : STORE.shippingFee;
  return { subtotal, shipping, total: subtotal + shipping };
}
