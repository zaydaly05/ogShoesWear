import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { getStripe, toMinorUnits } from "@/lib/stripe";
import { cartTotals, validateCart } from "@/lib/cart";
import { getProduct } from "@/lib/products";
import { STORE } from "@/lib/config";

/**
 * Creates a Stripe Checkout session for the bag.
 * Prices always come from the server catalogue, never from the browser.
 */
export async function POST(req: NextRequest) {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json(
      { error: "Card payments aren't switched on yet. Choose cash on delivery, or try again later." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "We couldn't read your bag. Refresh the page and try again." }, { status: 400 });
  }

  const result = validateCart((body as { items?: unknown })?.items);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  const { lines } = result;
  const { shipping } = cartTotals(lines);
  const currency = STORE.currency.toLowerCase();
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || req.nextUrl.origin;

  const line_items: Stripe.Checkout.SessionCreateParams.LineItem[] = lines.map(l => {
    const p = getProduct(l.id)!;
    return {
      quantity: l.qty,
      price_data: {
        currency,
        unit_amount: toMinorUnits(p.price, currency),
        product_data: {
          name: p.name,
          description: `${p.colorways[l.ci].name}, EU ${l.size}`,
          metadata: { product_id: p.id, colorway: p.colorways[l.ci].name, size: String(l.size) }
        }
      }
    };
  });

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items,
      shipping_address_collection: {
        allowed_countries: [...STORE.shippingCountries] as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[]
      },
      shipping_options: [{
        shipping_rate_data: {
          type: "fixed_amount",
          display_name: shipping ? "Standard delivery" : "Free delivery",
          fixed_amount: { amount: toMinorUnits(shipping, currency), currency },
          delivery_estimate: { minimum: { unit: "business_day", value: 2 }, maximum: { unit: "business_day", value: 4 } }
        }
      }],
      phone_number_collection: { enabled: true },
      billing_address_collection: "auto",
      allow_promotion_codes: true,
      metadata: { items: lines.map(l => `${l.id}:${l.ci}:${l.size}:${l.qty}`).join(",").slice(0, 500) },
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout?cancelled=1`
    });
    if (!session.url) throw new Error("Stripe returned no checkout URL");
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[checkout] Stripe session failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "We couldn't start the payment. Try again in a moment, or choose cash on delivery." },
      { status: 502 }
    );
  }
}
