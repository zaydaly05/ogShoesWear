-- Order updates on customers' phones, flags for customers who refuse cash orders,
-- and the admin's sales report. Uses the vault secrets from 20261209.

-- ---------------------------------------------------------------------------
-- 1. Order updates on the customer's phone
-- ---------------------------------------------------------------------------
alter table public.push_subscriptions add column if not exists locale text not null default 'en' check (locale in ('en', 'ar'));

create or replace function public.push_subscribe(p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = 'P0001'; end if;
  if coalesce(p->>'endpoint', '') !~ '^https://' or length(p->>'endpoint') > 1000
     or coalesce(p->>'p256dh', '') = '' or length(p->>'p256dh') > 200
     or coalesce(p->>'auth', '') = '' or length(p->>'auth') > 100 then
    raise exception 'BAD_SUBSCRIPTION' using errcode = 'P0001';
  end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth, device, locale)
  values (p->>'endpoint', auth.uid(), p->>'p256dh', p->>'auth', left(p->>'device', 200), case when p->>'locale' = 'ar' then 'ar' else 'en' end)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
    device = excluded.device, locale = excluded.locale;
end $$;
revoke execute on function public.push_subscribe(jsonb) from public, anon;
grant execute on function public.push_subscribe(jsonb) to authenticated;

create table if not exists public.order_updates (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  created_at timestamptz not null default now(),
  unique (order_id, status)
);
alter table public.order_updates enable row level security;
drop policy if exists "order updates: staff read" on public.order_updates;
create policy "order updates: staff read" on public.order_updates for select to authenticated using (public.is_staff());
revoke all on public.order_updates from anon;
grant select on public.order_updates to authenticated;

-- At commit, so a shipment's courier and tracking number are in place.
create or replace function private.on_order_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_url text; v_secret text; v_status text;
begin
  select status into v_status from public.orders where id = new.id;
  if new.user_id is null or v_status is distinct from new.status
     or new.status not in ('confirmed', 'shipped', 'delivered', 'cancelled')
     or old.status = new.status
     or (new.status = 'cancelled' and old.status = 'pending_payment') then
    return null;
  end if;
  insert into public.order_updates (order_id, status) values (new.id, new.status)
  on conflict (order_id, status) do nothing returning id into v_id;
  if v_id is null then return null; end if;

  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'site_url' limit 1;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_secret' limit 1;
  if v_url is not null and v_secret is not null then
    perform net.http_post(
      url := rtrim(v_url, '/') || '/api/push/order-update',
      body := jsonb_build_object('alert', v_id),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-og-secret', v_secret),
      timeout_milliseconds := 8000);
  end if;
  return null;
exception when others then
  raise warning 'order update alert failed: %', sqlerrm;
  return null;
end $$;

drop trigger if exists order_update_alert on public.orders;
create constraint trigger order_update_alert
  after update of status on public.orders
  deferrable initially deferred
  for each row execute function private.on_order_update();

create or replace function public.push_order_payload(p_secret text, p_alert bigint)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u public.order_updates; o public.orders;
begin
  if not private.push_secret_ok(p_secret) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into u from public.order_updates where id = p_alert;
  if not found then return null; end if;
  select * into o from public.orders where id = u.order_id;
  if not found or o.user_id is null then return null; end if;
  return jsonb_build_object(
    'order', jsonb_build_object('number', o.order_number, 'status', u.status, 'firstName', split_part(o.customer_name, ' ', 1),
      'total', o.total_amount, 'method', o.payment_method,
      'paid', exists (select 1 from public.payments pm where pm.order_id = o.id and pm.status = 'paid'),
      'carrier', (select s.carrier from public.shipments s where s.order_id = o.id limit 1),
      'tracking', (select s.tracking_number from public.shipments s where s.order_id = o.id limit 1)),
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'locale', s.locale))
      from public.push_subscriptions s where s.user_id = o.user_id), '[]'::jsonb));
end $$;
revoke execute on function public.push_order_payload(text, bigint) from public;
grant execute on function public.push_order_payload(text, bigint) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Customers who refuse cash orders
-- ---------------------------------------------------------------------------
alter table public.orders add column if not exists refused boolean not null default false;
create index if not exists orders_refused_phone_idx on public.orders (customer_phone) where refused;
create index if not exists orders_refused_user_idx on public.orders (user_id) where refused;

-- Orders already sent back before they were delivered count as refused.
update public.orders o set refused = true
 where o.status = 'returned' and not o.refused
   and not exists (select 1 from public.shipments s where s.order_id = o.id and s.delivered_at is not null)
   and not exists (select 1 from public.returns r join public.order_items oi on oi.id = r.order_item_id where oi.order_id = o.id);

create table if not exists public.customer_flags (
  customer_phone text primary key,
  require_card boolean not null default false,
  note text,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);
alter table public.customer_flags enable row level security;
drop policy if exists "flags: staff read" on public.customer_flags;
create policy "flags: staff read" on public.customer_flags for select to authenticated using (public.is_staff());
revoke all on public.customer_flags from anon;
grant select on public.customer_flags to authenticated;

create or replace function public.admin_flag_customer(p_phone text, p_require_card boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_phone !~ '^01[0125][0-9]{8}$' then raise exception 'INVALID_PHONE' using errcode = 'P0001'; end if;
  insert into public.customer_flags (customer_phone, require_card, note, updated_at, updated_by)
  values (p_phone, p_require_card, left(nullif(trim(p_note), ''), 500), now(), auth.uid())
  on conflict (customer_phone) do update set require_card = excluded.require_card, note = excluded.note,
    updated_at = now(), updated_by = auth.uid();
  insert into public.audit_logs (admin_user_id, action, entity_type, entity_id, changes_json)
  values (auth.uid(), 'customer.flag', 'phone', p_phone, jsonb_build_object('requireCard', p_require_card, 'note', p_note));
end $$;
revoke execute on function public.admin_flag_customer(text, boolean, text) from public, anon;
grant execute on function public.admin_flag_customer(text, boolean, text) to authenticated;

do $$
declare src text; out text;
begin
  -- "Returned or refused" on a shipped order means the customer refused it at the door.
  src := pg_get_functiondef('public.admin_set_order_status(text, text, text, text, text)'::regprocedure);
  out := replace(src,
    E'      update public.orders set status = nxt, updated_at = now() where id = o.id;\n',
    E'      update public.orders set status = nxt, updated_at = now(), refused = (nxt = ''returned'' and old = ''shipped'') or (refused and nxt = ''returned'') where id = o.id;\n');
  if out = src then raise exception 'refused patch did not apply'; end if;
  execute out;

  -- Cash on delivery is turned off for phones the admin flagged, and for customers who ordered with one.
  src := pg_get_functiondef('public.place_order(jsonb, jsonb, text, text)'::regprocedure);
  out := replace(src,
    E'    raise exception ''RATE_LIMITED'' using errcode = ''P0001'';\n  end if;\n',
    E'    raise exception ''RATE_LIMITED'' using errcode = ''P0001'';\n  end if;\n\n'
    || E'  if p_payment_method = ''cod'' and exists (select 1 from public.customer_flags f where f.require_card\n'
    || E'       and (f.customer_phone = phone or f.customer_phone in (select o.customer_phone from public.orders o where o.user_id = auth.uid()))) then\n'
    || E'    raise exception ''CARD_REQUIRED'' using errcode = ''P0001'';\n  end if;\n');
  if out = src then raise exception 'place_order card patch did not apply'; end if;
  execute out;

  -- The new-order notification mentions earlier refusals.
  src := pg_get_functiondef('public.push_alert_payload(text, bigint)'::regprocedure);
  out := replace(src, $r$'pairs', a.pairs)$r$,
    $r$'pairs', a.pairs, 'refused', (select count(*) from public.orders o2 join public.orders o1 on o1.id = a.order_id
       where o2.refused and o2.id <> o1.id and (o2.customer_phone = o1.customer_phone or o2.user_id = o1.user_id)))$r$);
  if out = src then raise exception 'alert payload patch did not apply'; end if;
  execute out;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Sales report (days are Cairo days)
-- ---------------------------------------------------------------------------
create or replace function public.admin_report(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.require_admin();
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 731 then
    raise exception 'BAD_RANGE' using errcode = 'P0001';
  end if;

  with o as (
    select * from public.orders
     where (created_at at time zone 'Africa/Cairo')::date between p_from and p_to
       and status not in ('pending_payment', 'cancelled')
  ),
  items as (
    select oi.*, o.refused from public.order_items oi join o on o.id = oi.order_id
  ),
  logged as (
    select r.*, it.product_name_snapshot, it.unit_price from public.returns r join items it on it.id = r.order_item_id where r.status <> 'rejected'
  ),
  whole_returns as (
    -- Sent back whole after delivery with "Returned or refused" (not item by item).
    select o.* from o where o.status = 'returned' and not o.refused
       and not exists (select 1 from logged l join public.order_items oi on oi.id = l.order_item_id where oi.order_id = o.id)
  )
  select jsonb_build_object(
    'orders', (select count(*) from o),
    'gross', (select coalesce(sum(total_amount), 0) from o),
    'pairs', (select coalesce(sum(quantity), 0) from items),
    'delivery', (select coalesce(sum(shipping_cost), 0) from o),
    'discounts', (select coalesce(sum(discount_amount), 0) from o),
    'refusedOrders', (select count(*) from o where refused),
    'refusedValue', (select coalesce(sum(total_amount), 0) from o where refused),
    'refunds', (select coalesce(sum(refund_amount), 0) from logged) + (select coalesce(sum(total_amount), 0) from whole_returns),
    'cancelled', (select count(*) from public.orders x where (x.created_at at time zone 'Africa/Cairo')::date between p_from and p_to
                    and x.status = 'cancelled' and x.payment_method = 'cod'),
    'codOrders', (select count(*) from o where payment_method = 'cod'),
    'codShipped', (select count(*) from o where payment_method = 'cod' and status in ('shipped', 'delivered', 'returned')),
    'methods', (select coalesce(jsonb_agg(jsonb_build_object('method', payment_method, 'orders', n, 'value', v)), '[]'::jsonb)
                  from (select payment_method, count(*) n, sum(total_amount) v from o group by 1) m),
    'days', (select jsonb_agg(jsonb_build_object('day', d::date, 'orders', coalesce(n, 0), 'value', coalesce(v, 0)) order by d)
               from generate_series(p_from, p_to, interval '1 day') d
               left join (select (created_at at time zone 'Africa/Cairo')::date as dy, count(*) n, sum(total_amount) v from o group by 1) x on x.dy = d::date),
    'products', (select coalesce(jsonb_agg(p order by (p->>'pairs')::int desc, (p->>'value')::numeric desc), '[]'::jsonb) from (
                   select jsonb_build_object('name', product_name_snapshot, 'pairs', sum(quantity), 'value', sum(unit_price * quantity),
                     'back', coalesce((select sum(l.quantity) from logged l where l.product_name_snapshot = i.product_name_snapshot), 0)
                       + coalesce((select sum(i2.quantity) from items i2 join whole_returns w on w.id = i2.order_id where i2.product_name_snapshot = i.product_name_snapshot), 0),
                     'refused', coalesce(sum(quantity) filter (where refused), 0)) p
                   from items i group by product_name_snapshot) t),
    'sizes', (select coalesce(jsonb_agg(jsonb_build_object('size', trim_scale(size_eu), 'pairs', n) order by size_eu), '[]'::jsonb)
                from (select pv.size_eu, sum(i.quantity) n from items i join public.product_variants pv on pv.id = i.variant_id group by 1) s),
    'sellOuts', (select coalesce(jsonb_agg(x order by (x->>'times')::int desc, x->>'name'), '[]'::jsonb) from (
                   select jsonb_build_object('name', pr.name, 'colour', c.color_name, 'size', trim_scale(pv.size_eu), 'times', count(*),
                     'availableNow', max(pv.stock_qty - pv.reserved_qty)) x
                     from public.stock_alerts sa join public.product_variants pv on pv.id = sa.variant_id
                     join public.product_colorways c on c.id = pv.colorway_id join public.products pr on pr.id = c.product_id
                    where sa.kind = 'out' and (sa.created_at at time zone 'Africa/Cairo')::date between p_from and p_to
                    group by pr.name, c.color_name, pv.size_eu limit 20) y),
    'promos', (select coalesce(jsonb_agg(x order by (x->>'orders')::int desc), '[]'::jsonb) from (
                 select jsonb_build_object('code', pm.code, 'orders', count(*), 'discount', sum(o.discount_amount), 'value', sum(o.total_amount)) x
                   from o join public.promotions pm on pm.id = o.promotion_id group by pm.code) y),
    'governorates', (select coalesce(jsonb_agg(x order by (x->>'orders')::int desc), '[]'::jsonb) from (
                       select jsonb_build_object('name', shipping_address_snapshot->>'governorate', 'orders', count(*), 'value', sum(total_amount),
                         'refused', count(*) filter (where refused)) x
                         from o group by shipping_address_snapshot->>'governorate') y)
  ) into r;
  return r;
end $$;
revoke execute on function public.admin_report(date, date) from public, anon;
grant execute on function public.admin_report(date, date) to authenticated;
