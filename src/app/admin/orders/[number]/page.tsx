import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/format";
import { ORDER_NUMBER, formatDateTime, statusLabel } from "@/lib/orders";
import OrderActions from "@/components/admin/OrderActions";
import CustomerFlag from "@/components/admin/CustomerFlag";
import ReturnForm, { type ExchangeOption, type ReturnItem } from "@/components/admin/ReturnForm";

export const metadata = { title: "Order" };

interface Item {
  id: string; variant_id: string | null; product_name_snapshot: string; size_color_snapshot: string; sku_snapshot: string; unit_price: number; quantity: number;
  returns: { id: string; type: "return" | "exchange"; reason: string; status: string; refund_amount: number | null; restocked: boolean; quantity: number; note: string | null; created_at: string;
    exchange: { size_eu: number; colorway: { color_name: string; product: { name: string } | null } | null } | null }[];
}

export default async function AdminOrder({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  if (!ORDER_NUMBER.test(number)) notFound();
  const supabase = await createClient();
  const { data: o } = await supabase.from("orders")
    .select("id, order_number, status, refused, payment_method, subtotal, shipping_cost, discount_amount, total_amount, created_at, customer_name, customer_phone, customer_email, shipping_address_snapshot, notes, user_id, order_items(id, variant_id, product_name_snapshot, size_color_snapshot, sku_snapshot, unit_price, quantity, returns(id, type, reason, status, refund_amount, restocked, quantity, note, created_at, exchange:product_variants(size_eu, colorway:product_colorways(color_name, product:products(name))))), shipments(carrier, tracking_number, shipped_at, delivered_at), payments(provider, status, amount, paid_at, gateway_txn_id)")
    .eq("order_number", number).maybeSingle();
  if (!o) notFound();
  const { data: events } = await supabase.from("order_events").select("status, note, internal, created_at").eq("order_id", o.id).order("created_at");

  const addr = o.shipping_address_snapshot as { governorate: string; city: string; address: string };
  const items = o.order_items as unknown as Item[];
  const payments = o.payments as { provider: string; status: string; amount: number; paid_at: string | null; gateway_txn_id: string | null }[];
  const ship = (o.shipments as { carrier: string | null; tracking_number: string | null; delivered_at: string | null }[])[0];
  const codPaid = payments.some(p => p.provider === "cod" && p.status === "paid");
  const paidByCard = payments.some(p => p.provider === "kashier" && p.status === "paid");
  const phoneIntl = o.customer_phone.replace(/^0/, "20");

  // Earlier parcels this customer refused at the door (same phone, or same account).
  const [{ data: refusedBefore }, { data: flag }] = await Promise.all([
    supabase.from("orders").select("order_number, created_at").eq("refused", true).neq("id", o.id)
      .or(o.user_id ? `customer_phone.eq.${o.customer_phone},user_id.eq.${o.user_id}` : `customer_phone.eq.${o.customer_phone}`)
      .order("created_at", { ascending: false }).limit(10),
    supabase.from("customer_flags").select("require_card, note").eq("customer_phone", o.customer_phone).maybeSingle()
  ]);

  // Returns and exchanges: what's come back so far, and what can still come back.
  const returns = items.flatMap(it => it.returns.map(r => ({ ...r, item: it })))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const returnItems: ReturnItem[] = [];
  let options: ExchangeOption[] = [];
  if (o.status === "delivered") {
    const variantIds = items.map(i => i.variant_id).filter((v): v is string => Boolean(v));
    const { data: owners } = variantIds.length
      ? await supabase.from("product_variants").select("id, colorway:product_colorways(product_id)").in("id", variantIds)
      : { data: [] };
    const productOf = new Map((owners ?? []).map(v => [v.id as string, (v.colorway as unknown as { product_id: string } | null)?.product_id ?? null]));
    for (const it of items) {
      const back = it.returns.filter(r => r.status !== "rejected").reduce((n, r) => n + r.quantity, 0);
      returnItems.push({ id: it.id, label: `${it.product_name_snapshot}, ${it.size_color_snapshot}`, unitPrice: Number(it.unit_price),
        remaining: it.quantity - back, productId: it.variant_id ? productOf.get(it.variant_id) ?? null : null });
    }
    const productIds = [...new Set([...productOf.values()].filter((v): v is string => Boolean(v)))];
    if (productIds.length) {
      const { data: vs } = await supabase.from("product_variants")
        .select("id, size_eu, stock_qty, reserved_qty, colorway:product_colorways!inner(color_name, sort_order, is_active, product_id)")
        .in("colorway.product_id", productIds);
      options = ((vs ?? []) as unknown as { id: string; size_eu: number; stock_qty: number; reserved_qty: number; colorway: { color_name: string; sort_order: number; is_active: boolean; product_id: string } }[])
        .filter(v => v.colorway.is_active)
        .sort((a, b) => a.colorway.sort_order - b.colorway.sort_order || Number(a.size_eu) - Number(b.size_eu))
        .map(v => ({ id: v.id, productId: v.colorway.product_id, label: `${v.colorway.color_name}, EU ${Number(v.size_eu)}`, available: Math.max(0, v.stock_qty - v.reserved_qty) }));
    }
  }
  const daysSinceDelivery = ship?.delivered_at ? Math.floor((Date.now() - new Date(ship.delivered_at).getTime()) / 86_400_000) : null;

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb"><ol><li><Link href="/admin/orders">Orders</Link></li><li aria-current="page">{o.order_number}</li></ol></nav>
      <header className="page-head">
        <div>
          <h1>{o.order_number}</h1>
          <p className="lede">{formatDateTime(o.created_at)}, {o.payment_method === "cod" ? "cash on delivery" : "card"}{o.user_id ? ", signed-in customer" : ", guest"}</p>
        </div>
        <div className="page-head-actions">
          <Link className="btn btn-ghost btn-small" href={`/admin/orders/${o.order_number}/slip`}>Packing slip</Link>
          <span className="status-pill big" data-status={o.status}>{statusLabel(o.status)}</span>
        </div>
      </header>
      <div className="order-grid">
        <div>
          <section className="panel">
            <h2>Customer</h2>
            <p><strong>{o.customer_name}</strong><br />
              <a href={`tel:${o.customer_phone}`}>{o.customer_phone}</a> · <a href={`https://wa.me/${phoneIntl}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              {o.customer_email && <><br /><a href={`mailto:${o.customer_email}`}>{o.customer_email}</a></>}</p>
            <p>{addr.address}<br />{addr.city}, {addr.governorate}</p>
            {o.refused && <p className="notice notice-error">This order was refused at the door.</p>}
            {(refusedBefore?.length ?? 0) > 0 && (
              <p className="notice notice-error">
                Refused {refusedBefore!.length} earlier {refusedBefore!.length === 1 ? "order" : "orders"}:{" "}
                {refusedBefore!.map((r, i) => <span key={r.order_number}>{i > 0 && ", "}<Link href={`/admin/orders/${r.order_number}`}>{r.order_number}</Link></span>)}.
                {o.payment_method === "cod" && !flag?.require_card && " Call to confirm before shipping, or switch this customer to card only."}
              </p>
            )}
            {flag?.require_card && <p className="notice">Card payment only{flag.note ? `: ${flag.note}` : "."}</p>}
            <details className="flag-details" open={(refusedBefore?.length ?? 0) > 0 || o.refused ? true : undefined}>
              <summary>Cash on delivery for this customer</summary>
              <CustomerFlag number={o.order_number} phone={o.customer_phone} requireCard={Boolean(flag?.require_card)} note={flag?.note ?? null} />
            </details>
            {o.notes && <><h3>Notes</h3><p className="pre">{o.notes}</p></>}
          </section>
          <section className="panel">
            <h2>Items</h2>
            <ul className="item-list">
              {items.map((it, i) => (
                <li key={i}><span><strong>{it.quantity} × {it.product_name_snapshot}</strong><br />{it.size_color_snapshot}<br /><small>{it.sku_snapshot}</small></span><span>{formatMoney(Number(it.unit_price) * it.quantity)}</span></li>
              ))}
            </ul>
            <dl className="totals">
              <div><dt>Subtotal</dt><dd>{formatMoney(Number(o.subtotal))}</dd></div>
              <div><dt>Delivery</dt><dd>{Number(o.shipping_cost) ? formatMoney(Number(o.shipping_cost)) : "Free"}</dd></div>
              {Number(o.discount_amount) > 0 && <div><dt>Discount</dt><dd>-{formatMoney(Number(o.discount_amount))}</dd></div>}
              <div className="grand"><dt>Total</dt><dd>{formatMoney(Number(o.total_amount))}</dd></div>
            </dl>
          </section>
          <section className="panel">
            <h2>Payment</h2>
            {payments.length === 0 ? <p>{o.payment_method === "cod" ? "Not paid yet. Collect cash on delivery." : "No payment recorded yet."}</p> : (
              <ul className="item-list">
                {payments.map((p, i) => (
                  <li key={i}><span>{p.provider === "cod" ? "Cash" : "Kashier"}, {p.status}{p.paid_at && `, ${formatDateTime(p.paid_at)}`}<br /><small>{p.gateway_txn_id}</small></span><span>{formatMoney(Number(p.amount))}</span></li>
                ))}
              </ul>
            )}
            {ship && (ship.carrier || ship.tracking_number) && <p>Courier: {ship.carrier ?? "not set"}, tracking {ship.tracking_number ?? "not set"}</p>}
          </section>
        </div>
        <div>
          <section className="panel">
            <h2>Next step</h2>
            <OrderActions number={o.order_number} status={o.status} method={o.payment_method} codPaid={codPaid} paidByCard={paidByCard} />
          </section>
          {(returns.length > 0 || o.status === "delivered") && (
            <section className="panel">
              <h2>Returns and exchanges</h2>
              {returns.length > 0 && (
                <ul className="return-list">
                  {returns.map(r => (
                    <li key={r.id}>
                      <strong>{r.quantity} × {r.item.product_name_snapshot}</strong>, {r.item.size_color_snapshot}<br />
                      {r.type === "exchange" && r.exchange
                        ? <>Exchanged for {r.exchange.colorway?.product?.name}, {r.exchange.colorway?.color_name}, EU {Number(r.exchange.size_eu)}</>
                        : <>Returned{r.refund_amount ? <>, refunded {formatMoney(Number(r.refund_amount))}</> : ", no refund"}</>}
                      <br /><small>{formatDateTime(r.created_at)}. {r.reason}. {r.restocked ? "Put back on sale." : "Not put back on sale."}{r.note ? ` ${r.note}` : ""}</small>
                    </li>
                  ))}
                </ul>
              )}
              {o.status === "delivered" && (
                <>
                  {daysSinceDelivery !== null && daysSinceDelivery > 14 && (
                    <p className="notice">Delivered {daysSinceDelivery} days ago, outside your 14-day returns window. You can still log a return if you agree to take it.</p>
                  )}
                  <ReturnForm number={o.order_number} items={returnItems} options={options} paidByCard={paidByCard} />
                </>
              )}
            </section>
          )}
          <section className="panel">
            <h2>History</h2>
            <ol className="history">
              {(events ?? []).map((e, i) => (
                <li key={i} className={e.internal ? "internal" : ""}>
                  <span>{formatDateTime(e.created_at)}</span>
                  <span>{e.status ? statusLabel(e.status) : <>Note: <span className="pre">{e.note}</span></>}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
