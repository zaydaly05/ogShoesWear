-- Card payments through a hosted payment page.
-- Card orders hold their stock for 60 minutes while the customer pays.
-- Payment results can only be recorded by the store's server, which proves
-- itself with a random token kept in private.app_secrets (never exposed).

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.app_secrets (name text primary key, value text not null);
revoke all on private.app_secrets from public, anon, authenticated;
insert into private.app_secrets(name, value)
values ('payment_server_token', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (name) do nothing;

alter table public.orders
  add column if not exists payment_expires_at timestamptz,
  add column if not exists gateway_intention_id text,
  add column if not exists gateway_order_id text;
create index if not exists orders_pending_payment_idx on public.orders (payment_expires_at) where status = 'pending_payment';
create index if not exists orders_gateway_order_id_idx on public.orders (gateway_order_id);

create or replace function private.check_server_token(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_token is null or p_token <> (select value from private.app_secrets where name = 'payment_server_token') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
end $$;

-- Put stock back for one unpaid card order and cancel it.
create or replace function private.release_order(p_order_id uuid, p_reason text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found or o.status <> 'pending_payment' then return false; end if;
  update public.product_variants pv set stock_qty = pv.stock_qty + oi.quantity
    from public.order_items oi where oi.order_id = o.id and oi.variant_id = pv.id;
  if o.promotion_id is not null then
    update public.promotions set used_count = greatest(used_count - 1, 0) where id = o.promotion_id;
  end if;
  update public.orders set status = 'cancelled',
    notes = concat_ws(E'\n', notes, p_reason), updated_at = now() where id = o.id;
  return true;
end $$;

create or replace function private.release_expired_orders() returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select id from public.orders
            where status = 'pending_payment' and payment_expires_at < now()
            order by payment_expires_at limit 50
            for update skip locked loop
    if private.release_order(r.id, 'Card payment not completed in time; stock released.') then n := n + 1; end if;
  end loop;
  return n;
end $$;

drop function if exists public.place_order(jsonb, jsonb, text);

create or replace function public.place_order(p_items jsonb, p_customer jsonb, p_promo text default null, p_payment_method text default 'cod')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s public.store_settings;
  it jsonb;
  v record;
  qty int;
  subtotal numeric(10,2) := 0;
  shipping numeric(10,2);
  discount numeric(10,2) := 0;
  promo public.promotions;
  phone text;
  order_id uuid;
  order_no text;
  lines jsonb := '[]'::jsonb;
  line jsonb;
begin
  if p_payment_method not in ('cod', 'card') then
    raise exception 'INVALID_METHOD' using errcode = 'P0001';
  end if;

  perform private.release_expired_orders();

  select * into s from public.store_settings limit 1;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_BAG' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_items) > 15 then
    raise exception 'TOO_MANY_LINES' using errcode = 'P0001';
  end if;

  phone := regexp_replace(coalesce(p_customer->>'phone',''), '[\s\-()]', '', 'g');
  if phone ~ '^\+20' then phone := '0' || substr(phone, 4); end if;
  if phone ~ '^0020' then phone := '0' || substr(phone, 5); end if;
  if phone !~ '^01[0125][0-9]{8}$' then
    raise exception 'INVALID_PHONE' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(p_customer->>'name',''))) < 2
     or length(trim(coalesce(p_customer->>'governorate',''))) < 2
     or length(trim(coalesce(p_customer->>'city',''))) < 2
     or length(trim(coalesce(p_customer->>'address',''))) < 4 then
    raise exception 'MISSING_DETAILS' using errcode = 'P0001';
  end if;

  if (select count(*) from public.orders o where o.customer_phone = phone and o.created_at > now() - interval '1 hour')
       >= s.max_orders_per_phone_per_hour then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;

  for it in select value from jsonb_array_elements(p_items) order by value->>'variant_id' loop
    qty := (it->>'qty')::int;
    if qty is null or qty < 1 or qty > 10 then
      raise exception 'INVALID_QTY' using errcode = 'P0001';
    end if;

    select pv.id, pv.sku, pv.size_eu, pv.stock_qty, pv.reserved_qty,
           coalesce(pv.price_override, p.base_price) as price,
           p.name as product_name, c.color_name
      into v
      from public.product_variants pv
      join public.product_colorways c on c.id = pv.colorway_id and c.is_active
      join public.products p on p.id = c.product_id and p.status = 'active'
     where pv.id = (it->>'variant_id')::uuid
     for update of pv;

    if not found then
      raise exception 'UNAVAILABLE' using errcode = 'P0001';
    end if;
    if v.stock_qty - v.reserved_qty < qty then
      raise exception 'OUT_OF_STOCK:%', v.sku using errcode = 'P0001';
    end if;

    update public.product_variants set stock_qty = stock_qty - qty where id = v.id;

    subtotal := subtotal + v.price * qty;
    lines := lines || jsonb_build_object(
      'variant_id', v.id, 'sku', v.sku, 'name', v.product_name,
      'desc', v.color_name || ', EU ' || trim(to_char(v.size_eu, 'FM990.9')),
      'price', v.price, 'qty', qty);
  end loop;

  shipping := case when subtotal >= s.free_shipping_over then 0 else s.shipping_fee end;

  if p_promo is not null and length(trim(p_promo)) > 0 then
    select * into promo from public.promotions
     where code = upper(trim(p_promo)) and is_active
       and (starts_at is null or starts_at <= now())
       and (expires_at is null or expires_at > now())
     for update;
    if not found then raise exception 'INVALID_PROMO' using errcode = 'P0001'; end if;
    if promo.usage_limit is not null and promo.used_count >= promo.usage_limit then
      raise exception 'PROMO_USED_UP' using errcode = 'P0001';
    end if;
    if subtotal < promo.min_spend then raise exception 'PROMO_MIN_SPEND' using errcode = 'P0001'; end if;
    discount := case promo.discount_type
      when 'percent' then round(subtotal * least(promo.value, 100) / 100, 2)
      when 'fixed' then least(promo.value, subtotal)
      when 'free_shipping' then shipping
      else 0 end;
    update public.promotions set used_count = used_count + 1 where id = promo.id;
  end if;

  order_no := 'OG-' || to_char(now() at time zone 'Africa/Cairo', 'YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));

  insert into public.orders (order_number, user_id, promotion_id, status, payment_method, currency,
    subtotal, shipping_cost, discount_amount, total_amount,
    customer_name, customer_phone, customer_email, shipping_address_snapshot, notes, payment_expires_at)
  values (order_no, auth.uid(), promo.id,
    case when p_payment_method = 'card' then 'pending_payment' else 'pending' end,
    p_payment_method, s.currency,
    subtotal, shipping, discount, subtotal + shipping - discount,
    trim(p_customer->>'name'), phone, nullif(trim(coalesce(p_customer->>'email','')), ''),
    jsonb_build_object('governorate', trim(p_customer->>'governorate'), 'city', trim(p_customer->>'city'),
                       'address', trim(p_customer->>'address'), 'country', 'EG'),
    left(nullif(trim(coalesce(p_customer->>'notes','')), ''), 500),
    case when p_payment_method = 'card' then now() + interval '60 minutes' end)
  returning id into order_id;

  for line in select value from jsonb_array_elements(lines) loop
    insert into public.order_items (order_id, variant_id, sku_snapshot, product_name_snapshot, size_color_snapshot, unit_price, quantity)
    values (order_id, (line->>'variant_id')::uuid, line->>'sku', line->>'name', line->>'desc', (line->>'price')::numeric, (line->>'qty')::int);
  end loop;

  return jsonb_build_object('order_number', order_no, 'subtotal', subtotal, 'shipping', shipping,
                            'discount', discount, 'total', subtotal + shipping - discount,
                            'lines', lines);
end $$;

-- Server only: link the payment session to the order.
create or replace function public.payment_attach(p_token text, p_order_number text, p_intention_id text, p_gateway_order_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_server_token(p_token);
  update public.orders set gateway_intention_id = p_intention_id, gateway_order_id = p_gateway_order_id, updated_at = now()
   where order_number = p_order_number and payment_method = 'card';
end $$;

-- Server only: the payment page could not be opened, so give the stock back now.
create or replace function public.payment_abandon(p_token text, p_order_number text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare oid uuid;
begin
  perform private.check_server_token(p_token);
  select id into oid from public.orders where order_number = p_order_number;
  if oid is null then return false; end if;
  return private.release_order(oid, 'Payment page could not be opened; stock released.');
end $$;

-- Server only: record a verified card transaction. Safe to call twice for the same transaction.
create or replace function public.payment_record(p_token text, p_order_number text, p_gateway_order_id text,
  p_txn_id text, p_success boolean, p_pending boolean, p_amount_cents bigint, p_currency text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  it record;
  ok boolean;
  inserted int;
begin
  perform private.check_server_token(p_token);

  select * into o from public.orders
   where (p_order_number is not null and order_number = p_order_number)
      or (p_order_number is null and p_gateway_order_id is not null and gateway_order_id = p_gateway_order_id)
   for update;
  if not found then return jsonb_build_object('result', 'unknown_order'); end if;

  ok := p_success and not p_pending
        and p_amount_cents = round(o.total_amount * 100)::bigint
        and upper(p_currency) = upper(o.currency);

  insert into public.payments (order_id, provider, gateway_txn_id, amount, status, paid_at)
  values (o.id, 'kashier', p_txn_id, p_amount_cents / 100.0,
          case when ok then 'paid' when p_pending then 'pending' else 'failed' end,
          case when ok then now() end)
  on conflict (gateway_txn_id) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then return jsonb_build_object('result', 'duplicate', 'status', o.status, 'order_number', o.order_number); end if;

  if not ok then
    if p_success and not p_pending then
      update public.orders set notes = concat_ws(E'\n', notes,
        format('Kashier txn %s amount %s %s does not match order total; check manually.', p_txn_id, p_amount_cents, p_currency))
       where id = o.id;
      return jsonb_build_object('result', 'amount_mismatch', 'status', o.status, 'order_number', o.order_number);
    end if;
    return jsonb_build_object('result', case when p_pending then 'pending' else 'failed' end, 'status', o.status, 'order_number', o.order_number);
  end if;

  if o.status = 'pending_payment' then
    update public.orders set status = 'confirmed', payment_expires_at = null, updated_at = now() where id = o.id;
    return jsonb_build_object('result', 'paid', 'status', 'confirmed', 'order_number', o.order_number);
  end if;

  if o.status = 'cancelled' then
    -- Paid after the hold expired: take the stock again if it is still there.
    for it in select oi.variant_id, oi.quantity, pv.stock_qty - pv.reserved_qty as free
                from public.order_items oi join public.product_variants pv on pv.id = oi.variant_id
               where oi.order_id = o.id for update of pv loop
      if it.free < it.quantity then
        update public.orders set notes = concat_ws(E'\n', notes,
          format('Paid by card (Kashier txn %s) after the stock hold expired, and an item is now sold out. Refund or contact the customer.', p_txn_id))
         where id = o.id;
        return jsonb_build_object('result', 'paid_but_sold_out', 'status', 'cancelled', 'order_number', o.order_number);
      end if;
    end loop;
    update public.product_variants pv set stock_qty = pv.stock_qty - oi.quantity
      from public.order_items oi where oi.order_id = o.id and oi.variant_id = pv.id;
    update public.orders set status = 'confirmed', payment_expires_at = null, updated_at = now(),
      notes = concat_ws(E'\n', notes, 'Paid after the stock hold expired; stock taken again.') where id = o.id;
    return jsonb_build_object('result', 'paid', 'status', 'confirmed', 'order_number', o.order_number);
  end if;

  return jsonb_build_object('result', 'paid', 'status', o.status, 'order_number', o.order_number);
end $$;

-- Public: minimal status for the "thank you" page. Order numbers are random.
create or replace function public.order_payment_status(p_order_number text)
returns jsonb language sql security definer set search_path = '' stable as $$
  select jsonb_build_object('status', o.status, 'payment_method', o.payment_method, 'total', o.total_amount,
                            'first_name', split_part(o.customer_name, ' ', 1))
    from public.orders o where o.order_number = p_order_number;
$$;

revoke all on function private.check_server_token(text), private.release_order(uuid, text), private.release_expired_orders() from public, anon, authenticated;
revoke all on function public.place_order(jsonb, jsonb, text, text), public.payment_attach(text, text, text, text),
  public.payment_abandon(text, text), public.payment_record(text, text, text, text, boolean, boolean, bigint, text),
  public.order_payment_status(text) from public;
grant execute on function public.place_order(jsonb, jsonb, text, text), public.payment_attach(text, text, text, text),
  public.payment_abandon(text, text), public.payment_record(text, text, text, text, boolean, boolean, bigint, text),
  public.order_payment_status(text) to anon, authenticated;
