-- Accounts, admin dashboard and the "pairs on the shelf" stock model.
--
-- Stock model from here on:
--   stock_qty    = pairs physically on the shelf (what the owner counts)
--   reserved_qty = pairs in open orders (placed, not shipped, not cancelled)
--   available    = stock_qty - reserved_qty (what customers can buy)
-- Shipping takes the pairs off both numbers.


-- ---------------------------------------------------------------------------
-- 1. Convert existing data. Until now place_order took pairs off stock_qty.
-- ---------------------------------------------------------------------------
with open_qty as (
  select oi.variant_id, sum(oi.quantity)::int q
    from public.order_items oi join public.orders o on o.id = oi.order_id
   where o.status in ('pending_payment', 'pending', 'confirmed', 'packed') and oi.variant_id is not null
   group by 1)
update public.product_variants pv
   set stock_qty = pv.stock_qty + oq.q, reserved_qty = oq.q
  from open_qty oq where oq.variant_id = pv.id;

alter table public.product_variants alter column low_stock_threshold set default 2;
update public.product_variants set low_stock_threshold = 2 where low_stock_threshold = 3;

-- ---------------------------------------------------------------------------
-- 2. Order functions move to reserved_qty. The bodies are patched in place so
--    the rest of each function stays exactly as reviewed before.
-- ---------------------------------------------------------------------------
-- "42" or "42.5" (to_char's FM pattern leaves "42." behind)
create or replace function private.size_label(s numeric) returns text
language sql immutable set search_path = '' as $$
  select case when s = trunc(s) then trunc(s)::bigint::text else trim(to_char(s, 'FM990.0')) end;
$$;

do $$
declare src text; out text;
begin
  src := pg_get_functiondef('public.place_order(jsonb, jsonb, text, text)'::regprocedure);
  out := replace(src, 'update public.product_variants set stock_qty = stock_qty - qty where id = v.id;',
                      'update public.product_variants set reserved_qty = reserved_qty + qty where id = v.id;');
  if out = src then raise exception 'place_order patch did not apply'; end if;
  src := out;
  out := replace(src, 'trim(to_char(v.size_eu, ''FM990.9''))', 'private.size_label(v.size_eu)');
  if out = src then raise exception 'place_order size patch did not apply'; end if;
  execute out;

  src := pg_get_functiondef('private.release_order(uuid, text)'::regprocedure);
  out := replace(src, 'set stock_qty = pv.stock_qty + oi.quantity', 'set reserved_qty = pv.reserved_qty - oi.quantity');
  if out = src then raise exception 'release_order patch did not apply'; end if;
  execute out;

  src := pg_get_functiondef('public.payment_record(text, text, text, text, boolean, boolean, bigint, text, text)'::regprocedure);
  out := replace(src, 'set stock_qty = pv.stock_qty - oi.quantity', 'set reserved_qty = pv.reserved_qty + oi.quantity');
  if out = src then raise exception 'payment_record patch did not apply'; end if;
  execute out;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Statuses, providers, product columns
-- ---------------------------------------------------------------------------
alter table public.orders drop constraint orders_status_check;
alter table public.orders add constraint orders_status_check check (status in
  ('pending_payment', 'pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled', 'returned', 'refunded'));

alter table public.payments drop constraint payments_provider_check;
alter table public.payments add constraint payments_provider_check check (provider in ('kashier', 'cod'));

alter table public.products add column if not exists sizes numeric[] not null default '{}';
alter table public.products add column if not exists first_activated_at timestamptz;
update public.products p set sizes = coalesce((
  select array_agg(distinct v.size_eu order by v.size_eu)
    from public.product_variants v join public.product_colorways c on c.id = v.colorway_id
   where c.product_id = p.id), '{}');
update public.products set first_activated_at = coalesce(first_activated_at, created_at) where status = 'active';

-- Hidden (archived) shoes stay readable so their page can say "No longer available".
drop policy "catalogue: read active products" on public.products;
create policy "catalogue: read listed products" on public.products for select
  using (status in ('active', 'archived') or (select public.is_staff()));

-- ---------------------------------------------------------------------------
-- 4. Who is the admin
-- ---------------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'owner') and is_active);
$$;

create or replace function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
end $$;

-- Customers may edit their own name, phone and size, never their role.
revoke update on public.profiles from anon, authenticated;
grant update (full_name, phone, default_size_system, default_size) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Order timeline. Status changes are logged by trigger; internal notes are staff-only.
-- ---------------------------------------------------------------------------
create table if not exists public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text,
  note text,
  internal boolean not null default false,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events (order_id, created_at);
alter table public.order_events enable row level security;
create policy "order events: read own" on public.order_events for select using (
  (select public.is_staff())
  or (not internal and exists (select 1 from public.orders o where o.id = order_events.order_id and o.user_id = (select auth.uid()))));
revoke insert, update, delete on public.order_events from anon, authenticated;

create or replace function private.log_order_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.order_events (order_id, status, actor_id) values (new.id, new.status, auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists orders_log_status on public.orders;
create trigger orders_log_status after insert or update of status on public.orders
  for each row execute function private.log_order_status();

insert into public.order_events (order_id, status, created_at)
select id, status, created_at from public.orders o
 where not exists (select 1 from public.order_events e where e.order_id = o.id);

-- ---------------------------------------------------------------------------
-- 6. Wishlist per shoe (the shop saves shoes, not sizes)
-- ---------------------------------------------------------------------------
alter table public.wishlist_items alter column variant_id drop not null;
alter table public.wishlist_items add column if not exists product_id uuid references public.products(id) on delete cascade;
create unique index if not exists wishlist_items_user_product_key on public.wishlist_items (user_id, product_id);

-- ---------------------------------------------------------------------------
-- 7. Admin: orders
-- ---------------------------------------------------------------------------
create or replace function private.order_qty(p_order_id uuid)
returns table (variant_id uuid, q int) language sql stable set search_path = '' as $$
  select oi.variant_id, sum(oi.quantity)::int from public.order_items oi
   where oi.order_id = p_order_id and oi.variant_id is not null group by 1;
$$;

create or replace function public.admin_set_order_status(
  p_order_number text, p_status text default null, p_note text default null,
  p_carrier text default null, p_tracking text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  old text;
  nxt text := nullif(trim(coalesce(p_status, '')), '');
  cod_paid boolean;
  ok boolean := false;
begin
  perform private.require_admin();
  select * into o from public.orders where order_number = p_order_number for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  old := o.status;
  cod_paid := exists (select 1 from public.payments where order_id = o.id and provider = 'cod' and status = 'paid');

  if nxt is not null and nxt <> old then
    ok := case
      -- forward
      when old = 'pending'   and nxt = 'confirmed' then true
      when old = 'confirmed' and nxt = 'packed'    then true
      when old = 'packed'    and nxt = 'shipped'   then true
      when old = 'shipped'   and nxt = 'delivered' then true
      -- one step back, to fix a mis-tap
      when old = 'confirmed' and nxt = 'pending'   then o.payment_method = 'cod'
      when old = 'packed'    and nxt = 'confirmed' then true
      when old = 'shipped'   and nxt = 'packed'    then true
      when old = 'delivered' and nxt = 'shipped'   then not cod_paid
      -- cancel before shipping; returned / refused after
      when nxt = 'cancelled' then old in ('pending_payment', 'pending', 'confirmed', 'packed')
      when nxt = 'returned'  then old in ('shipped', 'delivered')
      else false end;
    if not ok then raise exception 'BAD_TRANSITION:%->%', old, nxt using errcode = 'P0001'; end if;

    if old = 'pending_payment' then
      perform private.release_order(o.id, coalesce(nullif(trim(p_note), ''), 'Cancelled by the store.'));
    else
      -- stock moves
      if nxt = 'shipped' and old = 'packed' then
        update public.product_variants pv set stock_qty = pv.stock_qty - x.q, reserved_qty = pv.reserved_qty - x.q
          from private.order_qty(o.id) x where x.variant_id = pv.id;
      elsif nxt = 'packed' and old = 'shipped' then
        update public.product_variants pv set stock_qty = pv.stock_qty + x.q, reserved_qty = pv.reserved_qty + x.q
          from private.order_qty(o.id) x where x.variant_id = pv.id;
      elsif nxt = 'cancelled' then
        update public.product_variants pv set reserved_qty = greatest(pv.reserved_qty - x.q, 0)
          from private.order_qty(o.id) x where x.variant_id = pv.id;
        if o.promotion_id is not null then
          update public.promotions set used_count = greatest(used_count - 1, 0) where id = o.promotion_id;
        end if;
      elsif nxt = 'returned' then
        update public.product_variants pv set stock_qty = pv.stock_qty + x.q
          from private.order_qty(o.id) x where x.variant_id = pv.id;
      end if;
      update public.orders set status = nxt, updated_at = now() where id = o.id;
    end if;

    -- shipment record
    if nxt = 'shipped' and old = 'packed' then
      delete from public.shipments where order_id = o.id;
      insert into public.shipments (order_id, carrier, tracking_number, status, shipped_at)
      values (o.id, nullif(trim(p_carrier), ''), nullif(trim(p_tracking), ''), 'shipped', now());
    elsif nxt = 'packed' then
      delete from public.shipments where order_id = o.id;
    elsif nxt = 'delivered' then
      update public.shipments set status = 'delivered', delivered_at = now() where order_id = o.id;
    elsif nxt = 'shipped' and old = 'delivered' then
      update public.shipments set status = 'shipped', delivered_at = null where order_id = o.id;
    elsif nxt = 'returned' then
      update public.shipments set status = 'returned' where order_id = o.id;
    end if;
  elsif p_carrier is not null or p_tracking is not null then
    update public.shipments set carrier = coalesce(nullif(trim(p_carrier), ''), carrier),
           tracking_number = coalesce(nullif(trim(p_tracking), ''), tracking_number)
     where order_id = o.id;
  end if;

  if nullif(trim(coalesce(p_note, '')), '') is not null then
    insert into public.order_events (order_id, note, internal, actor_id)
    values (o.id, left(trim(p_note), 1000), true, auth.uid());
  end if;

  insert into public.audit_logs (admin_user_id, action, entity_type, entity_id, changes_json)
  values (auth.uid(), 'order.update', 'order', o.order_number,
          jsonb_build_object('from', old, 'to', coalesce(nxt, old), 'note', p_note, 'carrier', p_carrier, 'tracking', p_tracking));

  return jsonb_build_object('order_number', o.order_number, 'from', old,
    'status', (select status from public.orders where id = o.id));
end $$;

create or replace function public.admin_mark_cod_paid(p_order_number text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  perform private.require_admin();
  select * into o from public.orders where order_number = p_order_number for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  if o.payment_method <> 'cod' then raise exception 'NOT_COD' using errcode = 'P0001'; end if;
  if o.status not in ('shipped', 'delivered') then raise exception 'NOT_DELIVERED' using errcode = 'P0001'; end if;

  insert into public.payments (order_id, provider, gateway_txn_id, amount, status, paid_at)
  values (o.id, 'cod', 'COD-' || o.order_number, o.total_amount, 'paid', now())
  on conflict (gateway_txn_id) do nothing;

  if o.status = 'shipped' then
    update public.orders set status = 'delivered', updated_at = now() where id = o.id;
    update public.shipments set status = 'delivered', delivered_at = now() where order_id = o.id;
  end if;

  insert into public.audit_logs (admin_user_id, action, entity_type, entity_id, changes_json)
  values (auth.uid(), 'order.cod_paid', 'order', o.order_number, jsonb_build_object('amount', o.total_amount));
  return jsonb_build_object('order_number', o.order_number, 'status', 'delivered');
end $$;

-- ---------------------------------------------------------------------------
-- 8. Admin: products
-- ---------------------------------------------------------------------------
create or replace function public.admin_save_product(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pid uuid := nullif(p->>'id', '')::uuid;
  v_before jsonb;
  cur public.products;
  v_slug text := lower(trim(coalesce(p->>'slug', '')));
  v_name text := trim(coalesce(p->>'name', ''));
  v_status text := coalesce(p->>'status', 'active');
  v_price numeric := (p->>'price')::numeric;
  v_compare numeric := nullif(p->>'compareAt', '')::numeric;
  v_cat uuid;
  v_sizes numeric[];
  v_low int := coalesce(nullif(p->>'lowStock', '')::int, 2);
  cw jsonb;
  cw_id uuid;
  keep_cw uuid[] := '{}';
  sz numeric;
  img jsonb;
  pal jsonb;
  n int := 0;
  m int;
  want int;
  var public.product_variants;
  v_sku text;
  code text;
  key text;
begin
  perform private.require_admin();

  if length(v_name) < 2 or length(v_name) > 80 then raise exception 'BAD_NAME' using errcode = 'P0001'; end if;
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(v_slug) > 60 then raise exception 'BAD_SLUG' using errcode = 'P0001'; end if;
  if v_status not in ('active', 'archived', 'draft') then raise exception 'BAD_STATUS' using errcode = 'P0001'; end if;
  if v_price is null or v_price <= 0 then raise exception 'BAD_PRICE' using errcode = 'P0001'; end if;
  if v_compare is not null and v_compare <= v_price then raise exception 'BAD_COMPARE' using errcode = 'P0001'; end if;
  select id into v_cat from public.categories where slug = p->>'category';
  if v_cat is null then raise exception 'BAD_CATEGORY' using errcode = 'P0001'; end if;
  select array_agg(distinct x::numeric order by x::numeric) into v_sizes from jsonb_array_elements_text(coalesce(p->'sizes', '[]')) x;
  if v_sizes is null or exists (select 1 from unnest(v_sizes) s where s < 15 or s > 55 or s * 2 <> round(s * 2)) then
    raise exception 'BAD_SIZES' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p->'colorways') <> 'array' or jsonb_array_length(p->'colorways') = 0 then
    raise exception 'NO_COLORWAYS' using errcode = 'P0001';
  end if;
  if v_low < 0 or v_low > 50 then raise exception 'BAD_LOW_STOCK' using errcode = 'P0001'; end if;

  if pid is not null then
    select * into cur from public.products where id = pid for update;
    if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
    v_before := to_jsonb(cur);
    if cur.first_activated_at is not null and cur.slug <> v_slug then
      raise exception 'SLUG_LOCKED' using errcode = 'P0001';
    end if;
  end if;
  if exists (select 1 from public.products where slug = v_slug and id is distinct from pid) then
    raise exception 'SLUG_TAKEN' using errcode = 'P0001';
  end if;

  if pid is null then
    insert into public.products (brand_id, category_id, name, slug, base_price, gender)
    values ((select id from public.brands order by created_at limit 1), v_cat, v_name, v_slug, v_price, 'unisex')
    returning id into pid;
  end if;

  update public.products set
    category_id = v_cat, name = v_name, slug = v_slug,
    description = left(trim(coalesce(p->>'description', '')), 2000),
    gender = coalesce(p->>'gender', 'unisex'),
    silhouette = coalesce(p->>'silhouette', 'low'),
    features = coalesce((select array_agg(left(trim(f), 120)) from jsonb_array_elements_text(coalesce(p->'features', '[]')) f where trim(f) <> ''), '{}'),
    base_price = v_price, compare_at_price = v_compare,
    badge = nullif(p->>'badge', ''),
    status = v_status, sizes = v_sizes,
    first_activated_at = case when v_status = 'active' then coalesce(first_activated_at, now()) else first_activated_at end,
    updated_at = now()
  where id = pid;

  for cw in select value from jsonb_array_elements(p->'colorways') loop
    n := n + 1;
    pal := cw->'palette';
    if jsonb_typeof(pal) <> 'object' then raise exception 'BAD_PALETTE' using errcode = 'P0001'; end if;
    foreach key in array array['upper', 'toe', 'heel', 'stripe', 'laces', 'midsole', 'sole', 'outline'] loop
      if coalesce(pal->>key, '') !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'BAD_PALETTE' using errcode = 'P0001'; end if;
    end loop;
    if length(trim(coalesce(cw->>'name', ''))) < 1 then raise exception 'BAD_COLOR_NAME' using errcode = 'P0001'; end if;

    cw_id := nullif(cw->>'id', '')::uuid;
    if cw_id is not null and not exists (select 1 from public.product_colorways where id = cw_id and product_id = pid) then
      cw_id := null;
    end if;
    if cw_id is null then
      insert into public.product_colorways (product_id, color_name, color_hex, palette, sort_order)
      values (pid, trim(cw->>'name'), pal->>'upper', pal, n) returning id into cw_id;
    else
      update public.product_colorways set color_name = trim(cw->>'name'), color_hex = pal->>'upper',
             palette = pal, sort_order = n, is_active = true where id = cw_id;
    end if;
    keep_cw := keep_cw || cw_id;

    delete from public.product_images where colorway_id = cw_id;
    m := 0;
    for img in select value from jsonb_array_elements(coalesce(cw->'images', '[]')) loop
      if coalesce(img->>'url', '') !~ '^https://' then raise exception 'BAD_IMAGE' using errcode = 'P0001'; end if;
      insert into public.product_images (colorway_id, image_url, alt_text, sort_order, is_primary)
      values (cw_id, img->>'url', left(coalesce(img->>'alt', ''), 200), m, m = 0);
      m := m + 1;
    end loop;

    code := upper(left(regexp_replace(trim(cw->>'name'), '[^A-Za-z0-9]', '', 'g'), 4));
    if code = '' then code := 'C' || n; end if;

    foreach sz in array v_sizes loop
      want := nullif(cw->'stock'->>private.size_label(sz), '')::int;
      select * into var from public.product_variants where colorway_id = cw_id and size_eu = sz and width = 'standard' for update;
      if not found then
        v_sku := 'OG-' || upper(v_slug) || '-' || code || '-' || private.size_label(sz);
        if exists (select 1 from public.product_variants where public.product_variants.sku = v_sku) then
          v_sku := v_sku || '-' || upper(substr(md5(cw_id::text), 1, 3));
        end if;
        insert into public.product_variants (colorway_id, sku, size_eu, stock_qty, low_stock_threshold)
        values (cw_id, v_sku, sz, greatest(coalesce(want, 0), 0), v_low);
      else
        if want is not null and want < var.reserved_qty then
          raise exception 'STOCK_BELOW_ORDERS:%:%', var.sku, var.reserved_qty using errcode = 'P0001';
        end if;
        update public.product_variants set stock_qty = coalesce(greatest(want, 0), stock_qty), low_stock_threshold = v_low
         where id = var.id;
      end if;
    end loop;

    -- Sizes dropped from the range: nothing more to sell, keep pairs already in orders.
    update public.product_variants set stock_qty = reserved_qty
     where colorway_id = cw_id and not (size_eu = any (v_sizes));
  end loop;

  -- Colourways removed in the editor: delete if never ordered, otherwise hide.
  delete from public.product_colorways c
   where c.product_id = pid and not (c.id = any (keep_cw))
     and not exists (select 1 from public.order_items oi join public.product_variants v on v.id = oi.variant_id where v.colorway_id = c.id);
  update public.product_colorways set is_active = false
   where product_id = pid and not (id = any (keep_cw));

  insert into public.audit_logs (admin_user_id, action, entity_type, entity_id, changes_json)
  values (auth.uid(), case when v_before is null then 'product.create' else 'product.update' end, 'product', pid::text,
          jsonb_build_object('before', v_before, 'after', p));

  return jsonb_build_object('id', pid, 'slug', v_slug);
end $$;

-- ---------------------------------------------------------------------------
-- 9. Admin: overview numbers (Cairo calendar days)
-- ---------------------------------------------------------------------------
create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  today timestamptz := date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo';
  week timestamptz := today - interval '6 days';
begin
  perform private.require_admin();
  return jsonb_build_object(
    'counts', (select jsonb_object_agg(status, n) from (select status, count(*) n from public.orders group by 1) s),
    'new_cod', (select count(*) from public.orders where status = 'pending' and payment_method = 'cod'),
    'paid_card', (select count(*) from public.orders where status = 'confirmed' and payment_method = 'card'),
    'sales', (select jsonb_build_object(
        'today', coalesce(sum(total_amount) filter (where created_at >= today), 0),
        'today_count', count(*) filter (where created_at >= today),
        'week', coalesce(sum(total_amount) filter (where created_at >= week), 0),
        'week_count', count(*) filter (where created_at >= week))
      from public.orders where created_at >= week and status not in ('cancelled', 'returned', 'pending_payment')),
    'cash', (select jsonb_build_object(
        'today', coalesce(sum(amount) filter (where paid_at >= today), 0),
        'week', coalesce(sum(amount) filter (where paid_at >= week), 0))
      from public.payments where status = 'paid' and paid_at >= week),
    'low_stock', coalesce((select jsonb_agg(x) from (
        select p.id product_id, p.name, c.color_name, v.size_eu, v.stock_qty, v.reserved_qty,
               v.stock_qty - v.reserved_qty as available
          from public.product_variants v
          join public.product_colorways c on c.id = v.colorway_id and c.is_active
          join public.products p on p.id = c.product_id and p.status = 'active'
         where v.size_eu = any (p.sizes) and v.stock_qty - v.reserved_qty <= v.low_stock_threshold
         order by v.stock_qty - v.reserved_qty, p.name, v.size_eu limit 30) x), '[]'::jsonb)
  );
end $$;

revoke execute on function public.admin_set_order_status(text, text, text, text, text) from public, anon;
revoke execute on function public.admin_mark_cod_paid(text) from public, anon;
revoke execute on function public.admin_save_product(jsonb) from public, anon;
revoke execute on function public.admin_overview() from public, anon;
grant execute on function public.admin_set_order_status(text, text, text, text, text) to authenticated;
grant execute on function public.admin_mark_cod_paid(text) to authenticated;
grant execute on function public.admin_save_product(jsonb) to authenticated;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 10. Product photos
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;

create policy "product images: admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_admin()));
create policy "product images: admin update" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));
create policy "product images: admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));

