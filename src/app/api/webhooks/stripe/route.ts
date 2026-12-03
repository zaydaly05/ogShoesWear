import { NextResponse, type NextRequest } from "next/server";
import { getStripe } from "@/lib/stripe";

/**
 * Stripe calls this after a payment. Add the endpoint in Stripe:
 * Dashboard > Developers > Webhooks > Add endpoint
 *   URL:    https://<your-domain>/api/webhooks/stripe
 *   Events: checkout.session.completed, checkout.session.async_payment_failed
 * Then set STRIPE_WEBHOOK_SECRET to the endpoint's signing secret.
 */
export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });

  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), signature, secret);
  } catch (err) {
    console.error("[webhook] Signature check failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object;
      // Orders also appear in the Stripe dashboard under Payments.
      // Connect fulfilment here (email, WhatsApp, spreadsheet, shipping provider).
      console.log("[order] paid", JSON.stringify({
        session: s.id,
        amount: s.amount_total,
        currency: s.currency,
        email: s.customer_details?.email,
        items: s.metadata?.items,
        paymentStatus: s.payment_status
      }));
      break;
    }
    case "checkout.session.async_payment_failed":
      console.warn("[order] payment failed", event.data.object.id);
      break;
  }
  return NextResponse.json({ received: true });
}
