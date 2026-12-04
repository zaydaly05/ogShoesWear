import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { ORDER_NUMBER } from "@/lib/orders";
import { getI18n } from "@/lib/i18n-server";
import OrderUpdates from "@/components/OrderUpdates";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.order, robots: { index: false } };
}

const STEPS = ["pending", "confirmed", "packed", "shipped", "delivered"];

export default async function OrderPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const user = await requireUser(`/account/orders/${number}`);
  const { t, money: formatMoney, dateTime: formatDateTime, status: statusLabel, gov, sep } = await getI18n();
  const op = t.orderPage;
  if (!ORDER_NUMBER.test(number)) notFound();
  const supabase = await createClient();
  // Row level security only returns the shopper's own orders; the user_id filter says so explicitly.
  const { data: o } = await supabase.from("orders")
    .select("id, order_number, status, payment_method, subtotal, shipping_cost, discount_amount, credit_amount, total_amount, created_at, customer_name, customer_phone, shipping_address_snapshot, order_items(product_name_snapshot, size_color_snapshot, unit_price, quantity, variant:product_variants(colorway:product_colorways(product:products(slug, status)))), shipments(carrier, tracking_number, shipped_at, delivered_at)")
    .eq("order_number", number).eq("user_id", user.id).maybeSingle();
  if (!o) notFound();
  const { data: events } = await supabase.from("order_events")
    .select("status, created_at").eq("order_id", o.id).eq("internal", false).not("status", "is", null).order("created_at");

  const addr = o.shipping_address_snapshot as { governorate: string; city: string; address: string };
  const ship = (o.shipments as { carrier: string | null; tracking_number: string | null }[])[0];
  const items = o.order_items as unknown as { product_name_snapshot: string; size_color_snapshot: string; unit_price: number; quantity: number;
    variant: { colorway: { product: { slug: string; status: string } | null } | null } | null }[];
  const reviewable = (it: typeof items[number]) => o.status === "delivered" && it.variant?.colorway?.product?.status === "active" ? it.variant.colorway.product.slug : null;
  const reached = STEPS.indexOf(o.status === "pending_payment" ? "pending" : o.status);
  const ended = ["cancelled", "returned", "refunded"].includes(o.status);
  const when = (s: string) => events?.filter(e => e.status === s).at(-1)?.created_at;

  return (
    <div className="page account-page">
      <nav className="crumbs" aria-label={t.product.breadcrumb}>
        <ol><li><Link href="/account">{t.meta.account}</Link></li><li aria-current="page" dir="ltr">{o.order_number}</li></ol>
      </nav>
      <header className="page-head">
        <div>
          <h1>{op.title("")}<span dir="ltr">{o.order_number}</span></h1>
          <p className="lede">{op.placedOn(formatDateTime(o.created_at))}</p>
        </div>
        <span className="status-pill big" data-status={o.status}>{statusLabel(o.status)}</span>
      </header>
      <p className="notice">{t.statusHelp[o.status] ?? ""}</p>
      {!ended && o.status !== "delivered" && <OrderUpdates />}

      {!ended && (
        <ol className="timeline" aria-label={op.progress}>
          {STEPS.map((s, i) => (
            <li key={s} className={i <= reached ? "done" : ""} aria-current={i === reached ? "step" : undefined}>
              <strong>{s === "pending" ? op.placed : statusLabel(s)}</strong>
              {when(s) && i <= reached && <span>{formatDateTime(when(s)!)}</span>}
            </li>
          ))}
        </ol>
      )}

      {ship && (ship.carrier || ship.tracking_number) && (
        <p className="panel">{op.courier}: <strong>{ship.carrier ?? op.courier}</strong>{ship.tracking_number && <>{sep}{op.tracking} <strong dir="ltr">{ship.tracking_number}</strong></>}</p>
      )}

      <div className="order-grid">
        <section className="panel" aria-labelledby="items-title">
          <h2 id="items-title">{op.items}</h2>
          <ul className="item-list">
            {items.map((it, i) => (
              <li key={i}><span><strong>{it.product_name_snapshot}</strong><br /><span dir="ltr">{it.size_color_snapshot}</span>{sep}{op.qty(it.quantity)}</span><span>{formatMoney(Number(it.unit_price) * it.quantity)}
                {reviewable(it) && <><br /><Link className="review-link" href={`/shoes/${reviewable(it)}#write-review`}>{t.reviews.fromOrder}</Link></>}</span></li>
            ))}
          </ul>
          <dl className="totals">
            <div><dt>{t.bag.subtotal}</dt><dd>{formatMoney(Number(o.subtotal))}</dd></div>
            <div><dt>{t.bag.delivery}</dt><dd>{Number(o.shipping_cost) ? formatMoney(Number(o.shipping_cost)) : t.bag.free}</dd></div>
            {Number(o.discount_amount) > 0 && <div><dt>{t.bag.discount}</dt><dd>-{formatMoney(Number(o.discount_amount))}</dd></div>}
            {Number(o.credit_amount) > 0 && <div><dt>{t.bag.creditLine("").trim()}</dt><dd>-{formatMoney(Number(o.credit_amount))}</dd></div>}
            <div className="grand"><dt>{t.bag.total}</dt><dd>{formatMoney(Number(o.total_amount))}</dd></div>
          </dl>
        </section>
        <section className="panel" aria-labelledby="deliver-title">
          <h2 id="deliver-title">{op.delivery}</h2>
          <p>{o.customer_name}<br /><span dir="ltr">{o.customer_phone}</span><br />{addr.address}<br />{addr.city}{sep}{gov(addr.governorate)}</p>
          <h2>{op.payment}</h2>
          <p>{o.payment_method === "card" ? op.card : op.cod}</p>
        </section>
      </div>
      <p className="fine-print">{op.questions}</p>
    </div>
  );
}
