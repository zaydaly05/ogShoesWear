# OG Shoeswear

Online shoe store for **Osama Ghanem Shoeswear**, built with Next.js (App Router, TypeScript), Supabase (Postgres) and Stripe. Sells in Egypt, priced in Egyptian pounds (EGP).

## What's in it

- Home page with a live colourway picker, style tiles, filterable collection, size guide and FAQ
- A page per shoe (`/shoes/[id]`) with colour and size selection, pre-rendered for speed and SEO
- Bag and saved shoes, kept in the browser
- Checkout with two options:
  - **Pay now by card**: Stripe Checkout (cards, Apple Pay, Google Pay). Prices are always taken from the server, never the browser.
  - **Cash on delivery** (default): governorate, city and address form with Egyptian mobile validation. Orders are saved in Supabase through the `place_order` database function, which locks stock rows and refuses to oversell.
- Live stock per size on every shoe page (sold-out sizes are disabled), read from Supabase and cached for 30 seconds
- Stripe webhook at `/api/webhooks/stripe` for paid orders
- Sitemap, robots.txt, web app manifest, product structured data, security headers

## Edit the store

- `src/lib/config.ts`: currency, delivery fee and free-delivery threshold, shipping countries, WhatsApp number, contact links
- `src/lib/products.ts`: products, prices, sale prices (`compareAt`), colourways, sizes. Add `image: "/products/photo.jpg"` to a colourway (file in `public/products/`) to use a real photo.

## Database (Supabase)

Project `og-shoeswear`. Tables: brands, categories, products, product_colorways, product_variants (one row per colour and EU size, SKU like `OG-ONE-HIGH-ORIG-42`), orders, order_items, payments, shipments, returns, reviews, promotions, profiles, addresses, carts, wishlists, audit_logs and store_settings. Row level security is on for every table.

- **Stock**: edit `stock_qty` on `product_variants` in the Supabase table editor. The seeded numbers are placeholders.
- **Delivery fee and free-delivery threshold** for orders: `store_settings` (defaults EGP 75 and EGP 3,000). Keep `src/lib/config.ts` in step so the site shows the same numbers.
- **Orders**: the `orders` and `order_items` tables. Each has a number like `OG-261203-AB12C`.
- Environment variables: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (already set in Vercel). If they're missing, the shop still works but shows no live stock, and cash orders are paused.

## Set up Stripe

1. In the Stripe Dashboard, copy your secret key (Developers > API keys). Use the `sk_test_...` key while testing.
2. In Vercel, open the project > Settings > Environment Variables and add `STRIPE_SECRET_KEY`.
3. In Stripe, add a webhook endpoint (Developers > Webhooks) pointing to `https://<your-domain>/api/webhooks/stripe` with the events `checkout.session.completed` and `checkout.session.async_payment_failed`. Copy its signing secret into `STRIPE_WEBHOOK_SECRET` in Vercel.
4. Set `NEXT_PUBLIC_SITE_URL` to your domain, then redeploy.

Test card: `4242 4242 4242 4242`, any future date, any CVC.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the keys
npm run dev
```
