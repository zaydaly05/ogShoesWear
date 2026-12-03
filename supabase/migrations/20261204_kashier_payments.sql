-- Kashier replaces Paymob. payment_record gains a provider argument (last, with a
-- default, so older callers keep working) and lets a pending transaction be
-- upgraded when the final result arrives under the same transaction id.
drop function if exists public.payment_record(text, text, text, text, boolean, boolean, bigint, text);

create function public.payment_record(
  p_token text, p_order_number text, p_gateway_order_id text, p_txn_id text,
  p_success boolean, p_pending boolean, p_amount_cents bigint, p_currency text,
  p_provider text default 'kashier'
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  o public.orders;
  it record;
  ok boolean;
  prev text;
  new_status text;
begin
  perform private.check_server_token(p_token);
  if p_provider not in ('kashier', 'paymob') then raise exception 'INVALID_PROVIDER'; end if;

  select * into o from public.orders
   where (p_order_number is not null and order_number = p_order_number)
      or (p_order_number is null and p_gateway_order_id is not null and gateway_order_id = p_gateway_order_id)
   for update;
  if not found then return jsonb_build_object('result', 'unknown_order'); end if;

  ok := p_success and not p_pending
        and p_amount_cents = round(o.total_amount * 100)::bigint
        and upper(p_currency) = upper(o.currency);
  new_status := case when ok then 'paid' when p_pending then 'pending' else 'failed' end;

  select status into prev from public.payments where gateway_txn_id = p_txn_id for update;
  if found then
    -- Same transaction seen before. Only a pending row may move on to a final result.
    if prev <> 'pending' or new_status = 'pending' then
      return jsonb_build_object('result', 'duplicate', 'status', o.status, 'order_number', o.order_number);
    end if;
    update public.payments set status = new_status, amount = p_amount_cents / 100.0,
           paid_at = case when ok then now() end
     where gateway_txn_id = p_txn_id;
  else
    insert into public.payments (order_id, provider, gateway_txn_id, amount, status, paid_at)
    values (o.id, p_provider, p_txn_id, p_amount_cents / 100.0, new_status, case when ok then now() end);
  end if;

  if not ok then
    if p_success and not p_pending then
      update public.orders set notes = concat_ws(E'\n', notes,
        format('%s txn %s amount %s %s does not match order total; check manually.', initcap(p_provider), p_txn_id, p_amount_cents, p_currency))
       where id = o.id;
      return jsonb_build_object('result', 'amount_mismatch', 'status', o.status, 'order_number', o.order_number);
    end if;
    return jsonb_build_object('result', new_status, 'status', o.status, 'order_number', o.order_number);
  end if;

  if o.status = 'pending_payment' then
    update public.orders set status = 'confirmed', payment_expires_at = null, updated_at = now() where id = o.id;
    return jsonb_build_object('result', 'paid', 'status', 'confirmed', 'order_number', o.order_number);
  end if;

  if o.status = 'cancelled' then
    for it in select oi.variant_id, oi.quantity, pv.stock_qty - pv.reserved_qty as free
                from public.order_items oi join public.product_variants pv on pv.id = oi.variant_id
               where oi.order_id = o.id for update of pv loop
      if it.free < it.quantity then
        update public.orders set notes = concat_ws(E'\n', notes,
          format('Paid by card (%s txn %s) after the stock hold expired, and an item is now sold out. Refund or contact the customer.', initcap(p_provider), p_txn_id))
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

revoke all on function public.payment_record(text, text, text, text, boolean, boolean, bigint, text, text) from public;
grant execute on function public.payment_record(text, text, text, text, boolean, boolean, bigint, text, text) to anon, authenticated;
