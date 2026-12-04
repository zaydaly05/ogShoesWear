import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/format";
import { ORDER_NUMBER, formatDate } from "@/lib/orders";
import { STORE, SITE_URL } from "@/lib/config";
import PrintButton from "@/components/admin/PrintButton";

export const metadata = { title: "Packing slip" };

/** A one-page slip to put in the box: who it's for, what's inside, and what the courier collects. */
export default async function PackingSlip({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  if (!ORDER_NUMBER.test(number)) notFound();
  const supabase = await createClient();
  const { data: o } = await supabase.from("orders")
    .select("order_number, status, payment_method, subtotal, shipping_cost, discount_amount, credit_amount, total_amount, created_at, customer_name, customer_phone, shipping_address_snapshot, notes, order_items(product_name_snapshot, size_color_snapshot, sku_snapshot, unit_price, quantity), payments(provider, status)")
    .eq("order_number", number).maybeSingle();
  if (!o) notFound();

  const addr = o.shipping_address_snapshot as { governorate: string; city: string; address: string };
  const items = o.order_items as { product_name_snapshot: string; size_color_snapshot: string; sku_snapshot: string; unit_price: number; quantity: number }[];
  const paid = (o.payments as { provider: string; status: string }[]).some(p => p.status === "paid");
  const collect = o.payment_method === "cod" && !paid ? Number(o.total_amount) : 0;
  const pairs = items.reduce((n, it) => n + it.quantity, 0);
  const site = SITE_URL.replace(/^https?:\/\//, "");

  return (
    <>
      <div className="slip-tools no-print">
        <Link className="btn btn-ghost" href={`/admin/orders/${o.order_number}`}>Back to order</Link>
        <PrintButton label="Print slip" />
      </div>
      <article className="slip">
        <header className="slip-head">
          <div className="slip-brand">
            <Image src="/assets/logo-400.png" alt="" width={64} height={59} />
            <div><strong>{STORE.name}</strong><br />{site}</div>
          </div>
          <div className="slip-no">
            <span>Order</span>
            <strong>{o.order_number}</strong>
            <span>{formatDate(o.created_at)}</span>
          </div>
        </header>

        <section className="slip-to">
          <h2>Deliver to</h2>
          <p className="slip-name">{o.customer_name}</p>
          <p className="slip-phone" dir="ltr">{o.customer_phone}</p>
          <p>{addr.address}<br />{addr.city}, {addr.governorate}</p>
          {o.notes && <p className="slip-notes"><strong>Note:</strong> {o.notes}</p>}
        </section>

        <section className={`slip-collect${collect ? "" : " paid"}`}>
          {collect ? <>Courier collects <strong>{formatMoney(collect)}</strong> in cash</> : <>Paid. <strong>Collect nothing</strong></>}
        </section>

        <table className="slip-items">
          <thead><tr><th scope="col">Packed</th><th scope="col">Qty</th><th scope="col">Shoe</th><th scope="col">Colour and size</th><th scope="col">SKU</th><th scope="col" className="num">Price</th></tr></thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={i}>
                <td><span className="slip-box" aria-hidden="true" /></td>
                <td>{it.quantity}</td>
                <td><strong>{it.product_name_snapshot}</strong></td>
                <td>{it.size_color_snapshot}</td>
                <td className="sku">{it.sku_snapshot}</td>
                <td className="num">{formatMoney(Number(it.unit_price) * it.quantity)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={5}>{pairs} {pairs === 1 ? "pair" : "pairs"}. Subtotal</td><td className="num">{formatMoney(Number(o.subtotal))}</td></tr>
            <tr><td colSpan={5}>Delivery</td><td className="num">{Number(o.shipping_cost) ? formatMoney(Number(o.shipping_cost)) : "Free"}</td></tr>
            {Number(o.discount_amount) > 0 && <tr><td colSpan={5}>Discount</td><td className="num">-{formatMoney(Number(o.discount_amount))}</td></tr>}
            {Number(o.credit_amount) > 0 && <tr><td colSpan={5}>Store credit</td><td className="num">-{formatMoney(Number(o.credit_amount))}</td></tr>}
            <tr className="grand"><td colSpan={5}>Total</td><td className="num">{formatMoney(Number(o.total_amount))}</td></tr>
          </tfoot>
        </table>

        <footer className="slip-foot">
          <p><strong>Thank you for shopping with OG.</strong> Not the right fit? Return unworn shoes in their box within 14 days for a free exchange or refund: email {STORE.email} with your order number.</p>
          <p lang="ar" dir="rtl"><strong>شكرًا لتسوّقك من OG.</strong> المقاس مش مظبوط؟ رجّع الحذاء غير المستعمل في علبته خلال 14 يومًا واستبدله أو استرد فلوسك مجانًا: ابعت على {STORE.email} برقم الطلب.</p>
        </footer>
      </article>
    </>
  );
}
