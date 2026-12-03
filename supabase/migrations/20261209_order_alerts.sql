-- New-order alerts: a live feed for the admin dashboard and phone notifications.
-- Needs two vault secrets (set once, never committed):
--   select vault.create_secret('<random>', 'push_secret');            -- same value as PUSH_SECRET in Vercel
--   select vault.create_secret('https://og-shoeswear.vercel.app', 'site_url');

create extension if not exists pg_net;

-- One row each time an order needs packing: cash orders when placed, card orders once paid.
create table if not exists public.order_alerts (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  order_number text not null,
  customer_name text not null,
  governorate text,
  total numeric(10,2) not null,
  payment_method text not null,
  pairs int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists order_alerts_created_idx on public.order_alerts (created_at desc);
create index if not exists order_alerts_order_idx on public.order_alerts (order_id);
alter table public.order_alerts enable row level security;
drop policy if exists "alerts: staff read" on public.order_alerts;
create policy "alerts: staff read" on public.order_alerts for select to authenticated using (public.is_staff());
revoke all on public.order_alerts from anon;
grant select on public.order_alerts to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.order_alerts;
exception when duplicate_object then null; end $$;

-- Phones and browsers that asked for order notifications (admins only).
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  device text,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "push: own read" on public.push_subscriptions;
create policy "push: own read" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
revoke all on public.push_subscriptions from anon;
grant select on public.push_subscriptions to authenticated;

create or replace function public.admin_push_subscribe(p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if coalesce(p->>'endpoint', '') !~ '^https://' or length(p->>'endpoint') > 1000
     or coalesce(p->>'p256dh', '') = '' or coalesce(p->>'auth', '') = '' then
    raise exception 'BAD_SUBSCRIPTION' using errcode = 'P0001';
  end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth, device)
  values (p->>'endpoint', auth.uid(), p->>'p256dh', p->>'auth', left(p->>'device', 200))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, device = excluded.device;
end $$;
revoke execute on function public.admin_push_subscribe(jsonb) from public, anon;
grant execute on function public.admin_push_subscribe(jsonb) to authenticated;

create or replace function public.admin_push_unsubscribe(p_endpoint text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
end $$;
revoke execute on function public.admin_push_unsubscribe(text) from public, anon;
grant execute on function public.admin_push_unsubscribe(text) to authenticated;

create or replace function private.push_secret_ok(p_secret text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(length(p_secret) >= 32 and p_secret = (select decrypted_secret from vault.decrypted_secrets where name = 'push_secret' limit 1), false);
$$;

-- Called by the website's push sender (with the shared secret): the alert to send and where to send it.
create or replace function public.push_alert_payload(p_secret text, p_alert bigint)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a public.order_alerts;
begin
  if not private.push_secret_ok(p_secret) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into a from public.order_alerts where id = p_alert;
  if not found then return null; end if;
  return jsonb_build_object(
    'order', jsonb_build_object('number', a.order_number, 'name', a.customer_name, 'governorate', a.governorate,
      'total', a.total, 'method', a.payment_method, 'pairs', a.pairs),
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
      from public.push_subscriptions s join public.profiles pr on pr.id = s.user_id
      where pr.role in ('admin', 'owner') and coalesce(pr.is_active, true)), '[]'::jsonb));
end $$;
revoke execute on function public.push_alert_payload(text, bigint) from public;
grant execute on function public.push_alert_payload(text, bigint) to anon, authenticated;

-- Removes a phone the push service says no longer exists.
create or replace function public.push_forget(p_secret text, p_endpoint text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.push_secret_ok(p_secret) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
end $$;
revoke execute on function public.push_forget(text, text) from public;
grant execute on function public.push_forget(text, text) to anon, authenticated;

-- Fires at commit (so the order's items are in place) when an order becomes ready to pack.
create or replace function private.on_order_ready()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_url text; v_secret text;
begin
  if not ((tg_op = 'INSERT' and new.status = 'pending')
       or (tg_op = 'UPDATE' and old.status = 'pending_payment' and new.status in ('pending', 'confirmed'))) then
    return null;
  end if;
  if exists (select 1 from public.order_alerts where order_id = new.id) then return null; end if;
  insert into public.order_alerts (order_id, order_number, customer_name, governorate, total, payment_method, pairs)
  values (new.id, new.order_number, new.customer_name, new.shipping_address_snapshot->>'governorate', new.total_amount, new.payment_method,
    coalesce((select sum(quantity) from public.order_items i where i.order_id = new.id), 0))
  returning id into v_id;

  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'site_url' limit 1;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_secret' limit 1;
  if v_url is not null and v_secret is not null then
    perform net.http_post(
      url := rtrim(v_url, '/') || '/api/push/new-order',
      body := jsonb_build_object('alert', v_id),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-og-secret', v_secret),
      timeout_milliseconds := 8000);
  end if;
  return null;
exception when others then
  -- An alert must never block an order.
  raise warning 'order alert failed: %', sqlerrm;
  return null;
end $$;

drop trigger if exists order_ready_alert on public.orders;
create constraint trigger order_ready_alert
  after insert or update of status on public.orders
  deferrable initially deferred
  for each row execute function private.on_order_ready();
