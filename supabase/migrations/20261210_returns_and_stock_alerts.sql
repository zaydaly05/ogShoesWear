-- Returns and exchanges logged by the admin, low-stock alerts on the admin's phone,
-- and "notify me when it's back" for customers. Uses the vault secrets from 20261209.

-- ---------------------------------------------------------------------------
-- 1. Returns and exchanges
-- ---------------------------------------------------------------------------
alter table public.returns add column if not exists quantity int not null default 1 check (quantity > 0);
alter table public.returns add column if not exists note text;
alter table public.returns add column if not exists actor_id uuid references public.profiles(id) on delete set null;
create index if not exists returns_item_idx on public.returns (order_item_id);
create index if not exists returns_exchange_idx on public.returns (exchange_variant_id);

-- p: { order, item (order_items.id), qty, type ('return' | 'exchange'), reason, note,
--      refund (amount given back, returns only), restock (put the pair back on sale, default true),
--      exchangeVariant (product_variants.id sent out instead, exchanges only) }
create or replace function public.admin_log_return(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  it public.order_items;
  v_type text := p->>'type';
  v_qty int := coalesce((p->>'qty')::int, 0);
  v_refund numeric := coalesce(nullif(p->>'refund', '')::numeric, 0);
  v_restock boolean := coalesce((p->>'restock')::boolean, true);
  v_ex uuid := nullif(p->>'exchangeVariant', '')::uuid;
  v_done int;
  v_ex_row public.product_variants;
  v_id uuid;
  v_label text;
  v_all_back boolean;
begin
  perform private.require_admin();
  select * into o from public.orders where order_number = p->>'order' for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  if o.status <> 'delivered' then raise exception 'NOT_DELIVERED' using errcode = 'P0001'; end if;
  select * into it from public.order_items where id = (p->>'item')::uuid and order_id = o.id;
  if not found then raise exception 'BAD_ITEM' using errcode = 'P0001'; end if;
  if v_type not in ('return', 'exchange') then raise exception 'BAD_TYPE' using errcode = 'P0001'; end if;
  if nullif(trim(p->>'reason'), '') is null then raise exception 'NO_REASON' using errcode = 'P0001'; end if;

  select coalesce(sum(quantity), 0) into v_done from public.returns where order_item_id = it.id and status <> 'rejected';
  if v_qty < 1 or v_qty > it.quantity - v_done then raise exception 'BAD_QTY' using errcode = 'P0001'; end if;

  if v_type = 'return' then
    if v_refund < 0 or v_refund > o.total_amount then raise exception 'BAD_REFUND' using errcode = 'P0001'; end if;
    v_ex := null;
  else
    v_refund := 0;
    if v_ex is null then raise exception 'NO_EXCHANGE' using errcode = 'P0001'; end if;
    select * into v_ex_row from public.product_variants where id = v_ex for update;
    if not found then raise exception 'NO_EXCHANGE' using errcode = 'P0001'; end if;
  end if;

  -- The returned pair goes back on sale first, so swapping for the same size and colour works.
  if v_restock and it.variant_id is not null then
    update public.product_variants set stock_qty = stock_qty + v_qty where id = it.variant_id;
  end if;
  if v_type = 'exchange' then
    select * into v_ex_row from public.product_variants where id = v_ex;
    if v_ex_row.stock_qty - v_ex_row.reserved_qty < v_qty then raise exception 'EXCHANGE_SOLD_OUT' using errcode = 'P0001'; end if;
    update public.product_variants set stock_qty = stock_qty - v_qty where id = v_ex;
  end if;

  insert into public.returns (order_item_id, exchange_variant_id, type, reason, status, refund_amount, restocked, quantity, note, actor_id)
  values (it.id, v_ex, v_type, left(trim(p->>'reason'), 200),
    case when v_type = 'exchange' then 'exchanged' when v_refund > 0 then 'refunded' else 'received' end,
    nullif(v_refund, 0), v_restock and it.variant_id is not null, v_qty, left(nullif(trim(p->>'note'), ''), 1000), auth.uid())
  returning id into v_id;

  v_label := v_qty || ' × ' || it.product_name_snapshot || ' (' || it.size_color_snapshot || ')';
  if v_type = 'exchange' then
    select v_label || ' exchanged for ' || pr.name || ', ' || c.color_name || ', EU ' || trim_scale(v.size_eu) into v_label
      from public.product_variants v join public.product_colorways c on c.id = v.colorway_id join public.products pr on pr.id = c.product_id
     where v.id = v_ex;
  else
    v_label := v_label || ' returned' || case when v_refund > 0 then ', refund EGP ' || trim(to_char(v_refund, 'FM999999990.00')) else '' end;
  end if;
  insert into public.order_events (order_id, note, internal, actor_id) values (o.id, v_label, true, auth.uid());

  -- Every pair sent back for a refund: the whole order counts as returned.
  select bool_and(oi.quantity <= coalesce((select sum(r.quantity) from public.returns r
           where r.order_item_id = oi.id and r.type = 'return' and r.status <> 'rejected'), 0))
    into v_all_back from public.order_items oi where oi.order_id = o.id;
  if v_all_back then
    update public.orders set status = 'returned', updated_at = now() where id = o.id;
    update public.shipments set status = 'returned' where order_id = o.id;
    insert into public.order_events (order_id, status, internal, actor_id) values (o.id, 'returned', false, auth.uid());
  end if;

  insert into public.audit_logs (admin_user_id, action, entity_type, entity_id, changes_json)
  values (auth.uid(), 'order.return', 'order', o.order_number,
    jsonb_build_object('item', it.id, 'qty', v_qty, 'type', v_type, 'refund', v_refund, 'restock', v_restock, 'exchange', v_ex));
  return v_id;
end $$;
revoke execute on function public.admin_log_return(jsonb) from public, anon;
grant execute on function public.admin_log_return(jsonb) to authenticated;

-- admin_set_order_status: "Returned or refused" only puts back pairs not already restocked by a logged
-- return, and an order with logged returns can't be stepped back to shipped.
do $$
declare src text; out text;
begin
  src := pg_get_functiondef('public.admin_set_order_status(text, text, text, text, text)'::regprocedure);
  out := replace(src,
    E'elsif nxt = ''returned'' then\n        update public.product_variants pv set stock_qty = pv.stock_qty + x.q\n          from private.order_qty(o.id) x where x.variant_id = pv.id;',
    E'elsif nxt = ''returned'' then\n        update public.product_variants pv set stock_qty = pv.stock_qty + x.q - coalesce((select sum(r.quantity) from public.returns r\n            join public.order_items oi on oi.id = r.order_item_id where oi.order_id = o.id and oi.variant_id = pv.id and r.restocked), 0)\n          from private.order_qty(o.id) x where x.variant_id = pv.id;');
  if out = src then raise exception 'returned patch did not apply'; end if;
  src := out;
  out := replace(src,
    E'when old = ''delivered'' and nxt = ''shipped''   then not cod_paid',
    E'when old = ''delivered'' and nxt = ''shipped''   then not cod_paid and not exists (select 1 from public.returns r join public.order_items oi on oi.id = r.order_item_id where oi.order_id = o.id)');
  if out = src then raise exception 'undo patch did not apply'; end if;
  execute out;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Customers' "notify me when it's back"
-- ---------------------------------------------------------------------------
create table if not exists public.stock_watches (
  user_id uuid not null references public.profiles(id) on delete cascade,
  colorway_id uuid not null references public.product_colorways(id) on delete cascade,
  size_eu numeric(4,1) not null,
  created_at timestamptz not null default now(),
  primary key (user_id, colorway_id, size_eu)
);
create index if not exists stock_watches_variant_idx on public.stock_watches (colorway_id, size_eu);
alter table public.stock_watches enable row level security;
drop policy if exists "watches: own read" on public.stock_watches;
create policy "watches: own read" on public.stock_watches for select to authenticated using (user_id = auth.uid() or public.is_staff());
revoke all on public.stock_watches from anon;
grant select on public.stock_watches to authenticated;

-- Any signed-in customer can register a phone or browser for their own notifications.
create or replace function public.push_subscribe(p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = 'P0001'; end if;
  if coalesce(p->>'endpoint', '') !~ '^https://' or length(p->>'endpoint') > 1000
     or coalesce(p->>'p256dh', '') = '' or length(p->>'p256dh') > 200
     or coalesce(p->>'auth', '') = '' or length(p->>'auth') > 100 then
    raise exception 'BAD_SUBSCRIPTION' using errcode = 'P0001';
  end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth, device)
  values (p->>'endpoint', auth.uid(), p->>'p256dh', p->>'auth', left(p->>'device', 200))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, device = excluded.device;
end $$;
revoke execute on function public.push_subscribe(jsonb) from public, anon;
grant execute on function public.push_subscribe(jsonb) to authenticated;

create or replace function public.watch_stock(p_colorway uuid, p_size numeric, p_on boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = 'P0001'; end if;
  if not p_on then
    delete from public.stock_watches where user_id = auth.uid() and colorway_id = p_colorway and size_eu = p_size;
    return;
  end if;
  if not exists (select 1 from public.product_colorways c join public.products pr on pr.id = c.product_id
                  where c.id = p_colorway and c.is_active and pr.status = 'active' and p_size = any(pr.sizes)) then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;
  if (select count(*) from public.stock_watches where user_id = auth.uid()) >= 30 then
    raise exception 'TOO_MANY_WATCHES' using errcode = 'P0001';
  end if;
  insert into public.stock_watches (user_id, colorway_id, size_eu) values (auth.uid(), p_colorway, p_size)
  on conflict do nothing;
end $$;
revoke execute on function public.watch_stock(uuid, numeric, boolean) from public, anon;
grant execute on function public.watch_stock(uuid, numeric, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Stock alerts: low and sold out (to the admin), back in stock (to watchers)
-- ---------------------------------------------------------------------------
create table if not exists public.stock_alerts (
  id bigint generated always as identity primary key,
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  kind text not null check (kind in ('low', 'out', 'back')),
  available int not null,
  created_at timestamptz not null default now()
);
create index if not exists stock_alerts_created_idx on public.stock_alerts (created_at desc);
create index if not exists stock_alerts_variant_idx on public.stock_alerts (variant_id);
alter table public.stock_alerts enable row level security;
drop policy if exists "stock alerts: staff read" on public.stock_alerts;
create policy "stock alerts: staff read" on public.stock_alerts for select to authenticated using (public.is_staff());
revoke all on public.stock_alerts from anon;
grant select on public.stock_alerts to authenticated;

create or replace function private.on_stock_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  was int := case when tg_op = 'INSERT' then 0 else old.stock_qty - old.reserved_qty end;
  now_ int := new.stock_qty - new.reserved_qty;
  lim int := coalesce(new.low_stock_threshold, 2);
  v_kind text;
  v_id bigint; v_url text; v_secret text;
begin
  if now_ <= 0 and was > 0 then v_kind := 'out';
  elsif now_ > 0 and now_ <= lim and was > lim then v_kind := 'low';
  elsif now_ > 0 and was <= 0 and exists (select 1 from public.stock_watches w
          where w.colorway_id = new.colorway_id and w.size_eu = new.size_eu) then v_kind := 'back';
  else return null;
  end if;

  insert into public.stock_alerts (variant_id, kind, available) values (new.id, v_kind, greatest(now_, 0)) returning id into v_id;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'site_url' limit 1;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_secret' limit 1;
  if v_url is not null and v_secret is not null then
    perform net.http_post(
      url := rtrim(v_url, '/') || '/api/push/stock',
      body := jsonb_build_object('alert', v_id),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-og-secret', v_secret),
      timeout_milliseconds := 8000);
  end if;
  return null;
exception when others then
  -- An alert must never block an order or a stock edit.
  raise warning 'stock alert failed: %', sqlerrm;
  return null;
end $$;

drop trigger if exists stock_change_alert on public.product_variants;
create trigger stock_change_alert
  after insert or update of stock_qty, reserved_qty on public.product_variants
  for each row execute function private.on_stock_change();

-- Called by the website's push sender with the shared secret. For "back in stock" it also
-- clears the watches it hands out, so each customer is told once.
create or replace function public.push_stock_payload(p_secret text, p_alert bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.stock_alerts; v jsonb; subs jsonb; v_cw uuid; v_size numeric;
begin
  if not private.push_secret_ok(p_secret) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into a from public.stock_alerts where id = p_alert;
  if not found then return null; end if;

  select jsonb_build_object('name', pr.name, 'nameAr', pr.name_ar, 'colour', c.color_name, 'size', pv.size_eu,
           'slug', pr.slug, 'available', a.available, 'kind', a.kind, 'onSale', pr.status = 'active' and c.is_active,
           'ci', (select count(*) from public.product_colorways c2 where c2.product_id = c.product_id and c2.is_active and c2.sort_order < c.sort_order)),
         c.id, pv.size_eu
    into v, v_cw, v_size
    from public.product_variants pv join public.product_colorways c on c.id = pv.colorway_id join public.products pr on pr.id = c.product_id
   where pv.id = a.variant_id;
  if v is null then return null; end if;

  if a.kind = 'back' then
    with gone as (
      delete from public.stock_watches w where w.colorway_id = v_cw and w.size_eu = v_size returning w.user_id
    )
    select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
      into subs from public.push_subscriptions s where s.user_id in (select user_id from gone);
    if not (v->>'onSale')::boolean then subs := '[]'::jsonb; end if;
  else
    select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
      into subs from public.push_subscriptions s join public.profiles pr on pr.id = s.user_id
     where pr.role in ('admin', 'owner') and coalesce(pr.is_active, true);
  end if;
  return jsonb_build_object('item', v, 'subs', subs);
end $$;
revoke execute on function public.push_stock_payload(text, bigint) from public;
grant execute on function public.push_stock_payload(text, bigint) to anon, authenticated;

-- The back-in-stock message goes out in the language the customer was using when they asked.
alter table public.stock_watches add column if not exists locale text not null default 'en' check (locale in ('en', 'ar'));
drop function if exists public.watch_stock(uuid, numeric, boolean);
create or replace function public.watch_stock(p_colorway uuid, p_size numeric, p_on boolean default true, p_locale text default 'en')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = 'P0001'; end if;
  if not p_on then
    delete from public.stock_watches where user_id = auth.uid() and colorway_id = p_colorway and size_eu = p_size;
    return;
  end if;
  if not exists (select 1 from public.product_colorways c join public.products pr on pr.id = c.product_id
                  where c.id = p_colorway and c.is_active and pr.status = 'active' and p_size = any(pr.sizes)) then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;
  if (select count(*) from public.stock_watches where user_id = auth.uid()) >= 30 then
    raise exception 'TOO_MANY_WATCHES' using errcode = 'P0001';
  end if;
  insert into public.stock_watches (user_id, colorway_id, size_eu, locale)
  values (auth.uid(), p_colorway, p_size, case when p_locale = 'ar' then 'ar' else 'en' end)
  on conflict (user_id, colorway_id, size_eu) do update set locale = excluded.locale;
end $$;
revoke execute on function public.watch_stock(uuid, numeric, boolean, text) from public, anon;
grant execute on function public.watch_stock(uuid, numeric, boolean, text) to authenticated;

do $$
declare src text; out text;
begin
  src := pg_get_functiondef('public.push_stock_payload(text, bigint)'::regprocedure);
  out := replace(src, 'returning w.user_id', 'returning w.user_id, w.locale');
  out := replace(out,
    $r$select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
      into subs from public.push_subscriptions s where s.user_id in (select user_id from gone);$r$,
    $r$select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'locale', g.locale)), '[]'::jsonb)
      into subs from public.push_subscriptions s join (select user_id, max(locale) as locale from gone group by user_id) g on g.user_id = s.user_id;$r$);
  if out = src or out not like '%g.locale%' then raise exception 'payload locale patch did not apply'; end if;
  execute out;
end $$;

-- Arabic colour name for the customer's message, and the product id for the admin's link.
do $$
declare src text; out text;
begin
  src := pg_get_functiondef('public.push_stock_payload(text, bigint)'::regprocedure);
  out := replace(src, $r$'colour', c.color_name,$r$, $r$'colour', c.color_name, 'colourAr', c.color_name_ar, 'id', pr.id,$r$);
  if out = src then raise exception 'payload colour patch did not apply'; end if;
  execute out;
end $$;
