import { validateCart } from "@/lib/cart";
import { OutOfStock, dbEnabled, paymentAbandon, paymentAttach, paymentsEnabled, placeOrder } from "@/lib/db";
import { createSession, kashierEnabled } from "@/lib/kashier";
import { GOVERNORATES, normaliseEgyptPhone } from "@/lib/config";
import { getAllProducts } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n-server";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  const { t } = await getI18n();
  const E = t.errors;
  const MESSAGES = E as unknown as Record<string, unknown>;
  // Only signed-in customers can order. The database checks this again.
  let token: string | undefined;
  try {
    const { data } = await (await createClient()).auth.getSession();
    token = data.session?.access_token;
  } catch { /* treated as signed out */ }
  if (!token) return Response.json({ error: E.SIGN_IN_REQUIRED, signIn: true }, { status: 401 });

  if (!dbEnabled()) {
    return Response.json({ error: E.offline }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: E.unreadable }, { status: 400 });
  }

  const method = body.method === "card" ? "card" : "cod";
  if (method === "card" && !(kashierEnabled() && paymentsEnabled())) {
    return Response.json({ error: E.cardOff }, { status: 503 });
  }

  const catalog = await getAllProducts();
  const cart = validateCart(body.items, catalog, E);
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
  if (!phone) return Response.json({ error: E.INVALID_PHONE, field: "phone" }, { status: 400 });
  if (customer.name.length < 2 || customer.city.length < 2 || customer.address.length < 4 || !(GOVERNORATES as readonly string[]).includes(customer.governorate)) {
    return Response.json({ error: E.MISSING_DETAILS }, { status: 400 });
  }
  if (method === "card" && !customer.email) {
    return Response.json({ error: E.emailCard, field: "email" }, { status: 400 });
  }
  if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
    return Response.json({ error: E.emailBad, field: "email" }, { status: 400 });
  }

  try {
    const credit = str(body.credit, 20).toUpperCase() || undefined;
    const order = await placeOrder(cart.lines, catalog, customer, method, str(body.promo, 40) || undefined, token, credit);
    // Store credit can cover the whole order; then there's nothing to pay by card.
    if (method === "cod" || order.method === "cod" || Number(order.total) <= 0) return Response.json({ order }, { status: 201 });

    try {
      const pay = await createSession({
        orderNumber: order.order_number,
        totalEgp: Number(order.total),
        customer: { name: customer.name, email: customer.email! }
      });
      await paymentAttach(order.order_number, pay.sessionId, null).catch(e => console.error("payment_attach failed", e));
      return Response.json({ order: { order_number: order.order_number, total: order.total }, checkoutUrl: pay.checkoutUrl }, { status: 201 });
    } catch (e) {
      console.error("Kashier start failed", e instanceof Error ? e.message : e);
      await paymentAbandon(order.order_number).catch(() => {});
      return Response.json({ error: E.cardStart }, { status: 502 });
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (e instanceof OutOfStock) {
      const line = cart.lines[e.lineIndex];
      const p = line && catalog.find(x => x.id === line.id);
      return Response.json({
        error: p ? E.soldOut(p.name, line!.size) : E.soldOutAny
      }, { status: 409 });
    }
    if (msg === "SIGN_IN_REQUIRED") return Response.json({ error: E.SIGN_IN_REQUIRED, signIn: true }, { status: 401 });
    if (/^[A-Z_]+$/.test(msg) && typeof MESSAGES[msg] === "string") {
      return Response.json({ error: MESSAGES[msg] }, { status: msg === "RATE_LIMITED" ? 429 : 400 });
    }
    console.error("place_order failed", msg);
    return Response.json({ error: t.checkout.failed }, { status: 502 });
  }
}
