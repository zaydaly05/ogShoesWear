import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/format";

export const metadata = { title: "Overview" };

interface Overview {
  counts: Record<string, number> | null;
  new_cod: number; paid_card: number;
  sales: { today: number; today_count: number; week: number; week_count: number };
  cash: { today: number; week: number };
  low_stock: { product_id: string; name: string; color_name: string; size_eu: number; stock_qty: number; reserved_qty: number; available: number }[];
}

export default async function AdminHome() {
  const admin = await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_overview");
  if (error || !data) return <p className="notice notice-error">The overview couldn&apos;t load. Refresh the page.</p>;
  const o = data as Overview;
  const { count: reviewsWaiting } = await supabase.from("reviews").select("id", { count: "exact", head: true }).eq("is_approved", false).is("hidden_at", null);
  const c = o.counts ?? {};
  const todo = [
    { label: "New cash orders to confirm", n: o.new_cod, href: "/admin/orders?status=pending" },
    { label: "Paid card orders to pack", n: o.paid_card, href: "/admin/orders?status=confirmed&method=card" },
    { label: "Confirmed, waiting to pack", n: c.confirmed ?? 0, href: "/admin/orders?status=confirmed" },
    { label: "Packed, waiting for the courier", n: c.packed ?? 0, href: "/admin/orders?status=packed" },
    { label: "Out with the courier", n: c.shipped ?? 0, href: "/admin/orders?status=shipped" },
    { label: "Waiting for card payment", n: c.pending_payment ?? 0, href: "/admin/orders?status=pending_payment" },
    { label: "Reviews to approve", n: reviewsWaiting ?? 0, href: "/admin/reviews" }
  ];
  return (
    <>
      <h1>Hi {admin.name.split(" ")[0] || "there"}</h1>
      <section aria-labelledby="todo-title">
        <h2 id="todo-title">Needs your attention</h2>
        <ul className="stat-grid">
          {todo.map(t => (
            <li key={t.label}><Link href={t.href} className={`stat${t.n ? " hot" : ""}`}><strong>{t.n}</strong><span>{t.label}</span></Link></li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="sales-title">
        <h2 id="sales-title">Sales</h2>
        <ul className="stat-grid">
          <li className="stat"><strong>{formatMoney(Number(o.sales.today))}</strong><span>Ordered today ({o.sales.today_count} {o.sales.today_count === 1 ? "order" : "orders"})</span></li>
          <li className="stat"><strong>{formatMoney(Number(o.sales.week))}</strong><span>Ordered in the last 7 days ({o.sales.week_count})</span></li>
          <li className="stat"><strong>{formatMoney(Number(o.cash.today))}</strong><span>Money received today</span></li>
          <li className="stat"><strong>{formatMoney(Number(o.cash.week))}</strong><span>Money received in the last 7 days</span></li>
        </ul>
        <p className="fine-print">Ordered counts every order except cancelled, returned and unpaid card orders. Money received is card payments plus cash orders you marked as paid.</p>
      </section>
      <section aria-labelledby="low-title">
        <h2 id="low-title">Running low</h2>
        <p className="fine-print">After a delivery from your supplier, update every size at once with the <Link href="/admin/stock">stock sheet</Link>.</p>
        {o.low_stock.length === 0 ? <p className="empty-note">Every size has more than its low-stock level.</p> : (
          <div className="table-wrap">
            <table className="admin-table">
              <thead><tr><th scope="col">Shoe</th><th scope="col">Colour</th><th scope="col">EU</th><th scope="col">On shelf</th><th scope="col">In open orders</th><th scope="col">Available</th></tr></thead>
              <tbody>
                {o.low_stock.map(r => (
                  <tr key={`${r.product_id}-${r.color_name}-${r.size_eu}`}>
                    <td><Link href={`/admin/products/${r.product_id}`}>{r.name}</Link></td><td>{r.color_name}</td><td>{Number(r.size_eu)}</td>
                    <td>{r.stock_qty}</td><td>{r.reserved_qty}</td><td><strong className={r.available === 0 ? "text-bad" : "text-warn"}>{r.available}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
