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

- `src/lib/config.ts`: currency, free-delivery threshold, shipping countries, WhatsApp number, contact links
- Delivery fees per governorate and promo codes: in the admin (see below)
- Returns, privacy and terms pages: `src/lib/policies.ts` (English and Arabic). Read them through and change anything that doesn't match how you work, such as refund times.
- `src/lib/products.ts`: products, prices, sale prices (`compareAt`), colourways, sizes. Add `image: "/products/photo.jpg"` to a colourway (file in `public/products/`) to use a real photo.

## Database (Supabase)

Project `og-shoeswear`. Tables: brands, categories, products, product_colorways, product_variants (one row per colour and EU size, SKU like `OG-ONE-HIGH-ORIG-42`), orders, order_items, payments, shipments, returns, reviews, promotions, profiles, addresses, carts, wishlists, audit_logs and store_settings. Row level security is on for every table.

- **Stock**: edit `stock_qty` on `product_variants` in the Supabase table editor. The seeded numbers are placeholders.
- **Delivery fees**: `shipping_rates`, one fee per governorate, edited in **Admin > Delivery fees**. The free-delivery threshold (EGP 3,000) is in `store_settings`; keep `freeShippingOver` in `src/lib/config.ts` the same so the site shows the right number.
- **Promo codes**: `promotions`, created in **Admin > Promo codes**.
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

## Sign-in, customer accounts and the admin dashboard

Customers must sign in with Google before they can check out (the checkout page, the order API and the database's `place_order` all refuse signed-out shoppers). Signed-in customers get **My account** (`/account`): their orders with a progress timeline, saved shoes on every device, and saved delivery details for checkout. The owner gets the **admin dashboard** (`/admin`): orders (confirm, pack, ship, deliver, undo one step, cancel, mark returned, mark cash received, private notes) and products (add, edit, hide, photos, prices and stock).

### 1. Turn on Google sign-in (one time)

1. In [Google Cloud Console](https://console.cloud.google.com/) open **APIs & Services > OAuth consent screen**. Choose **External**, enter the store name and your support email, and publish the app.
2. Open **APIs & Services > Credentials > Create credentials > OAuth client ID**, type **Web application**:
   - Authorised JavaScript origins: `https://og-shoeswear.vercel.app`
   - Authorised redirect URI: `https://ljjbolzrlypthfrcdjtf.supabase.co/auth/v1/callback`
3. In Supabase open **Authentication > Sign In / Providers > Google**, switch it on, and paste the client ID and client secret from step 2.
4. In Supabase open **Authentication > URL Configuration**:
   - Site URL: `https://og-shoeswear.vercel.app`
   - Redirect URLs: add `https://og-shoeswear.vercel.app/auth/callback` (and `http://localhost:3000/auth/callback` for local testing).

### 2. Make yourself the admin (one time)

Sign in on the site once with your Google account. Then in Supabase **SQL Editor** run, with your Google email:

```sql
update public.profiles set role = 'admin'
 where id = (select id from auth.users where email = 'you@example.com');
```

Reload the site: an **Admin** button appears in the header. Nobody can give themselves this role from the website; the database refuses it.

### How stock works

On the product page in the admin, type the **pairs on your shelf** for each colour and size. The grid also shows **in orders** (ordered but not shipped yet) and **available** (what customers can still buy). Marking an order shipped takes its pairs off the shelf; undoing that, or marking it returned, puts them back. Sizes at or below the low-stock level (2 by default) are listed on the admin overview.

Saving a product updates the shop within seconds. Hidden shoes leave the shop and checkout but keep their page, which says they're no longer available. A shoe's web address locks once it has been on sale so old links keep working.

### New-order alerts

Every order that's ready to pack (a cash order when it's placed, a card order once it's paid) shows up straight away:

- **In the admin:** a red count on **Orders**, a pop-up with the customer, total and an **Open order** button, a short chime (switch it off under **New-order alerts** in the side menu), and the count in the browser tab. The count clears when you open the Orders list.
- **On your phone, even with the site closed:** in the admin side menu tap **Notify this device** and allow notifications. You get a test message straight away. Works on Android (Chrome) and on computers. On iPhone, first open the site in Safari, tap Share, then **Add to Home Screen**, open OG from the home screen, sign in, and turn it on there. Do this on each device you want alerts on.

How it works: a database trigger records the order in `order_alerts` and calls `/api/push/new-order` on the website, which sends the notification with Web Push. No outside account is needed. The Vercel variables `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `PUSH_SECRET` are set, and `PUSH_SECRET` must match the `push_secret` entry in the Supabase vault. If you ever change it, change both.

### Stock alerts

Once **Notify this device** is on, the same phone also hears about stock:

- **Running low:** when a size's available pairs drop to its low-stock level (2 unless you change it on the shoe), for example "OG One High, Original, EU 42: 1 left".
- **Sold out:** when a size reaches 0. Tap the message to open that shoe and restock it.

Each message is sent once as stock crosses the line, not on every sale. A database trigger on `product_variants` records the change in `stock_alerts` and calls `/api/push/stock`.

### "Notify me when it's back"

Sold-out sizes stay crossed out on the shoe page but can be tapped. The customer then sees **Notify me when it's back** instead of **Add to bag**. They sign in (if they aren't already), allow notifications, and when you restock that size (or a held order is cancelled and frees a pair) their phone gets "OG One High is back", in English or Arabic depending on the language they were using. Tapping it opens the shoe with that colour and size already picked. Each request is used once. Customers on iPhone need to add the site to their Home Screen first; the button tells them how.

### Returns and exchanges

On a **delivered** order, **Returns and exchanges** logs pairs a customer sends back:

- Choose the shoe, how many pairs, and a reason.
- **Another size or colour:** pick what to send instead (only sizes in stock can be chosen). That pair comes off your stock straight away; ship it as a new delivery.
- **Their money back:** enter the refund (the pair's price is filled in). Card orders are refunded in your Kashier dashboard; cash orders you pay back yourself. The refund is recorded, not sent.
- **Put the returned pair back on sale** is ticked unless the reason is "Faulty or damaged".

The list above the form shows every return on the order, and each one is noted in the order history. When every pair has been sent back for a refund, the order becomes **Returned**. A partly returned order keeps its delivered status, and can no longer be stepped back to shipped. **Returned or refused** (for orders sent back whole) only puts back the pairs you haven't already logged.

### Order updates for customers

After ordering (and on their order page), signed-in customers see **Get order updates on this phone**. Once they allow notifications, their phone tells them when the order is **confirmed**, **shipped** (with the courier, tracking number and how much cash to have ready), **delivered**, or **cancelled**, in English or Arabic. Tapping a message opens their order. Nothing to do on your side: the messages go out when you change an order's status. No texts or emails are sent, so there's no account to pay for. iPhone customers need to add the site to their Home Screen first; the button tells them how.

### Customers who refuse cash orders

- On a **shipped** order, the button is now **Refused at the door**. Using it puts the pairs back on your shelf count and marks the order as refused. On a **delivered** order the button is **Whole order returned**, which doesn't count as a refusal.
- Every new order from the same phone number or the same account then shows **Refused N×** on the Orders list, a warning on the order with links to the earlier refusals, and "Refused N orders before: call to confirm" in the new-order notification on your phone.
- On any order, open **Cash on delivery for this customer** and tick **Card payment only for this customer**. From then on that phone number (and any account that ordered with it) can't choose cash on delivery: checkout asks them to pay by card. Untick it to allow cash again.

### Reports

**Admin > Reports** shows any date range (last 7, 30 or 90 days, this month, last month, or your own dates), counted in Cairo time:

- **Sales you kept:** what was ordered, minus parcels refused at the door and refunds. Also orders, pairs sold, average order, refusals (and the share of cash orders sent out that were refused), refunds, promo discounts and delivery charged.
- **Sales per day** (per month for ranges longer than three months). Hover or tap a column for the amount; **Show as a table** lists every value.
- **Best sellers** with how many pairs came back, **Pairs sold by size**, **Sizes that sold out** (and whether they're back in stock now), **Promo codes** with the discount each gave away, and **Where orders go** by governorate with each one's refusal rate.

Unpaid card checkouts and cancelled orders are left out of every figure.

### Customer reviews

Only a customer whose order of a shoe was **delivered** can review it (stars, how it fit, and an optional comment). Each review waits in **Admin → Reviews** until you approve it; edited reviews come back for approval. You can take a review down or add a public reply. Approved reviews show on the shoe page, as stars on shop cards, and as star ratings in Google results. Customers get a "Review" link next to each pair on a delivered order in their account.

### Stock sheet (update stock from a spreadsheet)

**Admin → Stock sheet**: download the sheet (one row per shoe, colour and size), fill in **Pairs arrived** (added to the shelf) or **Counted on shelf** (replaces it), save as CSV, and upload. You see every change before saving, and nothing saves if any row has a problem. Customers waiting on a size that comes back get notified, and low-stock alerts work as usual.

### Google Shopping (free listings)

The site publishes a product feed at `https://og-shoeswear.vercel.app/feeds/google.xml`: every shoe, colour and size with price, sale price, stock and a picture. To show your shoes on Google's Shopping tab for free:

1. Go to merchants.google.com and create a free Merchant Center account (country: Egypt, currency: EGP).
2. Verify the website: add `og-shoeswear.vercel.app` (or your own domain later) and choose the HTML tag method and copy the code inside content="...". Add it in Vercel, Settings, Environment Variables as `GOOGLE_SITE_VERIFICATION`, then redeploy. Or send me the code and I'll add it; it isn't a secret.
3. Products → Add products → **Add from a file** → "Enter a link to your file", paste the feed link above, and set it to fetch daily.
4. Shipping: the feed already says delivery is free over EGP 3,000 and up to EGP 120 below that. Returns: 14 days, as on the Returns page.

Google reviews products within a few days. Real photos are approved more easily than the drawn shoes, so add photos to each colour in the admin.

### Confirming cash orders on WhatsApp

A new cash order shows **Confirm on WhatsApp** on its admin page. The button opens WhatsApp on your phone or computer with the order written out (shoes, cash to pay, address) and asks the customer to reply 1 to confirm or 2 to cancel. It's in Arabic when the customer wrote their name or address in Arabic, with an English button next to it. Once an order is shipped, the same panel sends "it's on the way" with the courier and tracking number. It's sent from your own WhatsApp, so there's no account or monthly fee, and each tap is noted on the order's history.

### Store credit and gift cards

When you log a return, choose **Store credit code** under "Refund as" to give the customer a code instead of cash. Under **Admin > Store credit** you can also create gift cards, see what's left on every code, switch a code off, and send any code on WhatsApp. Customers type the code at checkout under "Gift card or store credit"; it pays for shoes and delivery, and what they don't spend stays on the code. Codes linked to a customer also show in their account and at checkout. If an order paid with credit is cancelled or refused at the door, the credit goes back on the code. Run `supabase/migrations/20261213_store_credit_whatsapp.sql` once (already done on the live store).

### Size advice

Once at least 3 reviews of a shoe say how it fits and 60% or more agree, the size picker shows the advice, e.g. "Most buyers say this runs small. Consider one size up."

### Packing slips and the sales spreadsheet

- On any order, **Packing slip** opens a printable page for the box: customer, phone and address in large type, what the courier collects (or "Paid. Collect nothing"), a tick box per item, and a returns note in English and Arabic. Press **Print slip**.
- On **Orders**, **Download spreadsheet** saves the orders matching the current filters (status, payment, dates) as a CSV file that opens in Excel or Google Sheets: one row per order with items, pairs, delivery, discount, promo code and total. Unpaid card checkouts are left out unless you filter for them.

### Promo codes

**Admin > Promo codes** creates a code such as `OG10`: percent off, an amount off in EGP, or free delivery, with an optional minimum bag total, total number of uses, last day, and one use per customer. Switch a code off at any time. Customers type the code in the order summary at checkout and see the discount before ordering; the database checks it again when the order is placed, so an expired or used-up code can't slip through. One code per order.

### Delivery fees

**Admin > Delivery fees** sets what each of the 27 governorates pays, with a box to set a whole zone at once. The starting fees are estimates (Cairo and Giza EGP 60, Alexandria and Qalyubia 70, Delta and Canal 75, North Upper Egypt 85, South Upper Egypt 100, Red Sea, New Valley, Matrouh and Sinai 120): change them to match your courier's prices. Checkout shows the fee for the chosen governorate, and orders over EGP 3,000 still ship free.

## Languages, themes and motion

- **English and Arabic.** The `العربية` / `English` button in the header switches language; the choice is saved in the `og-lang` cookie. First-time visitors get Arabic if their browser asks for it, otherwise English. Arabic pages are right to left and use the Alexandria font.
  - All customer-facing words live in `src/lib/i18n.ts` (one `en` block, one `ar` block). Edit text there.
  - Shoe names, descriptions, details and colour names in Arabic are edited in the admin (**Arabic text** section of each shoe, and **In Arabic** next to each colour). Empty Arabic fields fall back to the English.
  - The admin dashboard stays in English, left to right. Google indexes the English pages.
- **Light and dark.** The sun/moon button switches theme (saved in `og-theme`); with no choice the site follows the phone or computer setting. Colours are tokens at the top of `src/app/globals.css`; the dark set sits right below the light one.
- **Motion.** Pages fade and rise in, a shoe card grows into its product page, shop cards glide when you filter or sort, drawers and dialogs slide in and out, FAQ answers slide open, and the theme spreads out in a circle from the button. All of it switches off for visitors who ask their device for reduced motion.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the keys
npm run dev
```
