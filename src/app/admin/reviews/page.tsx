import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import Stars from "@/components/Stars";
import { moderateReview } from "./actions";

export const metadata = { title: "Reviews" };

const FIT: Record<string, string> = { runs_small: "Runs small", true_to_size: "True to size", runs_large: "Runs large" };
const TABS: [string, string][] = [["waiting", "Waiting"], ["live", "Live"], ["hidden", "Not published"]];
const when = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "short", year: "numeric" });

interface Row {
  id: string; rating: number; fit_feedback: string | null; comment: string | null; display_name: string | null; locale: string;
  admin_response: string | null; created_at: string; updated_at: string; is_approved: boolean; hidden_at: string | null;
  product: { name: string; slug: string } | null;
  order_item: { order: { order_number: string } | null } | null;
}

export default async function Reviews({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const show = (await searchParams).show;
  const tab = TABS.some(([k]) => k === show) ? show! : "waiting";
  const supabase = await createClient();
  let q = supabase.from("reviews")
    .select("id, rating, fit_feedback, comment, display_name, locale, admin_response, created_at, updated_at, is_approved, hidden_at, product:products(name, slug), order_item:order_items(order:orders(order_number))")
    .order("updated_at", { ascending: tab === "waiting" }).limit(200);
  q = tab === "live" ? q.eq("is_approved", true) : tab === "hidden" ? q.not("hidden_at", "is", null) : q.eq("is_approved", false).is("hidden_at", null);
  const { data, error } = await q;
  const rows = (data ?? []) as unknown as Row[];
  const { count: waiting } = await supabase.from("reviews").select("id", { count: "exact", head: true }).eq("is_approved", false).is("hidden_at", null);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Reviews</h1>
          <p className="lede">Only customers whose order of a shoe was delivered can review it. A review shows on the shoe page, and its stars in Google, once you approve it. An edited review comes back here.</p>
        </div>
      </header>
      <nav aria-label="Which reviews" className="range-pills">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/admin/reviews?show=${k}`} aria-current={tab === k ? "page" : undefined}>{label}{k === "waiting" && waiting ? ` (${waiting})` : ""}</Link>
        ))}
      </nav>
      {error ? <p className="notice notice-error">Reviews couldn&apos;t load. Refresh the page.</p>
        : rows.length === 0 ? <p className="empty-note admin-empty">{tab === "waiting" ? "Nothing waiting. New reviews show up here." : "No reviews here."}</p> : (
        <ul className="admin-reviews">
          {rows.map(r => (
            <li key={r.id} className="panel">
              <div className="admin-review-head">
                <div>
                  <h2><Link href={`/shoes/${r.product?.slug}#reviews`}>{r.product?.name ?? "Shoe"}</Link></h2>
                  <p className="fine-print">
                    {r.display_name ?? "No name"}, {when.format(new Date(r.updated_at))}
                    {r.updated_at.slice(0, 16) !== r.created_at.slice(0, 16) ? " (edited)" : ""}
                    {r.order_item?.order && <>, order <Link href={`/admin/orders/${r.order_item.order.order_number}`}>{r.order_item.order.order_number}</Link></>}
                    {r.locale === "ar" ? ", in Arabic" : ""}
                  </p>
                </div>
                <p className="admin-review-stars"><Stars value={r.rating} size={18} /> <strong>{r.rating}/5</strong>{r.fit_feedback && <span className="review-fit">{FIT[r.fit_feedback]}</span>}</p>
              </div>
              {r.comment ? <p className="review-body" dir="auto">{r.comment}</p> : <p className="fine-print">Stars only, no written review.</p>}
              <div className="admin-review-actions">
                {!r.is_approved && (
                  <form action={moderateReview}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="action" value="approve" />
                    <button className="btn btn-primary btn-small">Approve</button></form>
                )}
                {(r.is_approved || !r.hidden_at) && (
                  <form action={moderateReview}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="action" value="hide" />
                    <button className="btn btn-ghost btn-small">{r.is_approved ? "Take down" : "Don't publish"}</button></form>
                )}
              </div>
              <details className="admin-review-reply">
                <summary>{r.admin_response ? "Edit your public reply" : "Reply publicly"}</summary>
                <form action={moderateReview} className="field">
                  <input type="hidden" name="id" value={r.id} /><input type="hidden" name="action" value="reply" />
                  <label htmlFor={`reply-${r.id}`}>Shown under the review as &quot;Reply from OG&quot;. Leave empty to remove it.</label>
                  <textarea id={`reply-${r.id}`} name="response" rows={2} maxLength={500} defaultValue={r.admin_response ?? ""} dir="auto" />
                  <button className="btn btn-ghost btn-small">Save reply</button>
                </form>
              </details>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
