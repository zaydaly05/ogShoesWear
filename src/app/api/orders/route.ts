import { validateCart } from "@/lib/cart";
import { dbEnabled, placeOrder } from "@/lib/db";
import { GOVERNORATES, normaliseEgyptPhone } from "@/lib/config";
import { getProduct } from "@/lib/products";

const MESSAGES: Record<string, string> = {
  EMPTY_BAG: "Your bag is empty.",
  TOO_MANY_LINES: "That is a lot of different pairs for one order. Split it into two orders.",
  INVALID_PHONE: "Enter an Egyptian mobile number, for example 010 1234 5678.",
  MISSING_DETAILS: "Fill in your name, governorate, city and address.",
  RATE_LIMITED: "You've placed several orders in the last hour. Call or message us and we'll help you finish this one.",
  INVALID_QTY: "Check the quantities in your bag and try again.",
  UNAVAILABLE: "A shoe in your bag is no longer available. Remove it and try again.",
  INVALID_PROMO: "That promo code isn't valid.",
  PROMO_USED_UP: "That promo code has been fully used.",
  PROMO_MIN_SPEND: "Your bag doesn't reach the minimum spend for that promo code."
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  if (!dbEnabled()) {
    return Response.json({ error: "Ordering is offline for a moment. Please try again shortly." }, { status: 503 });
  }
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "We couldn't read your order. Refresh the page and try again." }, { status: 400 });
  }

  const cart = validateCart(body.items);
  if ("error" in cart) return Response.json({ error: cart.error }, { status: 400 });

  const c = (body.customer ?? {}) as Record<string, unknown>;
  const phone = normaliseEgyptPhone(str(c.phone, 30));
  const customer = {
    name: str(c.name, 120),
    phone: phone ?? "",
    email: str(c.email, 200) || undefined,
    governorate: str(c.governorate, 40),
    city: str(c.city, 80),
    address: str(c.address, 300),
    notes: str(c.notes, 500) || undefined
  };
  if (!phone) return Response.json({ error: MESSAGES.INVALID_PHONE, field: "phone" }, { status: 400 });
  if (customer.name.length < 2 || customer.city.length < 2 || customer.address.length < 4 || !(GOVERNORATES as readonly string[]).includes(customer.governorate)) {
    return Response.json({ error: MESSAGES.MISSING_DETAILS }, { status: 400 });
  }
  if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
    return Response.json({ error: "Enter a valid email, or leave it empty.", field: "email" }, { status: 400 });
  }

  try {
    const order = await placeOrder(cart.lines, customer, str(body.promo, 40) || undefined);
    return Response.json({ order }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg.startsWith("OUT_OF_STOCK:")) {
      const sku = msg.slice(13);
      const line = cart.lines.find(l => sku.startsWith(l.id.toUpperCase() + "-") && sku.endsWith("-" + l.size));
      const p = line && getProduct(line.id);
      return Response.json({
        error: p ? `${p.name} in EU ${line!.size} just sold out or has fewer pairs left than you asked for. Change the size or quantity and try again.`
                 : "One of your sizes just sold out. Check your bag and try again."
      }, { status: 409 });
    }
    if (MESSAGES[msg]) return Response.json({ error: MESSAGES[msg] }, { status: msg === "RATE_LIMITED" ? 429 : 400 });
    console.error("place_order failed", msg);
    return Response.json({ error: "We couldn't place your order. Try again in a moment." }, { status: 502 });
  }
}
