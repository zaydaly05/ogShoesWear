import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/format";
import { STATUS_LABEL, formatDateTime, statusLabel } from "@/lib/orders";

export const metadata = { title: "Orders" };
const PAGE = 25;

type SP = { status?: string; method?: string; q?: string; from?: string; to?: string; page?: string };

export default async function AdminOrders({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  let query = supabase.from("orders")
    .select("order_number, status, payment_method, total_amount, created_at, customer_name, customer_phone, shipping_address_snapshot, refused", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.status && sp.status in STATUS_LABEL) query = query.eq("status", sp.status);
  if (sp.method === "cod" || sp.method === "card") query = query.eq("payment_method", sp.method);
  if (sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)) query = query.gte("created_at", `${sp.from}T00:00:00+02:00`);
  if (sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)) query = query.lte("created_at", `${sp.to}T23:59:59+02:00`);
  const q = (sp.q ?? "").trim().replace(/[^\p{L}\p{N} +\-]/gu, "").slice(0, 60);
  if (q) {
    const digits = q.replace(/\D/g, "");
    const ors = [`order_number.ilike.*${q.toUpperCase()}*`, `customer_name.ilike.*${q}*`];
    if (digits.length >= 4) ors.push(`customer_phone.ilike.*${digits.replace(/^20/, "0")}*`);
    query = query.or(ors.join(","));
  }
  const { data: orders, count, error } = await query;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  // How many parcels each phone on this page has refused, to flag risky cash orders.
  const phones = [...new Set((orders ?? []).map(o => o.customer_phone))];
  const { data: refusals } = phones.length
    ? await supabase.from("orders").select("customer_phone").eq("refused", true).in("customer_phone", phones)
    : { data: [] };
  const refusedBy = new Map<string, number>();
  for (const r of refusals ?? []) refusedBy.set(r.customer_phone, (refusedBy.get(r.customer_phone) ?? 0) + 1);
  const link = (p: number) => {
    const u = new URLSearchParams(Object.entries({ ...sp, page: String(p) }).filter(([, v]) => v) as [string, string][]);
    return `/admin/orders?${u}`;
  };

  return (
    <>
      <h1>Orders</h1>
      <form className="admin-filters" method="get">
        <label>Status
          <select name="status" defaultValue={sp.status ?? ""}>
            <option value="">All</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Payment
          <select name="method" defaultValue={sp.method ?? ""}>
            <option value="">All</option><option value="cod">Cash on delivery</option><option value="card">Card</option>
          </select>
        </label>
        <label>From<input type="date" name="from" defaultValue={sp.from} /></label>
        <label>To<input type="date" name="to" defaultValue={sp.to} /></label>
        <label className="grow">Search<input type="search" name="q" defaultValue={sp.q} placeholder="Order number, phone or name" /></label>
        <button className="btn btn-primary btn-small" type="submit">Filter</button>
        <Link className="btn btn-ghost btn-small" href="/admin/orders">Clear</Link>
      </form>
      {error && <p className="notice notice-error">Orders couldn&apos;t load. Refresh the page.</p>}
      <div className="page-head">
        <p className="result-count">{count ?? 0} {count === 1 ? "order" : "orders"}</p>
        <a className="btn btn-ghost btn-small" href={`/admin/orders/export?${new URLSearchParams(Object.entries({ status: sp.status, method: sp.method, from: sp.from, to: sp.to }).filter(([, v]) => v) as [string, string][])}`} download>
          Download spreadsheet
        </a>
      </div>
      {orders && orders.length > 0 ? (
        <ul className="order-list admin-orders">
          {orders.map(o => {
            const a = o.shipping_address_snapshot as { governorate?: string };
            const before = (refusedBy.get(o.customer_phone) ?? 0) - (o.refused ? 1 : 0);
            return (
              <li key={o.order_number}>
                <Link className="order-row" href={`/admin/orders/${o.order_number}`}>
                  <span className="order-no">{o.order_number}</span>
                  <span>{o.customer_name}{before > 0 && <span className="refused-tag" title={`Refused ${before} earlier ${before === 1 ? "order" : "orders"}`}>Refused {before}×</span>}<br /><small>{o.customer_phone}, {a.governorate}</small></span>
                  <span>{formatDateTime(o.created_at)}</span>
                  <span>{formatMoney(Number(o.total_amount))}<br /><small>{o.payment_method === "cod" ? "Cash" : "Card"}</small></span>
                  <span className="status-pill" data-status={o.status}>{statusLabel(o.status)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <p className="empty-note">No orders match these filters.</p>}
      {pages > 1 && (
        <nav className="pager" aria-label="Pages">
          {page > 1 && <Link className="btn btn-ghost btn-small" href={link(page - 1)}>Previous</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link className="btn btn-ghost btn-small" href={link(page + 1)}>Next</Link>}
        </nav>
      )}
    </>
  );
}
