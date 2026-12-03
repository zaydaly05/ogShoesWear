import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/format";
import { ORDER_NUMBER, STATUS_HELP, formatDateTime, statusLabel } from "@/lib/orders";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

const STEPS = ["pending", "confirmed", "packed", "shipped", "delivered"];

export default async function OrderPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const user = await requireUser(`/account/orders/${number}`);
  if (!ORDER_NUMBER.test(number)) notFound();
  const supabase = await createClient();
  // Row level security only returns the shopper's own orders; the user_id filter says so explicitly.
  const { data: o } = await supabase.from("orders")
    .select("id, order_number, status, payment_method, subtotal, shipping_cost, discount_amount, total_amount, created_at, customer_name, customer_phone, shipping_address_snapshot, order_items(product_name_snapshot, size_color_snapshot, unit_price, quantity), shipments(carrier, tracking_number, shipped_at, delivered_at)")
    .eq("order_number", number).eq("user_id", user.id).maybeSingle();
  if (!o) notFound();
  const { data: events } = await supabase.from("order_events")
    .select("status, created_at").eq("order_id", o.id).eq("internal", false).not("status", "is", null).order("created_at");

  const addr = o.shipping_address_snapshot as { governorate: string; city: string; address: string };
  const ship = (o.shipments as { carrier: string | null; tracking_number: string | null }[])[0];
  const items = o.order_items as { product_name_snapshot: string; size_color_snapshot: string; unit_price: number; quantity: number }[];
  const reached = STEPS.indexOf(o.status === "pending_payment" ? "pending" : o.status);
  const ended = ["cancelled", "returned", "refunded"].includes(o.status);
  const when = (s: string) => events?.filter(e => e.status === s).at(-1)?.created_at;

  return (
    <div className="page account-page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <ol><li><Link href="/account">My account</Link></li><li aria-current="page">{o.order_number}</li></ol>
      </nav>
      <header className="page-head">
        <div>
          <h1>Order {o.order_number}</h1>
          <p className="lede">Placed {formatDateTime(o.created_at)}</p>
        </div>
        <span className="status-pill big" data-status={o.status}>{statusLabel(o.status)}</span>
      </header>
      <p className="notice">{STATUS_HELP[o.status] ?? ""}</p>

      {!ended && (
        <ol className="timeline" aria-label="Order progress">
          {STEPS.map((s, i) => (
            <li key={s} className={i <= reached ? "done" : ""} aria-current={i === reached ? "step" : undefined}>
              <strong>{s === "pending" ? "Placed" : statusLabel(s)}</strong>
              {when(s) && i <= reached && <span>{formatDateTime(when(s)!)}</span>}
            </li>
          ))}
        </ol>
      )}

      {ship && (ship.carrier || ship.tracking_number) && (
        <p className="panel">Courier: <strong>{ship.carrier ?? "Courier"}</strong>{ship.tracking_number && <>, tracking number <strong>{ship.tracking_number}</strong></>}</p>
      )}

      <div className="order-grid">
        <section className="panel" aria-labelledby="items-title">
          <h2 id="items-title">Items</h2>
          <ul className="item-list">
            {items.map((it, i) => (
              <li key={i}><span><strong>{it.product_name_snapshot}</strong><br />{it.size_color_snapshot}, qty {it.quantity}</span><span>{formatMoney(Number(it.unit_price) * it.quantity)}</span></li>
            ))}
          </ul>
          <dl className="totals">
            <div><dt>Subtotal</dt><dd>{formatMoney(Number(o.subtotal))}</dd></div>
            <div><dt>Delivery</dt><dd>{Number(o.shipping_cost) ? formatMoney(Number(o.shipping_cost)) : "Free"}</dd></div>
            {Number(o.discount_amount) > 0 && <div><dt>Discount</dt><dd>-{formatMoney(Number(o.discount_amount))}</dd></div>}
            <div className="grand"><dt>Total</dt><dd>{formatMoney(Number(o.total_amount))}</dd></div>
          </dl>
        </section>
        <section className="panel" aria-labelledby="deliver-title">
          <h2 id="deliver-title">Delivery</h2>
          <p>{o.customer_name}<br />{o.customer_phone}<br />{addr.address}<br />{addr.city}, {addr.governorate}</p>
          <h2>Payment</h2>
          <p>{o.payment_method === "card" ? "Card or wallet (Kashier)" : "Cash on delivery"}</p>
        </section>
      </div>
      <p className="fine-print">Questions about this order? Email us and include the order number.</p>
    </div>
  );
}
