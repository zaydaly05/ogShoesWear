import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/format";
import { formatDateTime } from "@/lib/orders";
import PromoForm from "@/components/admin/PromoForm";
import { setPromoActive } from "./actions";

export const metadata = { title: "Promo codes" };

interface Row {
  id: string; code: string; discount_type: string; value: number; min_spend: number; usage_limit: number | null;
  used_count: number; expires_at: string | null; is_active: boolean; once_per_customer: boolean;
}

const gives = (r: Row) =>
  r.discount_type === "percent" ? `${Number(r.value)}% off`
    : r.discount_type === "fixed" ? `${formatMoney(Number(r.value))} off`
    : r.discount_type === "free_shipping" ? "Free delivery" : r.discount_type;

function state(r: Row) {
  if (!r.is_active) return { label: "Off", key: "cancelled" };
  if (r.expires_at && new Date(r.expires_at) < new Date()) return { label: "Expired", key: "cancelled" };
  if (r.usage_limit !== null && r.used_count >= r.usage_limit) return { label: "Used up", key: "cancelled" };
  return { label: "Live", key: "delivered" };
}

export default async function AdminPromos() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("promotions")
    .select("id, code, discount_type, value, min_spend, usage_limit, used_count, expires_at, is_active, once_per_customer")
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as Row[];

  return (
    <>
      <h1>Promo codes</h1>
      <p className="fine-print">Customers type a code at checkout. The discount comes off the bag before delivery, and only one code works per order.</p>
      <PromoForm />
      {error && <p className="notice notice-error">Promo codes couldn&apos;t load. Refresh the page.</p>}
      {rows.length === 0 ? <p className="empty-note">No promo codes yet. Create one above, then share it on Instagram.</p> : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>Code</th><th>Gives</th><th>Minimum</th><th>Used</th><th>Ends</th><th>Status</th><th><span className="visually-hidden">Action</span></th></tr>
            </thead>
            <tbody>
              {rows.map(r => {
                const st = state(r);
                return (
                  <tr key={r.id}>
                    <td><strong>{r.code}</strong>{r.once_per_customer && <><br /><small>once per customer</small></>}</td>
                    <td>{gives(r)}</td>
                    <td>{Number(r.min_spend) > 0 ? formatMoney(Number(r.min_spend)) : "None"}</td>
                    <td>{r.used_count}{r.usage_limit !== null ? ` of ${r.usage_limit}` : ""}</td>
                    <td>{r.expires_at ? formatDateTime(r.expires_at) : "No end date"}</td>
                    <td><span className="status-pill" data-status={st.key}>{st.label}</span></td>
                    <td>
                      <form action={setPromoActive.bind(null, r.id, !r.is_active)}>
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
