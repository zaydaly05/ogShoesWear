-- Round 5: reviews from customers who received the shoe, and stock updates from a spreadsheet.

------------------------------------------------------------------------------
-- Reviews
------------------------------------------------------------------------------
-- One review per customer per shoe. New and edited reviews wait for the admin.
alter table public.reviews
  add column if not exists display_name text,
  add column if not exists locale text not null default 'en',
  add column if not exists hidden_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

do $$ begin
  alter table public.reviews add constraint reviews_locale_check check (locale in ('en', 'ar'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.reviews add constraint reviews_comment_len check (char_length(comment) <= 1000);
exception when duplicate_object then null; end $$;

create unique index if not exists reviews_user_product_key on public.reviews (user_id, product_id);
create index if not exists reviews_waiting_idx on public.reviews (created_at) where not is_approved and hidden_at is null;

-- Visitors only see what a review page shows: never who wrote it or which order it came from.
revoke all on public.reviews from anon;
grant select (id, product_id, rating, fit_feedback, comment, display_name, locale, admin_response, created_at, updated_at, is_approved)
  on public.reviews to anon;
revoke insert, update, delete on public.reviews from authenticated;

-- Star rating per shoe, from approved reviews only.
create or replace view public.product_ratings with (security_invoker = true) as
  select product_id, round(avg(rating)::numeric, 1) as average, count(*)::int as count
  from public.reviews where is_approved group by product_id;
grant select on public.product_ratings to anon, authenticated;

-- Can the signed-in customer review this shoe, and what did they write before?
create or replace function public.my_review(p_product uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  r public.reviews;
  ok boolean;
begin
  if uid is null then return jsonb_build_object('eligible', false, 'signedIn', false); end if;
  select exists (
    select 1 from public.order_items oi
    join public.orders o on o.id = oi.order_id
    join public.product_variants v on v.id = oi.variant_id
    join public.product_colorways c on c.id = v.colorway_id
    where o.user_id = uid and o.status = 'delivered' and c.product_id = p_product
  ) into ok;
  select * into r from public.reviews where user_id = uid and product_id = p_product;
  return jsonb_build_object('eligible', ok or r.id is not null, 'signedIn', true,
    'review', case when r.id is null then null else jsonb_build_object(
      'rating', r.rating, 'fit', r.fit_feedback, 'comment', r.comment, 'adminResponse', r.admin_response,
      'status', case when r.is_approved then 'approved' when r.hidden_at is not null then 'hidden' else 'pending' end) end);
end $$;
revoke all on function public.my_review(uuid) from public, anon;
grant execute on function public.my_review(uuid) to authenticated;

create or replace function public.submit_review(p_product uuid, p_rating int, p_fit text, p_comment text, p_locale text default 'en')
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  item uuid;
  who text;
  body text := nullif(btrim(regexp_replace(coalesce(p_comment, ''), '\s+\n', E'\n', 'g')), '');
  parts text[];
begin
  if uid is null then raise exception 'SIGN_IN' using errcode = 'P0001'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'BAD_RATING' using errcode = 'P0001'; end if;
  if p_fit is not null and p_fit not in ('runs_small', 'true_to_size', 'runs_large') then raise exception 'BAD_FIT' using errcode = 'P0001'; end if;
  if char_length(body) > 1000 then raise exception 'TOO_LONG' using errcode = 'P0001'; end if;

  -- The most recent delivered pair of this shoe. A customer who already reviewed keeps that link.
  select oi.id into item from public.order_items oi
    join public.orders o on o.id = oi.order_id
    join public.product_variants v on v.id = oi.variant_id
    join public.product_colorways c on c.id = v.colorway_id
    where o.user_id = uid and o.status = 'delivered' and c.product_id = p_product
    order by o.created_at desc limit 1;
  if item is null and not exists (select 1 from public.reviews where user_id = uid and product_id = p_product) then
    raise exception 'NOT_ELIGIBLE' using errcode = 'P0001';
  end if;

  -- Shown as first name and last initial, e.g. "Mona K."
  select regexp_split_to_array(btrim(coalesce(full_name, '')), '\s+') into parts from public.profiles where id = uid;
  who := case when parts is null or parts[1] = '' then null
    when array_length(parts, 1) > 1 then parts[1] || ' ' || left(parts[array_length(parts, 1)], 1) || '.'
    else parts[1] end;

  if exists (select 1 from public.reviews where user_id = uid and product_id = p_product) then
    update public.reviews set rating = p_rating, fit_feedback = p_fit, comment = body,
      display_name = left(who, 40), locale = case when p_locale = 'ar' then 'ar' else 'en' end,
      is_approved = false, hidden_at = null, updated_at = now()
      where user_id = uid and product_id = p_product;
  else
    insert into public.reviews (product_id, user_id, order_item_id, rating, fit_feedback, comment, display_name, locale)
    values (p_product, uid, item, p_rating, p_fit, body, left(who, 40), case when p_locale = 'ar' then 'ar' else 'en' end);
  end if;
  return 'pending';
end $$;
revoke all on function public.submit_review(uuid, int, text, text, text) from public, anon;
grant execute on function public.submit_review(uuid, int, text, text, text) to authenticated;

create or replace function public.admin_moderate_review(p_id uuid, p_action text, p_response text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_action = 'approve' then
    update public.reviews set is_approved = true, hidden_at = null where id = p_id;
  elsif p_action = 'hide' then
    update public.reviews set is_approved = false, hidden_at = now() where id = p_id;
  elsif p_action = 'reply' then
    update public.reviews set admin_response = left(nullif(btrim(p_response), ''), 500) where id = p_id;
  else
    raise exception 'BAD_ACTION' using errcode = 'P0001';
  end if;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  insert into public.audit_logs (admin_user_id, action, entity_type, entity_id, changes_json)
  values (auth.uid(), 'review.' || p_action, 'review', p_id::text,
    case when p_action = 'reply' then jsonb_build_object('response', p_response) else '{}'::jsonb end);
end $$;
revoke all on function public.admin_moderate_review(uuid, text, text) from public, anon;
grant execute on function public.admin_moderate_review(uuid, text, text) to authenticated;

------------------------------------------------------------------------------
-- Stock from a spreadsheet
------------------------------------------------------------------------------
-- p_rows: [{sku, add?, set?, low?}]. "add" is pairs that arrived, "set" is a shelf count.
-- Returns every row that would change (or has a problem). With p_apply, writes only if
-- nothing has a problem, all in one go; the stock triggers then send the usual alerts.
create or replace function public.admin_bulk_stock(p_rows jsonb, p_apply boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e jsonb;
  v record;
  res jsonb := '[]'::jsonb;
  seen text[] := '{}';
  problems int := 0;
  changed int := 0;
  k text; a text; s text; l text;
  to_qty int; to_low int; err text;
begin
  perform private.require_admin();
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then raise exception 'EMPTY' using errcode = 'P0001'; end if;
  if jsonb_array_length(p_rows) > 3000 then raise exception 'TOO_MANY_ROWS' using errcode = 'P0001'; end if;

  for e in select * from jsonb_array_elements(p_rows) loop
    k := upper(btrim(coalesce(e->>'sku', '')));
    a := nullif(btrim(coalesce(e->>'add', '')), '');
    s := nullif(btrim(coalesce(e->>'set', '')), '');
    l := nullif(btrim(coalesce(e->>'low', '')), '');
    err := null;
    if k = '' then continue; end if;

    select pv.id, pv.sku, pv.stock_qty, pv.reserved_qty, pv.low_stock_threshold, p.name, c.color_name, pv.size_eu
      into v
      from public.product_variants pv
      join public.product_colorways c on c.id = pv.colorway_id
      join public.products p on p.id = c.product_id
      where upper(pv.sku) = k
      for update of pv;

    if v.id is null then err := 'UNKNOWN_SKU';
    elsif k = any(seen) then err := 'DUPLICATE_SKU';
    elsif a is not null and s is not null then err := 'BOTH';
    elsif (a is not null and a !~ '^\d{1,5}$') or (s is not null and s !~ '^\d{1,5}$') then err := 'BAD_NUMBER';
    elsif l is not null and (l !~ '^\d{1,2}$' or l::int > 50) then err := 'BAD_LOW';
    end if;
    seen := seen || k;

    if err is null then
      to_qty := case when s is not null then s::int when a is not null then v.stock_qty + a::int else v.stock_qty end;
      to_low := coalesce(l::int, v.low_stock_threshold);
      if to_qty < v.reserved_qty then err := 'BELOW_HELD'; end if;
      if to_qty > 99999 then err := 'BAD_NUMBER'; end if;
    end if;

    if err is not null then
      problems := problems + 1;
      res := res || jsonb_build_object('sku', coalesce(v.sku, k), 'shoe', v.name, 'colour', v.color_name,
        'size', trim_scale(v.size_eu), 'from', v.stock_qty, 'held', v.reserved_qty, 'error', err);
    elsif to_qty <> v.stock_qty or to_low <> v.low_stock_threshold then
      changed := changed + 1;
      res := res || jsonb_build_object('id', v.id, 'sku', v.sku, 'shoe', v.name, 'colour', v.color_name,
        'size', trim_scale(v.size_eu), 'from', v.stock_qty, 'to', to_qty, 'held', v.reserved_qty,
        'lowFrom', v.low_stock_threshold, 'lowTo', to_low);
    end if;
  end loop;

  if p_apply and problems = 0 and changed > 0 then
    update public.product_variants pv set stock_qty = (x->>'to')::int, low_stock_threshold = (x->>'lowTo')::int
      from jsonb_array_elements(res) x where pv.id = (x->>'id')::uuid;
    insert into public.audit_logs (admin_user_id, action, entity_type, entity_id, changes_json)
    values (auth.uid(), 'stock.import', 'variants', changed::text,
      (select jsonb_agg(jsonb_build_object('sku', x->>'sku', 'from', (x->>'from')::int, 'to', (x->>'to')::int,
        'lowFrom', (x->>'lowFrom')::int, 'lowTo', (x->>'lowTo')::int)) from jsonb_array_elements(res) x));
  end if;

  return jsonb_build_object('rows', (select coalesce(jsonb_agg(x - 'id'), '[]'::jsonb) from jsonb_array_elements(res) x),
    'problems', problems, 'changed', changed, 'applied', p_apply and problems = 0 and changed > 0);
end $$;
revoke all on function public.admin_bulk_stock(jsonb, boolean) from public, anon;
grant execute on function public.admin_bulk_stock(jsonb, boolean) to authenticated;
