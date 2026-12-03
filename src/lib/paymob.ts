import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { SITE_URL } from "./config";

/*
 * Paymob (Egypt) Unified Checkout.
 * 1. The server creates a payment "intention" with the secret key.
 * 2. The shopper is sent to Paymob's hosted page to pay by card, wallet, etc.
 * 3. Paymob calls /api/webhooks/paymob with the result, signed with HMAC-SHA512.
 * 4. The shopper is redirected to /checkout/complete with the same signed fields.
 */

const BASE = (process.env.PAYMOB_API_BASE || "https://accept.paymob.com").replace(/\/$/, "");
const SECRET_KEY = process.env.PAYMOB_SECRET_KEY;
const PUBLIC_KEY = process.env.PAYMOB_PUBLIC_KEY;
const HMAC_SECRET = process.env.PAYMOB_HMAC_SECRET;
const INTEGRATION_IDS = (process.env.PAYMOB_INTEGRATION_IDS || "")
  .split(",").map(s => s.trim()).filter(Boolean).map(Number).filter(n => Number.isInteger(n) && n > 0);

export const paymobEnabled = () => Boolean(SECRET_KEY && PUBLIC_KEY && HMAC_SECRET && INTEGRATION_IDS.length);

export interface IntentionInput {
  orderNumber: string;
  totalEgp: number;
  shippingEgp: number;
  discountEgp: number;
  lines: { name: string; desc: string; price: number; qty: number }[];
  customer: { name: string; phone: string; email: string; governorate: string; city: string; address: string };
}

const cents = (egp: number) => Math.round(egp * 100);

export async function createIntention(input: IntentionInput) {
  if (!paymobEnabled()) throw new Error("PAYMOB_NOT_CONFIGURED");
  const amount = cents(input.totalEgp);

  // Paymob requires the items to add up to the amount exactly.
  let items = input.lines.map(l => ({
    name: l.name.slice(0, 50), description: l.desc.slice(0, 255), amount: cents(l.price), quantity: l.qty
  }));
  if (input.shippingEgp > 0) items.push({ name: "Delivery", description: "Delivery in Egypt", amount: cents(input.shippingEgp), quantity: 1 });
  if (input.discountEgp > 0 || items.reduce((s, i) => s + i.amount * i.quantity, 0) !== amount) {
    items = [{ name: `Order ${input.orderNumber}`, description: "OG Shoeswear order", amount, quantity: 1 }];
  }

  const [first, ...rest] = input.customer.name.trim().split(/\s+/);
  const phone = "+2" + input.customer.phone; // 01xxxxxxxxx -> +201xxxxxxxxx

  const res = await fetch(`${BASE}/v1/intention/`, {
    method: "POST",
    headers: { Authorization: `Token ${SECRET_KEY}`, "Content-Type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      amount,
      currency: "EGP",
      payment_methods: INTEGRATION_IDS,
      items,
      billing_data: {
        first_name: first || "Customer",
        last_name: rest.join(" ") || first || "Customer",
        email: input.customer.email,
        phone_number: phone,
        street: input.customer.address.slice(0, 200),
        building: "NA", floor: "NA", apartment: "NA",
        city: input.customer.city,
        state: input.customer.governorate,
        country: "EG"
      },
      special_reference: input.orderNumber,
      expiration: 3600,
      notification_url: `${SITE_URL}/api/webhooks/paymob`,
      redirection_url: `${SITE_URL}/checkout/complete`,
      extras: { order_number: input.orderNumber }
    })
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.client_secret) {
    console.error("Paymob intention failed", res.status, JSON.stringify(body)?.slice(0, 500));
    throw new Error("PAYMOB_INTENTION_FAILED");
  }
  return {
    intentionId: String(body.id ?? ""),
    gatewayOrderId: body.intention_order_id != null ? String(body.intention_order_id) : null,
    checkoutUrl: `${BASE}/unifiedcheckout/?publicKey=${encodeURIComponent(PUBLIC_KEY!)}&clientSecret=${encodeURIComponent(body.client_secret)}`
  };
}

/** Field order Paymob uses to sign transaction callbacks. */
const HMAC_FIELDS = [
  "amount_cents", "created_at", "currency", "error_occured", "has_parent_transaction", "id", "integration_id",
  "is_3d_secure", "is_auth", "is_capture", "is_refunded", "is_standalone_payment", "is_voided", "order.id",
  "owner", "pending", "source_data.pan", "source_data.sub_type", "source_data.type", "success"
] as const;

function safeEqualHex(a: string, b: string) {
  const x = Buffer.from(a.toLowerCase(), "utf8"), y = Buffer.from(b.toLowerCase(), "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

function sign(values: unknown[]) {
  return createHmac("sha512", HMAC_SECRET!).update(values.map(v => (v == null ? "" : String(v))).join("")).digest("hex");
}

function get(obj: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);
}

/** Verifies the POST transaction callback. `obj` is the callback body's `obj`. */
export function verifyTransactionHmac(obj: Record<string, unknown>, hmac: string | null) {
  if (!HMAC_SECRET || !hmac) return false;
  return safeEqualHex(sign(HMAC_FIELDS.map(f => get(obj, f))), hmac);
}

/** Verifies the GET redirect back to the site. Paymob flattens the fields: `order`, `source_data.pan`, ... */
export function verifyRedirectHmac(q: Record<string, string | undefined>) {
  if (!HMAC_SECRET || !q.hmac) return false;
  return safeEqualHex(sign(HMAC_FIELDS.map(f => q[f === "order.id" ? "order" : f])), q.hmac);
}
