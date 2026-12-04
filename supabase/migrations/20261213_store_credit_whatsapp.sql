-- Round 6: store credit and gift cards, and a log of WhatsApp confirmations.

------------------------------------------------------------------------------
-- Store credit and gift cards
------------------------------------------------------------------------------
-- A code with a balance in EGP. "refund" credit comes from a return; "gift" is made by the admin.
-- Anyone holding the code can spend it at checkout; credit linked to an account also shows there.
create table if not exists public.store_credits (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^OG-[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  kind text not null check (kind in ('refund', 'gift')),
  initial_amount numeric(10,2) not null check (initial_amount > 0),
  balance numeric(10,2) not null check (balance >= 0 and balance <= initial_amount),
  user_id uuid references public.profiles(id) on delete set null,
  customer_phone text,
  source_order_id uuid references public.orders(id) on delete set null,
  note text check (char_length(note) <= 300),
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid
);
create index if not exists store_credits_user_idx on public.store_credits (user_id) where user_id is not null;
create index if not exists store_credits_order_idx on public.store_credits (source_order_id) where source_order_id is not null;
alter table public.store_credits enable row level security;
drop policy if exists "store credit: read own" on public.store_credits;
create policy "store credit: read own" on public.store_credits for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
revoke all on public.store_credits from anon;
revoke insert, update, delete on public.store_credits from authenticated;

create table if not exists public.store_credit_uses (
  id uuid primary key default gen_random_uuid(),
  credit_id uuid not null references public.store_credits(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  amount numeric(10,2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  reversed_at timestamptz,
  unique (credit_id, order_id)
);
create index if not exists store_credit_uses_order_idx on public.store_credit_uses (order_id);
alter table public.store_credit_uses enable row level security;
drop policy if exists "store credit uses: read" on public.store_credit_uses;
create policy "store credit uses: read" on public.store_credit_uses for select to authenticated
  using ((select public.is_staff()) or exists (select 1 from public.store_credits c where c.id = credit_id and c.user_id = (select auth.uid())));
revoke all on public.store_credit_uses from anon;
revoke insert, update, delete on public.store_credit_uses from authenticated;

alter table public.orders add column if not exists credit_amount numeric(10,2) not null default 0;

-- OG-XXXX-XXXX from 8 random characters (no 0/O or 1/I to misread).
create or replace function private.new_credit_code()
returns text language plpgsql volatile set search_path = '' as $$
declare
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := uuid_send(gen_random_uuid());
  s text := '';
  i int;
begin
  foreach i in array array[0, 1, 2, 3, 10, 11, 12, 13] loop
    s := s || substr(abc, (get_byte(b, i) % 32) + 1, 1);
  end loop;
  return 'OG-' || left(s, 4) || '-' || right(s, 4);
end $$;

create or replace function private.issue_credit(p_kind text, p_amount numeric, p_user uuid, p_phone text, p_order uuid, p_note text, p_expires timestamptz)
returns public.store_credits language plpgsql security definer set search_path = '' as $$
declare r public.store_credits;
begin
  for attempt in 1..5 loop
    begin
      insert into public.store_credits (code, kind, initial_amount, balance, user_id, customer_phone, source_order_id, note, expires_at, created_by)
      values (private.new_credit_code(), p_kind, p_amount, p_amount, p_user, p_phone, p_order, left(nullif(btrim(p_note), ''), 300), p_expires, auth.uid())
      returning * into r;
      return r;
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'CODE_CLASH' using errcode = 'P0001';
end $$;

-- Admin: make a gift card (or goodwill credit). Linked to the customer's account when the phone matches one.
create or replace function public.admin_issue_credit(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  amt numeric := nullif(p->>'amount', '')::numeric;
  ph text := nullif(regexp_replace(coalesce(p->>'phone', ''), '[\s\-()]', '', 'g'), '');
  uid uuid;
  exp timestamptz;
  r public.store_credits;
begin
  perform private.require_admin();
  if amt is null or amt <= 0 or amt > 100000 or amt <> round(amt, 2) then raise exception 'BAD_AMOUNT' using errcode = 'P0001'; end if;
  if ph is not null then
    if ph ~ '^\+20' then ph := '0' || substr(ph, 4); end if;
    if ph !~ '^01[0125][0-9]{8}$' then raise exception 'INVALID_PHONE' using errcode = 'P0001'; end if;
    select id into uid from public.profiles where phone = ph limit 1;
    if uid is null then
      select o.user_id into uid from public.orders o where o.customer_phone = ph and o.user_id is not null order by o.created_at desc limit 1;
    end if;
  end if;
  if nullif(p->>'expires', '') is not null then
    exp := ((p->>'expires')::date + 1)::timestamp at time zone 'Africa/Cairo';
    if exp <= now() then raise exception 'BAD_EXPIRY' using errcode = 'P0001'; end if;
  end if;
  r := private.issue_credit('gift', amt, uid, ph, null, p->>'note', exp);
  insert into public.audit_logs (admin_user_id, action, entity_type, entity_id, changes_json)
  values (auth.uid(), 'credit.issue', 'store_credit', r.code, jsonb_build_object('amount', amt, 'phone', ph, 'expires', exp));
  return jsonb_build_object('code', r.code, 'amount', r.balance, 'linked', uid is not null);
end $$;

create or replace function public.admin_set_credit_active(p_id uuid, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.store_credits set is_active = p_active where id = p_id;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  insert into public.audit_logs (admin_user_id, action, entity_type, entity_id, changes_json)
  values (auth.uid(), case when p_active then 'credit.enable' else 'credit.disable' end, 'store_credit', p_id::text, '{}'::jsonb);
end $$;

-- Checkout: is this code usable, and for how much? place_order checks again.
create or replace function public.check_credit(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r public.store_credits;
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = 'P0001'; end if;
  select * into r from public.store_credits where code = upper(btrim(coalesce(p_code, '')));
  if r.id is null or not r.is_active then raise exception 'CREDIT_INVALID' using errcode = 'P0001'; end if;
  if r.expires_at is not null and r.expires_at <= now() then raise exception 'CREDIT_EXPIRED' using errcode = 'P0001'; end if;
  if r.balance <= 0 then raise exception 'CREDIT_EMPTY' using errcode = 'P0001'; end if;
  return jsonb_build_object('code', r.code, 'balance', r.balance, 'expiresAt', r.expires_at);
end $$;

-- Credit goes back when an order is cancelled (including unpaid card orders) or refused at the door.
create or replace function private.on_order_credit_restore()
returns trigger language plpgsql security definer set search_path = '' as $$
declare u record;
begin
  if new.status = 'cancelled' or (new.status = 'returned' and old.status = 'shipped') then
    for u in select * from public.store_credit_uses where order_id = new.id and reversed_at is null for update loop
      update public.store_credits set balance = least(initial_amount, balance + u.amount) where id = u.credit_id;
      update public.store_credit_uses set reversed_at = now() where id = u.id;
      insert into public.order_events (order_id, note, internal) values (new.id,
        'Store credit of EGP ' || trim(to_char(u.amount, 'FM999999990.00')) || ' given back to code ' ||
        (select code from public.store_credits where id = u.credit_id), true);
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists order_credit_restore on public.orders;
create trigger order_credit_restore after update of status on public.orders
  for each row when (old.status is distinct from new.status) execute function private.on_order_credit_restore();

-- place_order gains p_credit. When credit covers everything there's nothing to pay, so it's a cash-on-delivery order with EGP 0 to collect.
drop function if exists public.place_order(jsonb, jsonb, text, text);
create or replace function public.place_order(p_items jsonb, p_customer jsonb, p_promo text default null, p_payment_method text default 'cod', p_credit text default null)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  s public.store_settings;
  it jsonb;
  v record;
  qty int;
  subtotal numeric(10,2) := 0;
  shipping numeric(10,2);
  discount numeric(10,2) := 0;
  credit numeric(10,2) := 0;
  promo public.promotions;
  cr public.store_credits;
  method text := p_payment_method;
  phone text;
  order_id uuid;
  order_no text;
  lines jsonb := '[]'::jsonb;
  line jsonb;
begin
  if auth.uid() is null then
    raise exception 'SIGN_IN_REQUIRED' using errcode = 'P0001';
  end if;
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

    update public.product_variants set reserved_qty = reserved_qty + qty where id = v.id;

    subtotal := subtotal + v.price * qty;
    lines := lines || jsonb_build_object(
      'variant_id', v.id, 'sku', v.sku, 'name', v.product_name,
      'desc', v.color_name || ', EU ' || private.size_label(v.size_eu),
      'price', v.price, 'qty', qty);
  end loop;

  select r.fee into shipping from public.shipping_rates r where r.governorate = trim(p_customer->>'governorate');
  if not found then raise exception 'MISSING_DETAILS' using errcode = 'P0001'; end if;
  if subtotal >= s.free_shipping_over then shipping := 0; end if;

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
    if promo.discount_type = 'bogo' then raise exception 'INVALID_PROMO' using errcode = 'P0001'; end if;
    if promo.once_per_customer and exists (select 1 from public.orders o
         where o.user_id = auth.uid() and o.promotion_id = promo.id and o.status <> 'cancelled') then
      raise exception 'PROMO_ALREADY_USED' using errcode = 'P0001';
    end if;
    discount := case promo.discount_type
      when 'percent' then round(subtotal * least(promo.value, 100) / 100, 2)
      when 'fixed' then least(promo.value, subtotal)
      when 'free_shipping' then shipping
      else 0 end;
    update public.promotions set used_count = used_count + 1 where id = promo.id;
  end if;

  if p_credit is not null and length(trim(p_credit)) > 0 then
    select * into cr from public.store_credits where code = upper(trim(p_credit)) for update;
    if not found or not cr.is_active then raise exception 'CREDIT_INVALID' using errcode = 'P0001'; end if;
    if cr.expires_at is not null and cr.expires_at <= now() then raise exception 'CREDIT_EXPIRED' using errcode = 'P0001'; end if;
    if cr.balance <= 0 then raise exception 'CREDIT_EMPTY' using errcode = 'P0001'; end if;
    credit := least(cr.balance, subtotal + shipping - discount);
  end if;
  if subtotal + shipping - discount - credit = 0 then method := 'cod'; end if;

  if method = 'cod' and subtotal + shipping - discount - credit > 0 and exists (select 1 from public.customer_flags f where f.require_card
       and (f.customer_phone = phone or f.customer_phone in (select o.customer_phone from public.orders o where o.user_id = auth.uid()))) then
    raise exception 'CARD_REQUIRED' using errcode = 'P0001';
  end if;

  order_no := 'OG-' || to_char(now() at time zone 'Africa/Cairo', 'YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));

  insert into public.orders (order_number, user_id, promotion_id, status, payment_method, currency,
    subtotal, shipping_cost, discount_amount, credit_amount, total_amount,
    customer_name, customer_phone, customer_email, shipping_address_snapshot, notes, payment_expires_at)
  values (order_no, auth.uid(), promo.id,
    case when method = 'card' then 'pending_payment' else 'pending' end,
    method, s.currency,
    subtotal, shipping, discount, credit, subtotal + shipping - discount - credit,
    trim(p_customer->>'name'), phone, nullif(trim(coalesce(p_customer->>'email','')), ''),
    jsonb_build_object('governorate', trim(p_customer->>'governorate'), 'city', trim(p_customer->>'city'),
                       'address', trim(p_customer->>'address'), 'country', 'EG'),
    left(nullif(trim(coalesce(p_customer->>'notes','')), ''), 500),
    case when method = 'card' then now() + interval '60 minutes' end)
  returning id into order_id;

  for line in select value from jsonb_array_elements(lines) loop
    insert into public.order_items (order_id, variant_id, sku_snapshot, product_name_snapshot, size_color_snapshot, unit_price, quantity)
    values (order_id, (line->>'variant_id')::uuid, line->>'sku', line->>'name', line->>'desc', (line->>'price')::numeric, (line->>'qty')::int);
  end loop;

  if credit > 0 then
    update public.store_credits set balance = balance - credit where id = cr.id;
    insert into public.store_credit_uses (credit_id, order_id, amount) values (cr.id, order_id, credit);
  end if;

  return jsonb_build_object('order_number', order_no, 'subtotal', subtotal, 'shipping', shipping,
                            'discount', discount, 'credit', credit, 'method', method,
                            'total', subtotal + shipping - discount - credit,
                            'lines', lines);
end $function$;
revoke all on function public.place_order(jsonb, jsonb, text, text, text) from public, anon;
grant execute on function public.place_order(jsonb, jsonb, text, text, text) to authenticated;

revoke all on function public.admin_issue_credit(jsonb) from public, anon;
grant execute on function public.admin_issue_credit(jsonb) to authenticated;
revoke all on function public.admin_set_credit_active(uuid, boolean) from public, anon;
grant execute on function public.admin_set_credit_active(uuid, boolean) to authenticated;
revoke all on function public.check_credit(text) from public, anon;
grant execute on function public.check_credit(text) to authenticated;

------------------------------------------------------------------------------
-- Returns can be refunded as store credit (applied with a patch below).
------------------------------------------------------------------------------

------------------------------------------------------------------------------
-- WhatsApp confirmations: the admin's tap is logged on the order's history.
------------------------------------------------------------------------------
create or replace function public.admin_log_whatsapp(p_order text, p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
declare oid uuid;
begin
  perform private.require_admin();
  if p_kind not in ('confirm', 'shipped', 'credit', 'other') then raise exception 'BAD_KIND' using errcode = 'P0001'; end if;
  select id into oid from public.orders where order_number = p_order;
  if oid is null then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  insert into public.order_events (order_id, note, internal, actor_id)
  values (oid, case p_kind when 'confirm' then 'WhatsApp: asked the customer to confirm'
    when 'shipped' then 'WhatsApp: told the customer it''s on the way'
    when 'credit' then 'WhatsApp: sent the store credit code' else 'WhatsApp: messaged the customer' end, true, auth.uid());
end $$;
revoke all on function public.admin_log_whatsapp(text, text) from public, anon;
grant execute on function public.admin_log_whatsapp(text, text) to authenticated;

do $patch$
declare d text := pg_get_functiondef('public.admin_log_return(jsonb)'::regprocedure); n text;
begin
  n := replace(d, '  v_all_back boolean;
begin', '  v_all_back boolean;
  v_cr public.store_credits;
begin');
  n := replace(n, '  returning id into v_id;
', '  returning id into v_id;

  -- Refund as store credit: a code the customer spends on their next order.
  if v_type = ''return'' and v_refund > 0 and p->>''refundAs'' = ''credit'' then
    v_cr := private.issue_credit(''refund'', v_refund, o.user_id, o.customer_phone, o.id, ''Refund for '' || it.product_name_snapshot, null);
  end if;
');
  n := replace(n, $q$else '' end;$q$, $q$else '' end
      || case when v_cr.code is not null then ' as store credit ' || v_cr.code else '' end;$q$);
  if n = d or position('v_cr public.store_credits' in n) = 0 or position('issue_credit(' in n) = 0 or position('as store credit' in n) = 0 then
    raise exception 'admin_log_return patch did not apply';
  end if;
  execute n;
end $patch$;

-- A refund can be up to what the customer paid, in money and in store credit.
do $patch$
declare d text := pg_get_functiondef('public.admin_log_return(jsonb)'::regprocedure); n text;
begin
  n := replace(d, 'v_refund > o.total_amount then', 'v_refund > o.total_amount + o.credit_amount then');
  if n = d then raise exception 'refund limit patch did not apply'; end if;
  execute n;
end $patch$;
