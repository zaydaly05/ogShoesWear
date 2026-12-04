import type { Metadata } from "next";
import Link from "next/link";
import ClearCart from "@/components/ClearCart";
import OrderUpdates from "@/components/OrderUpdates";
import { orderStatus, paymentAbandon, paymentRecord, paymentsEnabled } from "@/lib/db";
import { outcome, toCents, verifyRedirect } from "@/lib/kashier";
import { STORE } from "@/lib/config";
import { getI18n } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.payment, robots: { index: false } };
}
export const dynamic = "force-dynamic";

type Q = Record<string, string | undefined>;
const REF = /^OG-\d{6}-[0-9A-F]{5}$/;

export default async function CompletePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const { t, money: formatMoney } = await getI18n();
  const c = t.complete;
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
        <h1>{c.unconfirmedTitle}</h1>
        <p>{c.unconfirmedBody} <a href={`mailto:${STORE.email}`} dir="ltr">{STORE.email}</a></p>
        <Link className="btn btn-primary" href="/checkout">{c.back}</Link>
      </section>
    );
  }

  const paid = order?.status === "confirmed" || (success && !pending);
  if (paid) {
    return (
      <section className="message-page confirm">
        <ClearCart />
        <h1 className="sticker-type" data-text={c.paid}>{c.paid}</h1>
        <p>
          {order?.first_name ? `${c.thanks(order.first_name)} ` : ""}
          {orderNumber ? <>{c.number} <strong dir="ltr">{orderNumber}</strong>. </> : null}
          {c.received(formatMoney(order ? Number(order.total) : Number(q.amount)))}
        </p>
        <div className="confirm-actions">
          {orderNumber && <Link className="btn btn-ghost" href={`/account/orders/${orderNumber}`}>{c.track}</Link>}
          <Link className="btn btn-primary" href="/shop">{c.keepShopping}</Link>
        </div>
        <OrderUpdates />
      </section>
    );
  }

  if (pending) {
    return (
      <section className="message-page">
        <h1>{c.processingTitle}</h1>
        <p>{orderNumber && <>{c.number} <strong dir="ltr">{orderNumber}</strong>. </>}{c.processing}</p>
        <Link className="btn btn-primary" href="/shop">{c.backShop}</Link>
      </section>
    );
  }

  // The shopper is back on our site after a failed attempt, so release the held pairs now.
  if (orderNumber && order?.status === "pending_payment") await paymentAbandon(orderNumber).catch(() => {});

  return (
    <section className="message-page">
      <h1>{c.failedTitle}</h1>
      <p>{c.failed}</p>
      <Link className="btn btn-primary" href="/checkout">{c.back}</Link>
    </section>
  );
}
