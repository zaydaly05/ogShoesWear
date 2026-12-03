-- Promo codes customers can type at checkout, and a delivery fee per governorate.

-- ---------------------------------------------------------------------------
-- 1. Delivery fee per governorate (edited in the admin under Delivery)
-- ---------------------------------------------------------------------------
create table if not exists public.shipping_rates (
  governorate text primary key,
  fee numeric(10,2) not null check (fee >= 0 and fee <= 1000),
  sort_order int not null default 0
);
alter table public.shipping_rates enable row level security;
drop policy if exists "shipping: read" on public.shipping_rates;
create policy "shipping: read" on public.shipping_rates for select using (true);
grant select on public.shipping_rates to anon, authenticated;

insert into public.shipping_rates (governorate, fee, sort_order) values
  ('Cairo', 60, 1), ('Giza', 60, 2),
  ('Alexandria', 70, 3), ('Qalyubia', 70, 4),
  ('Dakahlia', 75, 5), ('Sharqia', 75, 6), ('Gharbia', 75, 7), ('Monufia', 75, 8), ('Beheira', 75, 9),
  ('Kafr El Sheikh', 75, 10), ('Damietta', 75, 11), ('Port Said', 75, 12), ('Ismailia', 75, 13), ('Suez', 75, 14),
  ('Faiyum', 85, 15), ('Beni Suef', 85, 16), ('Minya', 85, 17),
  ('Asyut', 100, 18), ('Sohag', 100, 19), ('Qena', 100, 20), ('Luxor', 100, 21), ('Aswan', 100, 22),
  ('Red Sea', 120, 23), ('New Valley', 120, 24), ('Matrouh', 120, 25), ('North Sinai', 120, 26), ('South Sinai', 120, 27)
on conflict (governorate) do nothing;

create or replace function public.admin_set_shipping(p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.require_admin();
  if p ? 'freeOver' then
    if (p->>'freeOver')::numeric < 0 then raise exception 'BAD_FEE' using errcode = 'P0001'; end if;
    update public.store_settings set free_shipping_over = (p->>'freeOver')::numeric;
  end if;
  for r in select value from jsonb_array_elements(coalesce(p->'rates', '[]')) loop
    if (r->>'fee')::numeric is null or (r->>'fee')::numeric < 0 or (r->>'fee')::numeric > 1000 then
      raise exception 'BAD_FEE' using errcode = 'P0001';
    end if;
    update public.shipping_rates set fee = (r->>'fee')::numeric where governorate = r->>'governorate';
  end loop;
end $$;
revoke execute on function public.admin_set_shipping(jsonb) from public, anon;
grant execute on function public.admin_set_shipping(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Promo codes
-- ---------------------------------------------------------------------------
alter table public.promotions add column if not exists once_per_customer boolean not null default false;
alter table public.promotions add column if not exists created_at timestamptz not null default now();

-- What a code is worth, without revealing the list of codes. Checkout shows the
-- discount from this; place_order checks everything again when the order is placed.
create or replace function public.check_promo(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare promo public.promotions;
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = 'P0001'; end if;
  select * into promo from public.promotions
   where code = upper(trim(p_code)) and is_active and discount_type <> 'bogo'
     and (starts_at is null or starts_at <= now()) and (expires_at is null or expires_at > now());
  if not found then raise exception 'INVALID_PROMO' using errcode = 'P0001'; end if;
  if promo.usage_limit is not null and promo.used_count >= promo.usage_limit then
    raise exception 'PROMO_USED_UP' using errcode = 'P0001';
  end if;
  if promo.once_per_customer and exists (select 1 from public.orders o
       where o.user_id = auth.uid() and o.promotion_id = promo.id and o.status <> 'cancelled') then
    raise exception 'PROMO_ALREADY_USED' using errcode = 'P0001';
  end if;
  return jsonb_build_object('code', promo.code, 'type', promo.discount_type, 'value', promo.value, 'minSpend', promo.min_spend);
end $$;
revoke execute on function public.check_promo(text) from public, anon;
grant execute on function public.check_promo(text) to authenticated;

create or replace function public.admin_save_promo(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_code text; v_type text; v_value numeric;
begin
  perform private.require_admin();
  v_code := upper(trim(coalesce(p->>'code', '')));
  v_type := p->>'type';
  v_value := coalesce((p->>'value')::numeric, 0);
  if v_code !~ '^[A-Z0-9_-]{3,20}$' then raise exception 'BAD_CODE' using errcode = 'P0001'; end if;
  if v_type not in ('percent', 'fixed', 'free_shipping') then raise exception 'BAD_TYPE' using errcode = 'P0001'; end if;
  if v_type = 'percent' and (v_value <= 0 or v_value > 90) then raise exception 'BAD_PERCENT' using errcode = 'P0001'; end if;
  if v_type = 'fixed' and v_value <= 0 then raise exception 'BAD_AMOUNT' using errcode = 'P0001'; end if;
  if v_type = 'free_shipping' then v_value := 0; end if;

  if p->>'id' is null then
    insert into public.promotions (code, discount_type, value, min_spend, usage_limit, expires_at, once_per_customer, is_active)
    values (v_code, v_type, v_value, greatest(coalesce((p->>'minSpend')::numeric, 0), 0),
      nullif((p->>'usageLimit')::int, 0), nullif(p->>'expiresAt', '')::timestamptz,
      coalesce((p->>'oncePerCustomer')::boolean, false), true)
    returning id into v_id;
  else
    update public.promotions set
      is_active = coalesce((p->>'active')::boolean, is_active)
    where id = (p->>'id')::uuid returning id into v_id;
    if v_id is null then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  end if;
  return v_id;
exception when unique_violation then
  raise exception 'CODE_TAKEN' using errcode = 'P0001';
end $$;
revoke execute on function public.admin_save_promo(jsonb) from public, anon;
grant execute on function public.admin_save_promo(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. place_order: governorate fee, once-per-customer codes
-- ---------------------------------------------------------------------------
do $$
declare src text; out text;
begin
  src := pg_get_functiondef('public.place_order(jsonb, jsonb, text, text)'::regprocedure);

  out := replace(src,
    E'shipping := case when subtotal >= s.free_shipping_over then 0 else s.shipping_fee end;',
    E'select r.fee into shipping from public.shipping_rates r where r.governorate = trim(p_customer->>''governorate'');\n'
    || E'  if not found then raise exception ''MISSING_DETAILS'' using errcode = ''P0001''; end if;\n'
    || E'  if subtotal >= s.free_shipping_over then shipping := 0; end if;');
  if out = src then raise exception 'place_order shipping patch did not apply'; end if;
  src := out;

  out := replace(src,
    E'if subtotal < promo.min_spend then raise exception ''PROMO_MIN_SPEND'' using errcode = ''P0001''; end if;',
    E'if subtotal < promo.min_spend then raise exception ''PROMO_MIN_SPEND'' using errcode = ''P0001''; end if;\n'
    || E'    if promo.discount_type = ''bogo'' then raise exception ''INVALID_PROMO'' using errcode = ''P0001''; end if;\n'
    || E'    if promo.once_per_customer and exists (select 1 from public.orders o\n'
    || E'         where o.user_id = auth.uid() and o.promotion_id = promo.id and o.status <> ''cancelled'') then\n'
    || E'      raise exception ''PROMO_ALREADY_USED'' using errcode = ''P0001'';\n'
    || E'    end if;');
  if out = src then raise exception 'place_order promo patch did not apply'; end if;
  execute out;
end $$;
