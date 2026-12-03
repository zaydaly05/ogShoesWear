# OG Shoeswear

Online shoe store for **Osama Ghanem Shoeswear**, built with Next.js (App Router, TypeScript), Supabase (Postgres) and Kashier. Sells in Egypt, priced in Egyptian pounds (EGP).

## What's in it

- Home page with a live colourway picker, style tiles, filterable collection, size guide and FAQ
- A page per shoe (`/shoes/[id]`) with colour and size selection, pre-rendered for speed and SEO
- Bag and saved shoes, kept in the browser
- Checkout with two options, using one delivery form:
  - **Cash on delivery** (default).
  - **Pay now by card or wallet** through Kashier's hosted page (Visa, Mastercard, Meeza and mobile wallets such as Vodafone Cash, depending on what your Kashier account has switched on). Amounts always come from the database, never the browser.
- Every order is saved in Supabase by the `place_order` database function, which locks stock rows and refuses to oversell. Card orders hold their pairs for 60 minutes; unpaid holds are released automatically.
- Live stock per size on every shoe page (sold-out sizes are disabled), read from Supabase and cached for 30 seconds
- Kashier webhook at `/api/webhooks/kashier` (signature-checked) marks card orders as paid; the signed return link does the same if the webhook is slow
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

## Set up Kashier (card and wallet payments)

Until these are set, the card option says it isn't available and cash on delivery keeps working.

1. Sign up at kashier.io and open the merchant dashboard. You start in **test mode**.
2. Open **Integrate now** (or **Settings > API keys**) and copy your **Merchant ID** (looks like `MID-12-345`), the **Payment API key** and the **Secret key**.
3. In Vercel, open the project > Settings > Environment Variables and add, as *Sensitive*:
   `KASHIER_MERCHANT_ID`, `KASHIER_API_KEY` (the Payment API key) and `KASHIER_SECRET_KEY`. Add `KASHIER_MODE` = `test`.
4. Redeploy. Each payment tells Kashier where to send the result (`/api/webhooks/kashier`) and where to bring the shopper back (`/checkout/complete`), so there is no callback URL to set in the dashboard.
5. Place a card order on the site, pay with one of Kashier's test cards, and check that the order in Supabase turned from `pending_payment` to `confirmed`.
6. When Kashier activates your live account, replace the three keys with the live ones, set `KASHIER_MODE` = `live`, and redeploy.

`PAYMENT_SERVER_TOKEN` is already set in Vercel. It lets this server record payments and must equal the `payment_server_token` row in Supabase's `private.app_secrets` table. Don't share it.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the keys
npm run dev
```
