import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/format";
import { formatDate, statusLabel } from "@/lib/orders";
import ProfileForm from "@/components/account/ProfileForm";
import SavedShoes from "@/components/account/SavedShoes";
import { signOut } from "./actions";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

export default async function AccountPage() {
  const user = await requireUser("/account");
  const supabase = await createClient();
  const { data: orders } = await supabase.from("orders")
    .select("order_number, status, total_amount, created_at, payment_method, order_items(quantity)")
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);

  return (
    <div className="page account-page">
      <header className="page-head">
        <div>
          <h1>Hi{user.name ? `, ${user.name.split(" ")[0]}` : ""}</h1>
          <p className="lede">Signed in as {user.email}</p>
        </div>
        <div className="page-head-actions">
          {user.isAdmin && <Link className="btn btn-ghost btn-small" href="/admin">Open admin</Link>}
          <form action={signOut}><button className="btn btn-ghost btn-small" type="submit">Sign out</button></form>
        </div>
      </header>

      <section className="panel" aria-labelledby="orders-title">
        <h2 id="orders-title">Your orders</h2>
        {orders && orders.length > 0 ? (
          <ul className="order-list">
            {orders.map(o => {
              const pairs = (o.order_items as { quantity: number }[]).reduce((s, i) => s + i.quantity, 0);
              return (
                <li key={o.order_number}>
                  <Link href={`/account/orders/${o.order_number}`} className="order-row">
                    <span className="order-no">{o.order_number}</span>
                    <span>{formatDate(o.created_at)}</span>
                    <span>{pairs} {pairs === 1 ? "pair" : "pairs"}, {formatMoney(Number(o.total_amount))}</span>
                    <span className="status-pill" data-status={o.status}>{statusLabel(o.status)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="empty-note">No orders yet. Orders you place while signed in show up here. <Link href="/shop">Start shopping</Link></p>
        )}
      </section>

      <section className="panel" aria-labelledby="saved-title">
        <h2 id="saved-title">Saved shoes</h2>
        <SavedShoes />
      </section>

      <section className="panel" aria-labelledby="details-title">
        <h2 id="details-title">Your details</h2>
        <p className="fine-print">We use these to fill in checkout for you.</p>
        <ProfileForm name={user.name} phone={user.phone} size={user.defaultSize} />
      </section>
    </div>
  );
}
