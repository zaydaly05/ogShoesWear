import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/format";
import ColumnChart, { type Column } from "@/components/admin/ColumnChart";

export const metadata = { title: "Reports" };

interface Report {
  orders: number; gross: number; pairs: number; delivery: number; discounts: number;
  refusedOrders: number; refusedValue: number; refunds: number; cancelled: number; codOrders: number; codShipped: number;
  methods: { method: string; orders: number; value: number }[];
  days: { day: string; orders: number; value: number }[];
  products: { name: string; pairs: number; value: number; back: number; refused: number }[];
  sizes: { size: number; pairs: number }[];
  sellOuts: { name: string; colour: string; size: number; times: number; availableNow: number }[];
  promos: { code: string; orders: number; discount: number; value: number }[];
  governorates: { name: string; orders: number; value: number; refused: number }[];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const cairoToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const dayLabel = (s: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: "UTC" }).format(new Date(`${s}T00:00:00Z`));
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10}%` : "0%");
const n = (v: number) => Number(v).toLocaleString("en-US");

function range(sp: { range?: string; from?: string; to?: string }) {
  const today = cairoToday();
  const month = today.slice(0, 8) + "01";
  switch (sp.range) {
    case "7": return { key: "7", from: addDays(today, -6), to: today };
    case "90": return { key: "90", from: addDays(today, -89), to: today };
    case "month": return { key: "month", from: month, to: today };
    case "last-month": { const end = addDays(month, -1); return { key: "last-month", from: end.slice(0, 8) + "01", to: end }; }
    case "custom":
      if (sp.from && sp.to && DATE.test(sp.from) && DATE.test(sp.to) && sp.from <= sp.to) return { key: "custom", from: sp.from, to: sp.to };
  }
  return { key: "30", from: addDays(today, -29), to: today };
}

const RANGES: [string, string][] = [["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"], ["month", "This month"], ["last-month", "Last month"]];

export default async function Reports({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const r = range(sp);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_report", { p_from: r.from, p_to: r.to });
  const rep = data as Report | null;

  // Up to about three months, one column per day; longer ranges, one per month.
  let columns: Column[] = [];
  let byMonth = false;
  if (rep) {
    if (rep.days.length <= 92) {
      columns = rep.days.map(d => ({ key: d.day, label: dayLabel(d.day, { day: "numeric", month: rep.days.length > 31 ? "short" : undefined }),
        value: Number(d.value), detail: `${dayLabel(d.day, { weekday: "short", day: "numeric", month: "short" })}, ${d.orders} ${d.orders === 1 ? "order" : "orders"}` }));
    } else {
      byMonth = true;
      const m = new Map<string, { value: number; orders: number }>();
      for (const d of rep.days) {
        const k = d.day.slice(0, 7), cur = m.get(k) ?? { value: 0, orders: 0 };
        m.set(k, { value: cur.value + Number(d.value), orders: cur.orders + d.orders });
      }
      columns = [...m].map(([k, v]) => ({ key: k, label: dayLabel(`${k}-01`, { month: "short" }), value: v.value,
        detail: `${dayLabel(`${k}-01`, { month: "long", year: "numeric" })}, ${v.orders} ${v.orders === 1 ? "order" : "orders"}` }));
    }
  }
  const net = rep ? Number(rep.gross) - Number(rep.refusedValue) - Number(rep.refunds) : 0;
  const keptOrders = rep ? rep.orders - rep.refusedOrders : 0;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Reports</h1>
          <p className="lede">{dayLabel(r.from, { day: "numeric", month: "short", year: "numeric" })} to {dayLabel(r.to, { day: "numeric", month: "short", year: "numeric" })}, Cairo time. Unpaid card checkouts and cancelled orders are left out.</p>
        </div>
      </header>

      <div className="report-ranges">
        <nav aria-label="Date range" className="range-pills">
          {RANGES.map(([k, label]) => (
            <Link key={k} href={`/admin/reports?range=${k}`} aria-current={r.key === k ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
        <form method="get" className="admin-filters range-custom">
          <input type="hidden" name="range" value="custom" />
          <label>From<input type="date" name="from" defaultValue={r.from} required /></label>
          <label>To<input type="date" name="to" defaultValue={r.to} required /></label>
          <button className="btn btn-ghost btn-small">Show</button>
        </form>
      </div>

      {(error || !rep) ? (
        <p className="notice notice-error">{error?.message === "BAD_RANGE" ? "Choose a range of up to two years, with the start before the end." : "The report couldn't load. Refresh the page."}</p>
      ) : (
        <>
          <section className="stat-grid report-stats" aria-label="Totals">
            <div className="stat stat-hero">
              <span className="stat-label">Sales you kept</span>
              <strong className="stat-value">{formatMoney(net)}</strong>
              <span className="stat-note">{formatMoney(Number(rep.gross))} ordered, minus refused parcels and refunds</span>
            </div>
            <div className="stat"><span className="stat-label">Orders</span><strong className="stat-value">{n(rep.orders)}</strong>
              <span className="stat-note">{rep.cancelled > 0 ? `${rep.cancelled} cash ${rep.cancelled === 1 ? "order" : "orders"} cancelled` : "None cancelled"}</span></div>
            <div className="stat"><span className="stat-label">Pairs sold</span><strong className="stat-value">{n(rep.pairs)}</strong></div>
            <div className="stat"><span className="stat-label">Average order</span><strong className="stat-value">{formatMoney(keptOrders ? net / keptOrders : 0)}</strong>
              <span className="stat-note">Excluding refused parcels</span></div>
            <div className="stat"><span className="stat-label">Refused at the door</span><strong className="stat-value">{n(rep.refusedOrders)}</strong>
              <span className="stat-note">{pct(rep.refusedOrders, rep.codShipped)} of cash orders sent out, {formatMoney(Number(rep.refusedValue))}</span></div>
            <div className="stat"><span className="stat-label">Returns and refunds</span><strong className="stat-value">{formatMoney(Number(rep.refunds))}</strong></div>
            <div className="stat"><span className="stat-label">Promo discounts</span><strong className="stat-value">{formatMoney(Number(rep.discounts))}</strong></div>
            <div className="stat"><span className="stat-label">Delivery charged</span><strong className="stat-value">{formatMoney(Number(rep.delivery))}</strong>
              <span className="stat-note">{rep.methods.map(m => `${m.method === "cod" ? "Cash" : "Card"} ${m.orders}`).join(", ") || "No orders"}</span></div>
          </section>

          <section className="panel">
            <h2>Sales per {byMonth ? "month" : "day"}</h2>
            <p className="fine-print">Order totals, including delivery, by the day the order was placed.</p>
            {rep.orders === 0 ? <p className="empty-note">No orders in this range.</p>
              : <ColumnChart data={columns} unit="money" caption={`Sales per ${byMonth ? "month" : "day"}`} />}
          </section>

          <div className="report-grid">
            <section className="panel">
              <h2>Best sellers</h2>
              {rep.products.length === 0 ? <p className="empty-note">Nothing sold in this range.</p> : (
                <div className="report-scroll">
                  <table className="report-table">
                    <thead><tr><th scope="col">Shoe</th><th scope="col">Pairs</th><th scope="col">Sales</th><th scope="col">Came back</th></tr></thead>
                    <tbody>
                      {rep.products.map(p => (
                        <tr key={p.name}>
                          <th scope="row">{p.name}</th><td>{n(p.pairs)}</td><td>{formatMoney(Number(p.value))}</td>
                          <td>{p.back + p.refused > 0 ? `${pct(p.back + p.refused, p.pairs)}${p.refused ? ` (${p.refused} refused)` : ""}` : "None"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="fine-print">Came back: pairs returned, exchanged or refused at the door, out of pairs sold.</p>
            </section>
            <section className="panel">
              <h2>Pairs sold by size</h2>
              {rep.sizes.length === 0 ? <p className="empty-note">Nothing sold in this range.</p>
                : <ColumnChart data={rep.sizes.map(s => ({ key: String(s.size), label: String(Number(s.size)), value: Number(s.pairs), detail: `EU ${Number(s.size)}` }))} unit="pairs" caption="Pairs sold by size" />}
            </section>
          </div>

          <div className="report-grid">
            <section className="panel">
              <h2>Sizes that sold out</h2>
              {rep.sellOuts.length === 0 ? <p className="empty-note">No size sold out in this range.</p> : (
                <div className="report-scroll">
                  <table className="report-table">
                    <thead><tr><th scope="col">Shoe and size</th><th scope="col">Times</th><th scope="col">Now</th></tr></thead>
                    <tbody>
                      {rep.sellOuts.map(s => (
                        <tr key={`${s.name}-${s.colour}-${s.size}`}>
                          <th scope="row">{s.name}, {s.colour}, EU {Number(s.size)}</th><td>{s.times}</td>
                          <td>{s.availableNow > 0 ? `${s.availableNow} in stock` : <span className="out-word">Sold out</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="fine-print">Sizes that sell out more than once are worth ordering more of.</p>
            </section>
            <section className="panel">
              <h2>Promo codes</h2>
              {rep.promos.length === 0 ? <p className="empty-note">No orders used a promo code.</p> : (
                <div className="report-scroll">
                  <table className="report-table">
                    <thead><tr><th scope="col">Code</th><th scope="col">Orders</th><th scope="col">Discount given</th><th scope="col">Sales</th></tr></thead>
                    <tbody>
                      {rep.promos.map(p => (
                        <tr key={p.code}><th scope="row">{p.code}</th><td>{p.orders}</td><td>{formatMoney(Number(p.discount))}</td><td>{formatMoney(Number(p.value))}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <section className="panel">
            <h2>Where orders go</h2>
            {rep.governorates.length === 0 ? <p className="empty-note">No orders in this range.</p> : (
              <div className="report-scroll">
                <table className="report-table">
                  <thead><tr><th scope="col">Governorate</th><th scope="col">Orders</th><th scope="col">Sales</th><th scope="col">Refused</th></tr></thead>
                  <tbody>
                    {rep.governorates.map(g => (
                      <tr key={g.name}><th scope="row">{g.name}</th><td>{g.orders}</td><td>{formatMoney(Number(g.value))}</td><td>{g.refused ? pct(g.refused, g.orders) : "None"}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
