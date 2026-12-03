import type { Metadata } from "next";
import Link from "next/link";
import ClearCart from "@/components/ClearCart";
import { getStripe } from "@/lib/stripe";

export const metadata: Metadata = { title: "Order confirmed", robots: { index: false } };
export const dynamic = "force-dynamic";

function money(amount: number | null, currency: string | null) {
  if (amount == null || !currency) return "";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(amount / 100);
}

export default async function SuccessPage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  const stripe = getStripe();

  if (!stripe || !session_id || !/^cs_[A-Za-z0-9_]+$/.test(session_id)) {
    return (
      <section className="message-page">
        <h1>We couldn&apos;t find that order</h1>
        <p>If you just paid, check your email for a receipt from Stripe, or contact us with your email address.</p>
        <Link className="btn btn-primary" href="/">Back to the shop</Link>
      </section>
    );
  }

  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(session_id, { expand: ["line_items"] });
  } catch {
    return (
      <section className="message-page">
        <h1>We couldn&apos;t load your order</h1>
        <p>Your payment may still have gone through. Check your email for a receipt from Stripe before trying again.</p>
        <Link className="btn btn-primary" href="/">Back to the shop</Link>
      </section>
    );
  }

  const paid = session.payment_status === "paid" || session.payment_status === "no_payment_required";
  const name = session.customer_details?.name?.split(" ")[0];
  const ref = "OG-" + session.id.slice(-8).toUpperCase();

  return (
    <section className="message-page confirm">
      {paid && <ClearCart />}
      <h1 className="sticker-type" data-text={paid ? "Order placed." : "Payment pending."}>{paid ? "Order placed." : "Payment pending."}</h1>
      <p>
        {paid ? <>Thanks{name ? `, ${name}` : ""}. Your order number is <strong>{ref}</strong>.</> : "Your payment is still being processed. We'll email you as soon as it's confirmed."}
      </p>
      {session.customer_details?.email && <p>A receipt is on its way to {session.customer_details.email}.</p>}
      <ul className="confirm-lines">
        {session.line_items?.data.map(li => (
          <li key={li.id}><span>{li.quantity} &times; {li.description}</span><span>{money(li.amount_total, li.currency)}</span></li>
        ))}
        <li className="grand"><span>Total paid</span><span>{money(session.amount_total, session.currency)}</span></li>
      </ul>
      <Link className="btn btn-primary" href="/">Keep shopping</Link>
    </section>
  );
}
