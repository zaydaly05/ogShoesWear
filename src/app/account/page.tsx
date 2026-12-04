import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n-server";
import ProfileForm from "@/components/account/ProfileForm";
import SavedShoes from "@/components/account/SavedShoes";
import { signOut } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.account, robots: { index: false } };
}

export default async function AccountPage() {
  const user = await requireUser("/account");
  const { t, money, date, status, sep } = await getI18n();
  const a = t.account;
  const supabase = await createClient();
  const { data: orders } = await supabase.from("orders")
    .select("order_number, status, total_amount, created_at, payment_method, order_items(quantity)")
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
  const { data: creditRows } = await supabase.from("store_credits")
    .select("code, kind, initial_amount, balance, expires_at")
    .eq("user_id", user.id).eq("is_active", true).gt("balance", 0).order("created_at");
  const credits = (creditRows ?? []).filter(c => !c.expires_at || new Date(c.expires_at) > new Date());

  return (
    <div className="page account-page">
      <header className="page-head">
        <div>
          <h1>{a.hi(user.name.split(" ")[0])}</h1>
          <p className="lede">{a.signedInAs(user.email)}</p>
        </div>
        <div className="page-head-actions">
          {user.isAdmin && <Link className="btn btn-ghost btn-small" href="/admin">{a.openAdmin}</Link>}
          <form action={signOut}><button className="btn btn-ghost btn-small" type="submit">{a.signOut}</button></form>
        </div>
      </header>

      <section className="panel" aria-labelledby="orders-title">
        <h2 id="orders-title">{a.orders}</h2>
        {orders && orders.length > 0 ? (
          <ul className="order-list">
            {orders.map(o => {
              const pairs = (o.order_items as { quantity: number }[]).reduce((s, i) => s + i.quantity, 0);
              return (
                <li key={o.order_number}>
                  <Link href={`/account/orders/${o.order_number}`} className="order-row">
                    <span className="order-no" dir="ltr">{o.order_number}</span>
                    <span>{date(o.created_at)}</span>
                    <span>{a.pairs(pairs)}{sep}{money(Number(o.total_amount))}</span>
                    <span className="status-pill" data-status={o.status}>{status(o.status)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="empty-note">{a.noOrders} <Link href="/shop">{a.startShopping}</Link></p>
        )}
      </section>

      {credits.length > 0 && (
        <section className="panel" aria-labelledby="credit-title">
          <h2 id="credit-title">{a.credit}</h2>
          <ul className="credit-list">
            {credits.map(c => (
              <li key={c.code}>
                <strong className="credit-code" dir="ltr">{c.code}</strong>
                <span>{a.creditKind(c.kind === "gift")}{sep}{a.creditLeft(money(Number(c.balance)), money(Number(c.initial_amount)))}
                  {c.expires_at && <>{sep}{a.creditUntil(date(c.expires_at))}</>}</span>
              </li>
            ))}
          </ul>
          <p className="fine-print">{a.creditHow}</p>
        </section>
      )}

      <section className="panel" aria-labelledby="saved-title">
        <h2 id="saved-title">{a.saved}</h2>
        <SavedShoes />
      </section>

      <section className="panel" aria-labelledby="details-title">
        <h2 id="details-title">{a.details}</h2>
        <p className="fine-print">{a.detailsNote}</p>
        <ProfileForm name={user.name} phone={user.phone} size={user.defaultSize} />
      </section>
    </div>
  );
}
