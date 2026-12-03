import type { Metadata } from "next";
import Link from "next/link";
import ClearCart from "@/components/ClearCart";
import { orderStatus, paymentAbandon, paymentRecord, paymentsEnabled } from "@/lib/db";
import { outcome, toCents, verifyRedirect } from "@/lib/kashier";
import { formatMoney } from "@/lib/format";
import { STORE } from "@/lib/config";

export const metadata: Metadata = { title: "Payment", robots: { index: false } };
export const dynamic = "force-dynamic";

type Q = Record<string, string | undefined>;
const REF = /^OG-\d{6}-[0-9A-F]{5}$/;

export default async function CompletePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const q: Q = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const signed = verifyRedirect(q);
  const { success, pending } = outcome(q.paymentStatus);

  // The redirect carries a signed result too, so record it in case the webhook is slow.
  // Recording the same transaction twice is harmless.
  let orderNumber = q.merchantOrderId && REF.test(q.merchantOrderId) ? q.merchantOrderId : null;
  let order = orderNumber ? await orderStatus(orderNumber) : null;
  if (signed && orderNumber && paymentsEnabled() && q.transactionId) {
    try {
      const r = await paymentRecord({
        orderNumber, gatewayOrderId: null, txnId: q.transactionId, success, pending,
        amountCents: toCents(q.amount, order ? Number(order.total) : undefined), currency: q.currency ?? ""
      });
      orderNumber = r.order_number ?? orderNumber;
      order = await orderStatus(orderNumber);
    } catch { /* the webhook will record it */ }
  }

  if (!signed) {
    return (
      <section className="message-page">
        <h1>We couldn&apos;t confirm this payment</h1>
        <p>If money left your account, don&apos;t pay again. Contact us at <a href={`mailto:${STORE.email}`}>{STORE.email}</a> and we&apos;ll check it for you.</p>
        <Link className="btn btn-primary" href="/checkout">Back to checkout</Link>
      </section>
    );
  }

  const paid = order?.status === "confirmed" || (success && !pending);
  if (paid) {
    return (
      <section className="message-page confirm">
        <ClearCart />
        <h1 className="sticker-type" data-text="Paid. Thank you.">Paid. Thank you.</h1>
        <p>
          {order?.first_name ? `Thanks, ${order.first_name}. ` : ""}
          {orderNumber ? <>Your order number is <strong>{orderNumber}</strong>. </> : null}
          We received {formatMoney(order ? Number(order.total) : Number(q.amount))} and will call or message you before the courier comes.
        </p>
        <Link className="btn btn-primary" href="/">Keep shopping</Link>
      </section>
    );
  }

  if (pending) {
    return (
      <section className="message-page">
        <h1>Your payment is processing</h1>
        <p>Some payment methods take a few minutes to confirm. {orderNumber && <>Your order number is <strong>{orderNumber}</strong>. </>}We&apos;ll call or message you once it&apos;s through. You don&apos;t need to pay again.</p>
        <Link className="btn btn-primary" href="/">Back to the shop</Link>
      </section>
    );
  }

  // The shopper is back on our site after a failed attempt, so release the held pairs now.
  if (orderNumber && order?.status === "pending_payment") await paymentAbandon(orderNumber).catch(() => {});

  return (
    <section className="message-page">
      <h1>The payment didn&apos;t go through</h1>
      <p>Nothing was charged and your bag is still saved. Try another card or wallet, or choose cash on delivery.</p>
      <Link className="btn btn-primary" href="/checkout">Back to checkout</Link>
    </section>
  );
}
