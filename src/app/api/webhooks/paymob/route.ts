import { revalidateTag } from "next/cache";
import { paymentRecord, paymentsEnabled } from "@/lib/db";
import { verifyTransactionHmac } from "@/lib/paymob";

/**
 * Paymob "transaction processed" callback. The signature is checked before
 * anything is trusted. Returns 200 for anything we have handled (or can never
 * handle) so Paymob stops retrying, and 500 only when the database was
 * unreachable, so Paymob tries again later.
 */
export async function POST(req: Request) {
  const hmac = new URL(req.url).searchParams.get("hmac");
  let body: { type?: string; obj?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, reason: "bad json" }, { status: 400 });
  }
  if (body?.type !== "TRANSACTION" || !body.obj) return Response.json({ ok: true, ignored: body?.type ?? "unknown" });
  const obj = body.obj;
  if (!verifyTransactionHmac(obj, hmac)) {
    console.warn("Paymob webhook: bad signature");
    return Response.json({ ok: false, reason: "bad signature" }, { status: 401 });
  }
  if (!paymentsEnabled()) return Response.json({ ok: false, reason: "not configured" }, { status: 503 });

  const order = (obj.order ?? {}) as Record<string, unknown>;
  const merchantRef = typeof order.merchant_order_id === "string" && /^OG-\d{6}-[0-9A-F]{5}$/.test(order.merchant_order_id)
    ? order.merchant_order_id : null;
  try {
    const r = await paymentRecord({
      orderNumber: merchantRef,
      gatewayOrderId: order.id != null ? String(order.id) : null,
      txnId: String(obj.id),
      success: obj.success === true,
      pending: obj.pending === true,
      amountCents: Number(obj.amount_cents),
      currency: String(obj.currency ?? "")
    });
    if (r.result === "paid") revalidateTag("stock", "max");
    if (r.result !== "paid" && r.result !== "failed" && r.result !== "duplicate" && r.result !== "pending") {
      console.warn("Paymob webhook needs attention", r);
    }
    return Response.json({ ok: true, result: r.result });
  } catch (e) {
    console.error("Paymob webhook: database error", e instanceof Error ? e.message : e);
    return Response.json({ ok: false }, { status: 500 });
  }
}
