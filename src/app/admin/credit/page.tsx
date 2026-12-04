import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/format";
import { formatDateTime } from "@/lib/orders";
import { i18n } from "@/lib/i18n";
import GiftCardForm from "@/components/admin/GiftCardForm";
import { creditMessage, looksArabic, waLink } from "@/lib/whatsapp";
import { setCreditActive } from "./actions";

export const metadata = { title: "Store credit" };

interface Row {
  id: string; code: string; kind: "gift" | "refund"; initial_amount: number; balance: number; customer_phone: string | null;
  note: string | null; expires_at: string | null; is_active: boolean; created_at: string;
  order: { order_number: string; customer_name: string } | null;
  profile: { full_name: string | null } | null;
}

function state(r: Row) {
  if (!r.is_active) return { label: "Off", key: "cancelled" };
  if (r.expires_at && new Date(r.expires_at) <= new Date()) return { label: "Expired", key: "cancelled" };
  if (Number(r.balance) <= 0) return { label: "Spent", key: "returned" };
  return { label: "Usable", key: "delivered" };
}

export default async function AdminCredit() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("store_credits")
    .select("id, code, kind, initial_amount, balance, customer_phone, note, expires_at, is_active, created_at, order:orders(order_number, customer_name), profile:profiles(full_name)")
    .order("created_at", { ascending: false }).limit(300);
  const rows = (data ?? []) as unknown as Row[];
  const open = rows.filter(r => state(r).key === "delivered").reduce((n, r) => n + Number(r.balance), 0);

  return (
    <>
      <h1>Store credit and gift cards</h1>
      <p className="fine-print">
        Customers type a code at checkout under &quot;Gift card or store credit&quot;. It pays for shoes and delivery, and works alongside a promo code.
        Refund credit is made when you log a return on an order and choose &quot;Store credit code&quot;. If an order paid with credit is cancelled or refused, the credit goes back on the code.
      </p>
      <GiftCardForm />
      {error && <p className="notice notice-error">Store credit couldn&apos;t load. Refresh the page.</p>}
      {rows.length > 0 && <p className="fine-print">{formatMoney(open)} is still unspent on usable codes.</p>}
      {rows.length === 0 ? <p className="empty-note">No codes yet. Create a gift card above, or refund a return as store credit.</p> : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>Code</th><th>For</th><th>Left</th><th>Ends</th><th>Status</th><th><span className="visually-hidden">Actions</span></th></tr>
            </thead>
            <tbody>
              {rows.map(r => {
                const st = state(r);
                const name = r.profile?.full_name || r.order?.customer_name || null;
                const ar = looksArabic(name);
                const text = creditMessage({ name, code: r.code, amount: Number(r.balance), gift: r.kind === "gift",
                  expires: r.expires_at ? i18n(ar ? "ar" : "en").date(r.expires_at) : null }, ar);
                return (
                  <tr key={r.id}>
                    <td><strong>{r.code}</strong><br /><small>{r.kind === "gift" ? "Gift card" : "Refund"}, {formatDateTime(r.created_at)}</small></td>
                    <td>
                      {name ?? (r.customer_phone ? "" : "Anyone with the code")}
                      {r.customer_phone && <>{name && <br />}<small>{r.customer_phone}</small></>}
                      {r.order && <><br /><small>From <Link href={`/admin/orders/${r.order.order_number}`}>{r.order.order_number}</Link></small></>}
                      {r.note && <><br /><small>{r.note}</small></>}
                    </td>
                    <td>{formatMoney(Number(r.balance))}<br /><small>of {formatMoney(Number(r.initial_amount))}</small></td>
                    <td>{r.expires_at ? formatDateTime(r.expires_at) : "No end date"}</td>
                    <td><span className="status-pill" data-status={st.key}>{st.label}</span></td>
                    <td className="row-actions">
                      {st.key === "delivered" && (
                        <a className="btn btn-ghost btn-small" target="_blank" rel="noopener noreferrer"
                          href={r.customer_phone ? waLink(r.customer_phone, text) : `https://wa.me/?text=${encodeURIComponent(text)}`}>WhatsApp</a>
                      )}
                      <form action={setCreditActive.bind(null, r.id, !r.is_active)}>
                        <button className="btn btn-ghost btn-small" type="submit">{r.is_active ? "Switch off" : "Switch on"}</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
