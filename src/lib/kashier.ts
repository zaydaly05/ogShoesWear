import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { SITE_URL } from "./config";

/*
 * Kashier (Egypt) hosted checkout, using Payment Sessions (API v3).
 * 1. The server creates a payment session with the secret key and API key.
 * 2. The shopper pays on Kashier's page (card, Meeza, mobile wallet).
 * 3. Kashier POSTs the result to /api/webhooks/kashier, signed in the
 *    `x-kashier-signature` header (HMAC-SHA256 with the payment API key).
 * 4. The shopper is redirected to /checkout/complete with a signed query string.
 */

const MERCHANT_ID = process.env.KASHIER_MERCHANT_ID?.trim();
const SECRET_KEY = process.env.KASHIER_SECRET_KEY?.trim();
const API_KEY = process.env.KASHIER_API_KEY?.trim();
const MODE = process.env.KASHIER_MODE?.trim() === "live" ? "live" : "test";
const API_BASE = MODE === "live" ? "https://api.kashier.io" : "https://test-api.kashier.io";

export const kashierEnabled = () => Boolean(MERCHANT_ID && SECRET_KEY && API_KEY);
export const kashierMode = () => MODE;

export interface SessionInput {
  orderNumber: string;
  totalEgp: number;
  customer: { name: string; email: string };
  /** When the stock hold ends. The payment page closes a few minutes before. */
  holdMinutes?: number;
}

export async function createSession(input: SessionInput) {
  if (!kashierEnabled()) throw new Error("KASHIER_NOT_CONFIGURED");
  const expireAt = new Date(Date.now() + ((input.holdMinutes ?? 60) - 5) * 60_000).toISOString();

  const res = await fetch(`${API_BASE}/v3/payment/sessions`, {
    method: "POST",
    headers: { Authorization: SECRET_KEY!, "api-key": API_KEY!, "Content-Type": "application/json", Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      merchantId: MERCHANT_ID,
      order: input.orderNumber,
      amount: input.totalEgp.toFixed(2),
      currency: "EGP",
      expireAt,
      maxFailureAttempts: 3,
      merchantRedirect: `${SITE_URL}/checkout/complete`,
      serverWebhook: `${SITE_URL}/api/webhooks/kashier`,
      redirectMethod: "get",
      failureRedirect: false,
      allowedMethods: "card,wallet",
      display: "en",
      type: "one-time",
      interactionSource: "ECOMMERCE",
      brandColor: "#2B0F9A",
      description: `OG Shoeswear order ${input.orderNumber}`,
      customer: { email: input.customer.email, reference: input.customer.email },
      metaData: { orderNumber: input.orderNumber }
    })
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || typeof body?.sessionUrl !== "string" || !body.sessionUrl.startsWith("https://")) {
    // The response echoes the API key, so log only the status and Kashier's message.
    console.error("Kashier session failed", res.status, body?.message ?? body?.error ?? "");
    throw new Error("KASHIER_SESSION_FAILED");
  }
  return { sessionId: String(body._id ?? ""), checkoutUrl: body.sessionUrl as string };
}

/* ---- Signatures ---- */

const hmac = (s: string) => createHmac("sha256", API_KEY!).update(s).digest("hex");

function safeEqualHex(expected: string, given: string) {
  const a = Buffer.from(expected, "utf8"), b = Buffer.from(given.toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The ten redirect fields Kashier signs, in Kashier's fixed (not alphabetical) order. */
const REDIRECT_FIELDS = [
  "paymentStatus", "cardDataToken", "maskedCard", "merchantOrderId", "orderId",
  "cardBrand", "orderReference", "transactionId", "amount", "currency"
] as const;

/** Verifies the signed query string Kashier adds when it sends the shopper back. */
export function verifyRedirect(q: Record<string, string | undefined>) {
  if (!API_KEY || !q.signature || !/^[0-9a-fA-F]{64}$/.test(q.signature)) return false;
  // Absent fields are signed as "null" (current) or "undefined" (older integrations).
  return ["null", "undefined"].some(missing =>
    safeEqualHex(hmac(REDIRECT_FIELDS.map(f => `${f}=${q[f] ?? missing}`).join("&")), q.signature!)
  );
}

const rfc3986 = (v: unknown) =>
  encodeURIComponent(String(v)).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** Fields a webhook signature must cover, so a forged subset can't be passed off as valid. */
const REQUIRED_SIGNED = ["status", "amount", "currency", "merchantOrderId"];

export interface KashierWebhook {
  event: string;
  data: Record<string, unknown> & { signatureKeys: string[] };
}

/** Verifies a webhook body against its `x-kashier-signature` header. Returns the parsed body or null. */
export function verifyWebhook(rawBody: string, signature: string | null): KashierWebhook | null {
  if (!API_KEY || !signature || !/^[0-9a-fA-F]{64}$/.test(signature)) return null;
  let body: unknown;
  try { body = JSON.parse(rawBody); } catch { return null; }
  const b = body as Partial<KashierWebhook>;
  const data = b?.data;
  if (typeof b?.event !== "string" || !data || typeof data !== "object" || !Array.isArray(data.signatureKeys)) return null;
  const keys = data.signatureKeys.filter((k): k is string => typeof k === "string");
  if (keys.length !== data.signatureKeys.length || new Set(keys).size !== keys.length) return null;
  if (!REQUIRED_SIGNED.every(k => keys.includes(k) && data[k] != null)) return null;
  const payload = [...keys].sort().map(k => `${k}=${rfc3986(data[k] ?? "")}`).join("&");
  return safeEqualHex(hmac(payload), signature) ? (b as KashierWebhook) : null;
}

/**
 * Kashier reports amounts in pounds ("3299.00"). If a payload ever carries piastres
 * instead, accept that reading only when it matches the order total exactly.
 */
export function toCents(amount: unknown, orderTotalEgp?: number) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return NaN;
  const fromPounds = Math.round(n * 100);
  if (orderTotalEgp != null) {
    const expected = Math.round(orderTotalEgp * 100);
    if (fromPounds !== expected && Number.isInteger(n) && n === expected) return n;
  }
  return fromPounds;
}

/** Maps Kashier's status to the database's success/pending flags. */
export function outcome(status: unknown) {
  const s = String(status ?? "").toUpperCase();
  return { success: s === "SUCCESS", pending: s === "PENDING" || s === "INITIATED" };
}
