# OG Shoeswear: separate pages, Google sign-in, customer account and admin dashboard

## Why

The store is one long home page with shoe pages and checkout split off. The owner (Osama Ghanem, the only admin) wants:

- a proper multi-page site;
- customers who can sign in, see their orders and keep saved shoes;
- an admin dashboard where he can run the business alone: **manage orders** and **manage products** (add, edit and hide shoes, set prices and stock) without asking a developer or redeploying.

Success: he can take an order from "new" to "delivered", add a new shoe with photos and stock, and fix a price, all from the browser. Customers can see where their order is.

## Decisions already made (by the owner)

- **Approach 1: everything on Supabase.** Supabase Auth for sign-in, the database as the single source of truth for the catalogue, Supabase Storage for photos, and admin rights enforced by database row-level security (RLS), not just by page code.
- **Sign-in is Google only.** No email or password login, no email or SMS services. This matches the earlier rule: no Resend, Twilio or other email/SMS accounts.
- **One admin:** the owner. No staff roles for now.
- Guest checkout stays. An account is optional.

## Approaches considered

1. **Supabase Auth + catalogue in the database + RLS-enforced admin (chosen).** Bigger job, because every shop page moves from reading `src/lib/products.ts` to reading the database. In return the owner can add shoes himself, and the database guards customer data and admin actions even if a page has a bug.
2. **Separate login library (Auth.js) + admin limited to orders, prices and stock.** Quicker to build, but security lives only in app code, and adding a new shoe still needs a code change. Rejected: it fails "manage products".

(Email/password and magic links were ruled out: Supabase's built-in mailer only sends to project team addresses, and the owner refuses third-party email.)

## Goals

### Separate pages
| Path | What it is |
|---|---|
| `/` | Home: hero, category tiles, a short featured row (bestsellers/new), promises, and links into the shop. No longer the full catalogue. |
| `/shop` | All shoes with the existing filters (style, sale, sort, size), driven by the URL (`?style=running`). |
| `/shoes/[slug]` | Shoe page (exists). Now reads from the database. Keep existing slugs such as `og-one-high`, so links and SEO keep working. |
| `/size-guide` | The size guide section, as its own page. |
| `/help` | Delivery, returns, payment FAQ and contact. |
| `/about` | The About section. |
| `/login` | "Continue with Google". The page you came from is remembered and you return there. |
| `/account` | Customer dashboard: greeting, recent orders, saved shoes, profile (name, phone, default size). Sign out. |
| `/account/orders/[number]` | One order: items, totals, address, payment method, status timeline, tracking number if shipped. |
| `/admin` | Admin overview: orders needing action (new COD, paid card, to pack, to ship), today's and this week's sales, low-stock sizes. |
| `/admin/orders` | List with filters (status, payment method, date, search by order number, phone or name) and pagination. |
| `/admin/orders/[number]` | Order detail plus actions (below). |
| `/admin/products` | List: photo or drawing, name, category, price, status (active/hidden), total stock, low-stock flag. |
| `/admin/products/new` and `/admin/products/[id]` | Product editor (below). |

The header gains a "Shop" link and an account icon (Sign in / My account). Admins also see an "Admin" link. The existing nav entries (Lifestyle, Running, ...) link to `/shop?style=...`. The old `/#shop`, `/#sizes` and `/#help` anchors redirect or link to the new pages.

### Customer account
- Sign in with Google through Supabase Auth. A `profiles` row is created on first sign-in (with a trigger on `auth.users`) with `role = 'customer'`.
- **Checkout when signed in:**
  - Name, email and saved phone/address are prefilled.
  - The order is saved with `user_id`.
  - "Save this address" stores it in `addresses`.
- **Order history:** orders where `user_id = auth.uid()` only, meaning orders placed while signed in. *(Builder's call: guest orders are **not** matched by email. A guest types that email unchecked, so a typo could show a stranger someone's address. Linking old guest orders can come later with an explicit "claim with order number + phone" step.)*
- **Saved shoes:** when signed in, the wishlist is stored in `wishlist_items` (per product + colourway). Items saved while signed out are merged in at sign-in. When signed out it stays in the browser, as today.
- Customers can see and edit only their own profile, addresses, wishlist and orders. RLS enforces this.

### Admin: orders
On the order page, the admin can:
- Move the status forward along `pending → confirmed → packed → shipped → delivered`. Card orders start at `confirmed` once paid; `pending_payment` orders cannot be advanced by hand.
- **Step back one status** to fix a mis-tap (owner's decision). This is not allowed out of `delivered` once COD has been marked paid, and not out of `cancelled` or `returned`. Stepping back from `shipped` to `packed` puts the pairs back on the shelf count (see stock model).
- **Mark a shipped order "Returned / refused"** (owner's decision) for COD orders refused at the door or returned by the courier. This is a new order status `returned`. Its pairs go back on the shelf. For a paid card order, the page shows the Kashier refund reminder.
- **Cancel** an order that hasn't shipped. This releases its stock. For a paid card order, the page shows a reminder to refund it in the Kashier dashboard; no automatic refunds.
- Add a carrier and tracking number when shipping (uses `shipments`).
- **Mark COD as paid** on delivery. This records a `payments` row with provider `cod`, so the provider check constraint must allow `'cod'`.
- Add internal notes.

Every admin action writes to `audit_logs` (who, what, before/after).

### Admin: products
- **Product fields:** name, URL slug (auto from name, editable, unique), category, gender, silhouette (low/high/runner, used for the drawing), price, sale price ("was" price), badge, description, features list, size range, status (active/hidden).
- **Colourways:** add, edit, reorder and remove. Each has a name, the 8 palette colours used by the existing SVG drawing (colour pickers with a live preview of the drawing), and optional photos uploaded to Supabase Storage. A photo, if present, is shown instead of the drawing.
- **Stock grid:** one row per colourway, one column per size. The editable number is **pairs on the shelf** (owner's decision): what he physically counts. Next to it, read-only, show **in open orders** (pairs ordered but not shipped yet, including unpaid card holds) and **available** = on shelf − in open orders, which is what customers can buy. Highlight sizes whose available count is at or below the low-stock threshold (`low_stock_threshold`, default 2). Missing variants (colourway × size) are created on save with SKUs in the existing format (`OG-ONE-HIGH-ORIG-42`).
- Products are hidden, never deleted, if any order references them.
- *(Builder's call)* The slug is editable only while the product has never been active. After that it is locked, so shoe links never break and no redirect table is needed. A hidden product's page stays reachable with a "No longer available" state (`noindex`, no buy button), so bags and saved lists that hold it still render. Checkout refuses it with a clear message, and it drops out of the shop, search and sitemap.
- Saving refreshes the shop pages within seconds, using cache tags and revalidation, without a redeploy.

### Security
- Admin = `profiles.role = 'admin'`. It is set once in SQL for the owner's Google account and never from the app.
- All admin writes go through RLS policies or SECURITY DEFINER functions that check `role = 'admin'`.
- Pages under `/admin` are also blocked in the app for non-admins (404, not a hint that the page exists), but the database is the real guard.
- The admin route requires a Supabase session. Google's own 2-step verification protects the owner's account, so no separate MFA for now.
- The existing guest/card payment functions (`place_order`, `payment_*`) and the Kashier flow keep working unchanged. `place_order` gains an optional link to the signed-in user, taken from `auth.uid()` and never from the request body.

### Stock model (follows from the owner's "pairs on my shelf" decision)
Today `place_order` subtracts from `stock_qty` when an order is placed, and `reserved_qty` is unused. Change this to:
- `stock_qty` = pairs on the shelf; `reserved_qty` = pairs in open (unshipped, not cancelled) orders; available = `stock_qty − reserved_qty`.
- Placing an order (COD or card) adds to `reserved_qty`, refusing if not enough is available.
- Cancelling or expiring an unpaid card hold subtracts from `reserved_qty`.
- **Shipping** subtracts the pairs from both `stock_qty` and `reserved_qty`. Stepping back from shipped, or marking returned, adds them back to `stock_qty`.
- A migration must convert existing data. Current `stock_qty` already excludes open orders, so add their quantities back to `stock_qty` and set `reserved_qty` from open orders. The live `/api/stock` endpoint and the late-payment path in `payment_record` must switch to the "available" figure.

### Overview numbers *(builder's call)*
"Sales" on `/admin` = total value of orders placed in the period, excluding `cancelled`, `returned` and unpaid `pending_payment`. Also show the order count and cash collected, which is card payments plus COD marked paid.

## Non-goals (for now)
- Staff accounts and multiple roles, email or SMS notifications, automatic Kashier refunds from the dashboard.
- Reviews, returns workflow, promo-code management, CMS pages, reports beyond the overview numbers, GDPR export.
- Arabic version.

## Anti-goals (would be a failure even if it "works")
- A customer able to see another customer's order, address or phone number.
- Anyone other than the owner able to change products, prices, stock or orders.
- The shop going down or going blank when the owner edits a product, or slow shop pages because every visit hits the database uncached.
- Breaking existing shoe URLs, the cart in people's browsers, or the working Kashier/COD checkout.

## Constraints
- Next.js 16.5 App Router (APIs differ from older versions; read `node_modules/next/dist/docs/` first, per `AGENTS.md`). React 19. Deployed on Vercel; database is Supabase project `ljjbolzrlypthfrcdjtf`.
- Today the app talks to Supabase with plain `fetch` and the publishable key. Adding `@supabase/supabase-js` and `@supabase/ssr` for cookie-based auth sessions is fine (builder's call).
- Prices in EGP; Egypt-only delivery; existing visual design (indigo #2B0F9A, cyan #27B7DE, volt #FFF200, sticker typography) carries over to every new page. The admin pages can be plainer but use the same tokens.
- WCAG AA, keyboard-usable, works on a phone. The owner will often manage orders from his phone.
- **Owner setup steps** the builder cannot do, to be listed in the README:
  1. Create a Google OAuth client in Google Cloud Console.
  2. Paste its ID and secret into Supabase Auth → Providers → Google.
  3. Add the site URL and redirect URL in Supabase Auth → URL configuration.

## Left to the builder
- Component structure, data-loading helpers, caching strategy within the "fast shop pages, updates within seconds" requirement.
- Exact SQL for RLS policies, the profile trigger, migrating the catalogue (the database already has the 12 products, 28 colourways and 296 variants seeded from `products.ts`; the missing fields, such as silhouette, badge and features, must be filled or confirmed), and the storage bucket policies.
- Pagination sizes, empty states, wording (follow the existing plain, active-voice copy style).
