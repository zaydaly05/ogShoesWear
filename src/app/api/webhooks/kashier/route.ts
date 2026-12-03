import { revalidateTag } from "next/cache";
import { orderStatus, paymentRecord, paymentsEnabled } from "@/lib/db";
import { outcome, toCents, verifyWebhook } from "@/lib/kashier";

const REF = /^OG-\d{6}-[0-9A-F]{5}$/;

/**
 * Kashier payment webhook. The signature is checked before anything is trusted.
 * Returns 200 for anything handled (or that can never be handled) so Kashier stops
 * retrying, and 500 only when the database was unreachable, so Kashier tries again.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const hook = verifyWebhook(raw, req.headers.get("x-kashier-signature"));
  if (!hook) {
    console.warn("Kashier webhook: bad or missing signature");
    return Response.json({ ok: false, reason: "bad signature" }, { status: 401 });
  }
  // Only payment results change an order. Refunds and voids are handled in the Kashier dashboard for now.
  if (hook.event !== "pay") return Response.json({ ok: true, ignored: hook.event });
  if (!paymentsEnabled()) return Response.json({ ok: false, reason: "not configured" }, { status: 503 });

  const d = hook.data;
  const orderNumber = typeof d.merchantOrderId === "string" && REF.test(d.merchantOrderId) ? d.merchantOrderId : null;
  const txnId = String(d.transactionId ?? d.kashierOrderId ?? "");
  if (!orderNumber || !txnId) return Response.json({ ok: true, ignored: "not our order" });

  try {
    const order = await orderStatus(orderNumber);
    const r = await paymentRecord({
      orderNumber, gatewayOrderId: d.kashierOrderId != null ? String(d.kashierOrderId) : null, txnId,
      ...outcome(d.status),
      amountCents: toCents(d.amount, order ? Number(order.total) : undefined),
      currency: String(d.currency ?? "")
    });
    if (r.result === "paid") revalidateTag("stock", "max");
    if (!["paid", "failed", "duplicate", "pending"].includes(r.result)) console.warn("Kashier webhook needs attention", r);
    return Response.json({ ok: true, result: r.result });
  } catch (e) {
    console.error("Kashier webhook: database error", e instanceof Error ? e.message : e);
    return Response.json({ ok: false }, { status: 500 });
  }
}
