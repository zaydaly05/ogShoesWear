# Accounts, separate pages and admin dashboard: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split the store into separate pages, add Google sign-in with a customer account, and add an admin dashboard for orders and products, with the catalogue read from Supabase.

**Architecture:**
- **Sessions:** Supabase Auth (Google) with cookie sessions via `@supabase/ssr`. `src/proxy.ts` refreshes the session on every request.
- **Catalogue:** read on the server from Supabase REST with cache tag `catalog` (revalidate 300s) and handed to client components through a `CatalogProvider`.
- **Admin changes:** every admin write goes through SECURITY DEFINER RPCs that check `public.is_admin()` and write `audit_logs`. They are called with the signed-in user's JWT, so RLS and `auth.uid()` apply. Server Actions call `updateTag('catalog')` after product edits.

**Tech Stack:** Next.js 16.5 App Router (Proxy, Server Actions, `updateTag`), React 19, Supabase (Postgres, Auth, Storage), `@supabase/supabase-js` + `@supabase/ssr`, Playwright for browser checks.

**Spec:** `docs/superpowers/specs/2026-12-03-accounts-and-admin-design.md`

## Global Constraints
- Google is the only sign-in method. No email or SMS services.
- One admin: `profiles.role = 'admin'`, set in SQL only.
- Shelf stock model: `stock_qty` = on shelf, `reserved_qty` = in open orders, available = `stock_qty - reserved_qty`.
- Order statuses: `pending_payment, pending, confirmed, packed, shipped, delivered, cancelled, returned, refunded`.
- Low-stock threshold default 2.
- Existing shoe URLs `/shoes/<slug>` keep working. The slug locks once the product has been active.
- Guest checkout, COD and Kashier flows keep working.
- Copy: plain, sentence case, active voice, EGP prices, existing colour tokens.

## Review Focus
1. **Non-admin access:** a signed-in non-admin calling an admin RPC directly gets `FORBIDDEN`. Test in SQL with a customer JWT claim.
2. **Other people's orders:** a customer opening another customer's `/account/orders/<number>` sees 404. RLS returns no row.
3. **Hidden products:** an archived product in someone's bag is refused at checkout with a clear message. `place_order` raises `UNAVAILABLE`.
4. **Shelf stock below open orders:** typing a shelf count lower than the pairs in open orders is refused with a message. The `stock_covers_reserved` check plus an RPC message.
5. **Shipping with no pairs:** shipping an order whose pairs were since counted down to zero still works. Shipping subtracts the pairs from both on-shelf and in-orders, and the check holds.

---

### Task 1: Database: stock model, statuses, user link, admin RPCs, storage
**Files:** Create `supabase/migrations/20261206_accounts_admin.sql` (also applied to the live project).
- [ ] **Stock model:** convert existing data (`reserved_qty` = sum of open orders' quantities; `stock_qty += reserved_qty`).
- [ ] **`place_order`:** reserve pairs instead of decrementing stock; set `user_id = auth.uid()`; refuse non-active products with `UNAVAILABLE`.
- [ ] **`release_order` and the `payment_record` late-payment path:** move from `stock_qty` to `reserved_qty`.
- [ ] **Constraints:** add `returned` to `orders_status_check`; allow `cod` in `payments_provider_check`; add `public.is_admin()`.
- [ ] **RPCs:**
  - `admin_set_order_status(p_order_number text, p_status text, p_note text default null, p_carrier text default null, p_tracking text default null) returns jsonb`, with the forward / one-step-back / cancel / returned rules and stock moves.
  - `admin_mark_cod_paid(p_order_number text) returns jsonb`.
  - `admin_save_product(p jsonb) returns jsonb`: upserts the product, colourways, images and stock grid; generates SKUs `OG-<SLUG>-<COLOUR4>-<SIZE>`; locks the slug once the product has been active.
  - `admin_overview() returns jsonb`.
- [ ] **Storage:** public bucket `product-images`, write/delete for admins only.
- [ ] **Verify in a rolled-back transaction:**
  - Placing an order reserves stock and links the user.
  - Shipping moves stock correctly.
  - Stepping back from shipped and marking returned put pairs back.
  - A customer JWT gets FORBIDDEN.
  - An archived product gets UNAVAILABLE.

### Task 2: Auth plumbing
**Files:**
- Create `src/lib/supabase/server.ts` (`createClient(): Promise<SupabaseClient>`), `src/lib/supabase/browser.ts`, `src/proxy.ts`.
- Create `src/app/auth/callback/route.ts`, `src/app/login/page.tsx` + `src/components/GoogleButton.tsx`.
- Create `src/lib/session.ts`: `getSessionUser(): Promise<{id,email,name,role}|null>` and `requireAdmin()` (calls `notFound()` for non-admins).
- Create `src/app/account/actions.ts` (`signOut`).
- Header account link; Admin link for admins.
- [ ] Verify: unauthenticated `/account` redirects to `/login?next=/account`; `/admin` returns 404 for anonymous visitors.

### Task 3: Catalogue from the database
**Files:**
- Create `src/lib/catalog.ts` (`getCatalog(): Promise<Product[]>`, `getCatalogProduct(slug)`, including hidden for the page state).
- Create `src/components/CatalogProvider.tsx` (`useCatalog()`, `useProduct(id)`).
- Modify every importer of `PRODUCTS` / `getProduct`; `products.ts` keeps types, `CATEGORIES` and helpers only.
- `/api/orders` validates against the database catalogue.
- [ ] Verify: the build lists all 12 shoes; editing a price in the database plus `updateTag` changes the shop.

### Task 4: Separate pages
**Files:**
- Create `src/app/shop/page.tsx`, `src/app/size-guide/page.tsx`, `src/app/help/page.tsx`, `src/app/about/page.tsx`.
- Slim `src/app/page.tsx` (hero, tiles, featured row, promises).
- Update Header/Footer links and the sitemap.
- [ ] Verify with Playwright: every nav link resolves with 200 and no console errors.

### Task 5: Customer account
**Files:**
- Create `src/app/account/page.tsx` (profile form, recent orders, saved shoes) and `src/app/account/orders/[number]/page.tsx` (timeline).
- Wishlist sync in StoreProvider when signed in.
- Checkout prefill from the profile, plus a "save my details" option.
- [ ] Verify: RLS hides other users' orders; profile save persists.

### Task 6: Admin dashboard
**Files:**
- Create `src/app/admin/layout.tsx` (`requireAdmin`), `page.tsx` (overview), `orders/page.tsx`, `orders/[number]/page.tsx` + `actions.ts`.
- Create `products/page.tsx`, `products/new/page.tsx`, `products/[id]/page.tsx`, and `src/components/admin/ProductEditor.tsx` (fields, colourways with palette pickers and live `Sneaker` preview, photo upload, stock grid).
- [ ] Verify: the admin flow end to end on a local build with the admin role faked through a mock session in Playwright; SQL-level tests from Task 1 cover the rules.

### Task 7: Docs, build, deploy
- [ ] README: Google OAuth setup steps; how the admin role is set.
- [ ] `tsc`, `next build`, Playwright smoke.
- [ ] Commit, push, deploy, live check.
