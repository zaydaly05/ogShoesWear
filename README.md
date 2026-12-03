# OG Shoeswear

Online shoe store for **Osama Ghanem Shoeswear**, built with Next.js (App Router, TypeScript), Supabase (Postgres) and Paymob. Sells in Egypt, priced in Egyptian pounds (EGP).

## What's in it

- Home page with a live colourway picker, style tiles, filterable collection, size guide and FAQ
- A page per shoe (`/shoes/[id]`) with colour and size selection, pre-rendered for speed and SEO
- Bag and saved shoes, kept in the browser
- Checkout with two options, using one delivery form:
  - **Cash on delivery** (default).
  - **Pay now by card or wallet** through Paymob's hosted page (Visa, Mastercard, Meeza, mobile wallets, depending on the integrations you enable). Amounts always come from the database, never the browser.
- Every order is saved in Supabase by the `place_order` database function, which locks stock rows and refuses to oversell. Card orders hold their pairs for 60 minutes; unpaid holds are released automatically.
- Live stock per size on every shoe page (sold-out sizes are disabled), read from Supabase and cached for 30 seconds
- Paymob webhook at `/api/webhooks/paymob` (signature-checked) marks card orders as paid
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

## Set up Paymob (card and wallet payments)

Until these are set, the card option says it isn't available and cash on delivery keeps working.

1. Open your Paymob dashboard (accept.paymob.com).
2. **Settings > Account info**: copy the **Secret key**, **Public key** and **HMAC** value.
3. **Developers > Payment integrations**: note the **Integration ID** of each method to offer (online card, mobile wallet, ...). Start with the **test** integrations.
4. For each integration, set the **Transaction processed callback** to `https://og-shoeswear.vercel.app/api/webhooks/paymob` and the **Transaction response callback** to `https://og-shoeswear.vercel.app/checkout/complete`.
5. In Vercel, open the project > Settings > Environment Variables and add, as *Sensitive*:
   `PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_HMAC_SECRET`, and `PAYMOB_INTEGRATION_IDS` (comma-separated, e.g. `4512345,4512346`).
6. Redeploy. Pay with a test card, then check that the order in Supabase turned from `pending_payment` to `confirmed`.
7. When you're ready to take real money, switch to the live keys and live integration IDs and redeploy.

`PAYMENT_SERVER_TOKEN` is already set in Vercel. It lets this server record payments and must equal the `payment_server_token` row in Supabase's `private.app_secrets` table. Don't share it.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the keys
npm run dev
```
