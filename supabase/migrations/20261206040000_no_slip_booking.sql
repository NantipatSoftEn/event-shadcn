-- No-slip booking, no hold timer, discount / free (Army 2026-12-06).
--
-- 1. A customer can book without a slip and pay later through the pay link (/pay/<token>).
--    Such a booking gets the "ได้รับการจองแล้ว รอชำระเงิน" email (kind 'received').
-- 2. No booking expires by itself any more: expires_at stays null everywhere and held tables have
--    no held_until. A failed slip just waits for a new one (the 3rd failed slip still cancels a
--    booking that has no money). Admins cancel unpaid bookings by hand.
--    release_expired_holds() is kept for compatibility: with no expiry set it does nothing.
-- 3. Admins can give a discount or make a booking free (public.set_booking_discount):
--      subtotal_amount  the full price (tables + power), never discounted
--      discount_amount  baht off; a free booking's discount is the whole subtotal (is_free)
--      total_amount     what the customer must pay = subtotal_amount - discount_amount
--    Everything that worked on total_amount (status, installment minimum, emails) now works on
--    the amount due. Nothing left to pay -> confirmed (the confirmation email trigger fires).
--
-- Runs after 20261206010000_installment_payments, 20261206020000_payment_page and
-- 20261206030000_backfill_paid_amounts; functions are redefined from their latest versions there.

-- ---------------------------------------------------------------- columns
alter table public.bookings
  add column subtotal_amount integer,
  add column discount_amount integer not null default 0 check (discount_amount >= 0),
  add column is_free boolean not null default false,
  -- "ได้รับการจองแล้ว รอชำระเงิน" email: set once it went out, so it is never sent twice
  add column received_email_sent_at timestamptz;

update public.bookings set subtotal_amount = total_amount where subtotal_amount is null;
alter table public.bookings
  alter column subtotal_amount set not null,
  alter column subtotal_amount set default 0;
alter table public.bookings
  add constraint bookings_discount_amounts_check
    check (discount_amount <= subtotal_amount and total_amount = subtotal_amount - discount_amount);

alter table public.email_logs drop constraint email_logs_kind_check;
alter table public.email_logs add constraint email_logs_kind_check
  check (kind in ('confirmation', 'test', 'resend', 'partial', 'received'));

-- ---------------------------------------------------------------- no more hold timer
-- Bookings still waiting for money keep their tables until an admin confirms or cancels them.
-- Bookings that already expired are left alone.
update public.bookings set expires_at = null
  where status = 'pending_payment' and expires_at is not null;
update public.tables set held_until = null
  where status = 'held' and held_until is not null;

-- ---------------------------------------------------------------- pure rules
-- Kept in step with src/features/booking/payment.ts (nextStatus). Change: a booking with nothing
-- to pay (free, or discounted down to what was already paid) is confirmed even with 0 paid.
create or replace function public.payment_next_status(
  p_current text,
  p_paid numeric,
  p_total integer,
  p_min_percent integer,
  p_secured boolean,
  p_review_overpaid boolean
)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    -- cancelled / expired bookings keep their status; admins handle any money on them
    when p_current not in ('pending_payment', 'awaiting_review', 'partially_paid', 'confirmed', 'rejected')
      then p_current
    when p_review_overpaid and p_paid > p_total and p_current <> 'confirmed' then 'awaiting_review'
    when p_paid >= p_total and (p_paid > 0 or p_total <= 0) then 'confirmed'
    when p_secured or p_current in ('partially_paid', 'confirmed') then 'partially_paid'
    when p_min_percent is not null and p_paid > 0
         and p_paid >= public.installment_min_amount(p_total, p_min_percent) then 'partially_paid'
    when p_paid > 0 then 'pending_payment'
    else p_current
  end;
$$;

-- ---------------------------------------------------------------- tables follow the booking
-- Booked when confirmed, held (with no end time) while the booking is still open.
create or replace function public.apply_booking_tables(p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v public.bookings;
begin
  select * into v from public.bookings where id = p_booking_id;
  if v.status = 'confirmed' then
    update public.tables t set status = 'booked', held_until = null
    from public.booking_tables bt where bt.booking_id = v.id and bt.table_id = t.id;
  elsif v.status in ('pending_payment', 'partially_paid', 'awaiting_review', 'rejected') then
    update public.tables t set status = 'held', held_until = null
    from public.booking_tables bt where bt.booking_id = v.id and bt.table_id = t.id;
  end if;
end;
$$;

-- Recompute paid_amount from the ledger and move the booking (and its tables) to the status
-- the money says. p_review_overpaid: a Slip2Go slip paid too much -> admins review it.
-- p_reset_hold is kept for callers but does nothing: there is no hold timer any more.
create or replace function public.sync_booking_payment(
  p_booking_id uuid,
  p_review_overpaid boolean default false,
  p_reset_hold boolean default false
)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.bookings;
  v_event public.events;
  v_paid numeric;
  v_next text;
begin
  select * into v from public.bookings where id = p_booking_id for update;
  if v.id is null then raise exception 'booking not found'; end if;
  select * into v_event from public.events where id = v.event_id;

  v_paid := public.booking_paid_total(p_booking_id);
  v_next := public.payment_next_status(v.status, v_paid, v.total_amount,
                                       v_event.installment_min_percent,
                                       v.secured_at is not null, p_review_overpaid);

  update public.bookings set
    paid_amount = v_paid,
    status = v_next,
    expires_at = null,
    confirmed_at = case when v_next = 'confirmed' and v.status <> 'confirmed' then now() else confirmed_at end,
    secured_at = case when v_next in ('partially_paid', 'confirmed') then coalesce(secured_at, now())
                      else secured_at end,
    payment_flag = case when v_next in ('partially_paid', 'confirmed') then null else payment_flag end,
    -- left confirmed (tables changed, more to pay): the next confirmation sends a new email
    confirmation_email_status = case when v.status = 'confirmed' and v_next <> 'confirmed' then null
                                     else confirmation_email_status end,
    confirmation_email_error = case when v.status = 'confirmed' and v_next <> 'confirmed' then null
                                    else confirmation_email_error end,
    confirmation_email_sent_at = case when v.status = 'confirmed' and v_next <> 'confirmed' then null
                                      else confirmation_email_sent_at end,
    confirmation_email_id = case when v.status = 'confirmed' and v_next <> 'confirmed' then null
                                 else confirmation_email_id end
  where id = p_booking_id
  returning * into v;

  perform public.apply_booking_tables(p_booking_id);
  return v;
end;
$$;

-- Customer slip for a booking (shared by submit_slip and submit_payment_slip).
-- No "hold has expired" check any more: an open booking always takes a slip.
create or replace function public.attach_customer_slip(
  p_booking_id uuid,
  p_image_path text,
  p_amount integer,
  p_transferred_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.bookings;
  v_slip_id uuid;
begin
  select * into v from public.bookings where id = p_booking_id for update;
  if v.id is null then raise exception 'booking not found'; end if;
  if v.status not in ('pending_payment', 'awaiting_review', 'rejected', 'partially_paid') then
    raise exception 'booking cannot take a slip in status %', v.status;
  end if;
  if coalesce(p_image_path, '') = '' then raise exception 'slip image is required'; end if;

  insert into public.payment_slips (booking_id, image_path, amount, transferred_at)
  values (v.id, p_image_path, p_amount, p_transferred_at)
  returning id into v_slip_id;

  -- a slip is waiting: keep the tables while it is checked
  update public.bookings set status = 'awaiting_review', expires_at = null where id = v.id;
  perform public.apply_booking_tables(v.id);
  return v_slip_id;
end;
$$;

-- ---------------------------------------------------------------- customer: create booking
-- The slip is optional. Without one the booking waits for payment with no time limit and the
-- customer gets the "ได้รับการจองแล้ว รอชำระเงิน" email with the pay link.
create or replace function public.create_booking(
  p_event_id uuid,
  p_table_ids uuid[],
  p_customer_name text,
  p_phone text,
  p_email text default null,
  p_line_id text default null,
  p_shop_name text default null,
  p_note text default null,
  p_product_category text default null,
  p_needs_power boolean default false,
  p_logo_path text default null,
  p_slip_path text default null,
  p_slip_amount integer default null,
  p_slip_transferred_at timestamptz default null
)
returns table (booking_id uuid, booking_no text, total_amount integer, expires_at timestamptz, pay_token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.events;
  v_booking public.bookings;
  v_tables_total integer;
  v_count integer;
  v_power integer;
begin
  perform public.release_expired_holds();

  select * into v_event from public.events where id = p_event_id;
  if v_event.id is null or v_event.status <> 'open' then
    raise exception 'event is not open for booking';
  end if;
  if coalesce(array_length(p_table_ids, 1), 0) = 0 then
    raise exception 'no tables selected';
  end if;
  if coalesce(trim(p_customer_name), '') = '' or coalesce(trim(p_phone), '') = '' then
    raise exception 'name and phone are required';
  end if;

  perform 1 from public.tables
    where id = any (p_table_ids) and event_id = p_event_id
    for update;

  select count(*), coalesce(sum(coalesce(t.price_override, z.price, 0)), 0)
    into v_count, v_tables_total
    from public.tables t left join public.zones z on z.id = t.zone_id
    where t.id = any (p_table_ids) and t.event_id = p_event_id and t.status = 'available';

  if v_count <> array_length(p_table_ids, 1) then
    raise exception 'some tables are no longer available';
  end if;

  -- power is charged once per booking (shop)
  v_power := case when p_needs_power then v_event.power_fee else 0 end;

  insert into public.bookings (event_id, customer_name, phone, email, line_id, shop_name,
                               customer_note, product_category, needs_power, power_fee, logo_path,
                               subtotal_amount, discount_amount, total_amount, status, expires_at)
  values (p_event_id, trim(p_customer_name), trim(p_phone), nullif(p_email, ''), nullif(p_line_id, ''),
          nullif(p_shop_name, ''), nullif(p_note, ''), p_product_category, coalesce(p_needs_power, false),
          v_power, p_logo_path, v_tables_total + v_power, 0, v_tables_total + v_power,
          case when p_slip_path is null then 'pending_payment' else 'awaiting_review' end,
          null)
  returning * into v_booking;

  insert into public.booking_tables (booking_id, table_id, price)
  select v_booking.id, t.id, coalesce(t.price_override, z.price, 0)
  from public.tables t left join public.zones z on z.id = t.zone_id
  where t.id = any (p_table_ids);

  update public.tables set status = 'held', held_until = null
  where id = any (p_table_ids);

  if p_slip_path is not null then
    insert into public.payment_slips (booking_id, image_path, amount, transferred_at)
    values (v_booking.id, p_slip_path, p_slip_amount, p_slip_transferred_at);
  elsif v_booking.email is not null then
    -- sent after commit by pg_net; the function skips it once received_email_sent_at is set
    perform public.queue_booking_email(v_booking.id, 'received');
  end if;

  return query select v_booking.id, v_booking.booking_no, v_booking.total_amount, v_booking.expires_at,
                      v_booking.pay_token;
end;
$$;

-- ---------------------------------------------------------------- Slip2Go: failed slip
-- A slip that clearly fails the check. Booking still waiting for its first money: it waits for a
-- new slip with no time limit, and the 3rd bad slip cancels it. Booking that already has money:
-- never cancelled. retry_until is always null now (kept in the result for callers).
create or replace function public.auto_reject_slip(p_slip_id uuid, p_reason text)
returns table (retry_until timestamptz, cancelled boolean, attempts integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_failed integer;
  c_max_attempts constant integer := 3;
begin
  select b.* into v_booking
    from public.bookings b join public.payment_slips s on s.booking_id = b.id
    where s.id = p_slip_id
    for update of b;
  if v_booking.id is null then raise exception 'slip not found'; end if;

  update public.payment_slips
    set status = 'rejected', reject_reason = p_reason, reviewed_at = now()
    where id = p_slip_id and status = 'pending';

  if v_booking.status not in ('pending_payment', 'awaiting_review', 'rejected', 'partially_paid') then
    return query select null::timestamptz, false, 0;
    return;
  end if;

  select count(*) into v_failed from public.payment_slips
    where booking_id = v_booking.id and status = 'rejected'
      and reviewed_by is null and verify_status = 'failed';

  -- already partially paid (or more): back to what the money says, tables stay locked
  if v_booking.secured_at is not null then
    update public.bookings set admin_note = p_reason where id = v_booking.id;
    perform public.sync_booking_payment(v_booking.id, false, false);
    return query select null::timestamptz, false, v_failed;
    return;
  end if;

  if v_failed >= c_max_attempts then
    if v_booking.paid_amount > 0 then
      -- money is in: do not cancel, hand to admins
      update public.bookings
        set status = 'awaiting_review', expires_at = null, payment_flag = 'stranded',
            admin_note = format('สลิปไม่ผ่าน %s ครั้ง แต่มีเงินที่นับแล้ว %s บาท ต้องคืน/ติดตาม (ล่าสุด: %s)',
                                v_failed, v_booking.paid_amount, p_reason)
        where id = v_booking.id;
      perform public.apply_booking_tables(v_booking.id);
      return query select null::timestamptz, false, v_failed;
      return;
    end if;
    update public.bookings
      set status = 'cancelled', expires_at = null,
          admin_note = format('ยกเลิกอัตโนมัติ: สลิปไม่ผ่าน %s ครั้ง (ล่าสุด: %s)', v_failed, p_reason)
      where id = v_booking.id;
    update public.tables t set status = 'available', held_until = null
    from public.booking_tables bt
    where bt.booking_id = v_booking.id and bt.table_id = t.id and t.status <> 'booked';
    return query select null::timestamptz, true, v_failed;
    return;
  end if;

  -- wait for a new slip, no time limit
  update public.bookings
    set status = 'pending_payment', expires_at = null, admin_note = p_reason
    where id = v_booking.id;
  perform public.apply_booking_tables(v_booking.id);

  return query select null::timestamptz, false, v_failed;
end;
$$;
revoke execute on function public.auto_reject_slip(uuid, text) from public, anon, authenticated;
grant execute on function public.auto_reject_slip(uuid, text) to service_role;

-- ---------------------------------------------------------------- admin: change tables
-- As before, plus the discount follows the new price: a free booking stays free (its discount
-- becomes the new full price); a baht discount stays the same baht, capped at the new price.
create or replace function public.change_booking_tables(
  p_booking_id uuid,
  p_table_ids uuid[],
  p_note text default null
)
returns table (old_total integer, new_total integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_event public.events;
  v_count integer;
  v_tables_total integer;
  v_power integer;
  v_subtotal integer;
  v_discount integer;
  v_old integer;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if v_booking.id is null then raise exception 'booking not found'; end if;
  if v_booking.status not in ('pending_payment', 'awaiting_review', 'partially_paid', 'confirmed') then
    raise exception 'booking is not active';
  end if;
  if coalesce(array_length(p_table_ids, 1), 0) = 0 then
    raise exception 'no tables selected';
  end if;
  select * into v_event from public.events where id = v_booking.event_id;

  perform 1 from public.tables
    where id = any (p_table_ids)
       or id in (select table_id from public.booking_tables where booking_id = p_booking_id)
    for update;

  select count(*), coalesce(sum(coalesce(t.price_override, z.price, 0)), 0)
    into v_count, v_tables_total
    from public.tables t left join public.zones z on z.id = t.zone_id
    where t.id = any (p_table_ids)
      and t.event_id = v_booking.event_id
      and (t.status = 'available'
           or t.id in (select table_id from public.booking_tables where booking_id = p_booking_id));
  if v_count <> array_length(p_table_ids, 1) then
    raise exception 'some tables are no longer available';
  end if;

  update public.tables set status = 'available', held_until = null
  where id in (select table_id from public.booking_tables where booking_id = p_booking_id)
    and not (id = any (p_table_ids));

  delete from public.booking_tables where booking_id = p_booking_id;
  insert into public.booking_tables (booking_id, table_id, price)
  select p_booking_id, t.id, coalesce(t.price_override, z.price, 0)
  from public.tables t left join public.zones z on z.id = t.zone_id
  where t.id = any (p_table_ids);

  -- power is charged once per booking
  v_power := case when v_booking.needs_power then v_event.power_fee else 0 end;
  v_subtotal := v_tables_total + v_power;
  v_discount := case when v_booking.is_free then v_subtotal
                     else least(v_booking.discount_amount, v_subtotal) end;
  v_old := v_booking.total_amount;

  update public.bookings
    set power_fee = v_power,
        subtotal_amount = v_subtotal,
        discount_amount = v_discount,
        total_amount = v_subtotal - v_discount,
        admin_note = coalesce(nullif(p_note, ''), admin_note)
  where id = p_booking_id;

  if v_booking.status = 'awaiting_review' then
    -- a slip is being checked: leave the status to that check
    perform public.apply_booking_tables(p_booking_id);
  else
    perform public.sync_booking_payment(p_booking_id, false, false);
  end if;

  return query select v_old, v_subtotal - v_discount;
end;
$$;
revoke execute on function public.change_booking_tables(uuid, uuid[], text) from public, anon;
grant execute on function public.change_booking_tables(uuid, uuid[], text) to authenticated;

-- ---------------------------------------------------------------- admin: discount / free
-- p_free: the discount is the whole price (and stays so when tables change). Otherwise p_amount
-- baht off (0 removes the discount). Then the status follows the money for the new amount due:
-- nothing left to pay -> confirmed and the confirmation email goes out. A booking with nothing
-- paid that owes money again goes back to pending_payment.
create or replace function public.set_booking_discount(
  p_booking_id uuid,
  p_amount integer,
  p_free boolean default false
)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.bookings;
  v_discount integer;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;

  select * into v from public.bookings where id = p_booking_id for update;
  if v.id is null then raise exception 'booking not found'; end if;
  if v.status not in ('pending_payment', 'awaiting_review', 'partially_paid', 'confirmed', 'rejected') then
    raise exception 'booking is not active';
  end if;

  v_discount := case when coalesce(p_free, false) then v.subtotal_amount else coalesce(p_amount, 0) end;
  if v_discount < 0 then raise exception 'discount cannot be negative'; end if;
  if v_discount > v.subtotal_amount then raise exception 'discount is more than the price'; end if;

  update public.bookings
    set discount_amount = v_discount,
        is_free = coalesce(p_free, false),
        total_amount = subtotal_amount - v_discount
    where id = p_booking_id
    returning * into v;

  -- a free booking made paid again with nothing paid: back to waiting for payment (not
  -- "partially paid" with 0 baht); the next confirmation sends a new email
  if v.paid_amount <= 0 and v.total_amount > 0 and v.status in ('confirmed', 'partially_paid') then
    update public.bookings
      set status = 'pending_payment', secured_at = null, confirmed_at = null,
          confirmation_email_status = null, confirmation_email_error = null,
          confirmation_email_sent_at = null, confirmation_email_id = null
      where id = p_booking_id
      returning * into v;
  end if;

  -- a slip is being checked and money is still owed: leave the status to that check
  if v.status = 'awaiting_review' and v.paid_amount < v.total_amount then
    perform public.apply_booking_tables(p_booking_id);
  else
    v := public.sync_booking_payment(p_booking_id, false, false);
  end if;
  return v;
end;
$$;
revoke execute on function public.set_booking_discount(uuid, integer, boolean) from public, anon;
grant execute on function public.set_booking_discount(uuid, integer, boolean) to authenticated;

-- ---------------------------------------------------------------- pay page
-- Adds the full price and the discount; no hold time is shown any more.
create or replace function public.payment_page(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.bookings;
  e public.events;
begin
  if p_token is null or length(p_token) < 32 then return null; end if;
  select * into v from public.bookings where pay_token = p_token;
  if v.id is null then return null; end if;
  select * into e from public.events where id = v.event_id;

  return jsonb_build_object(
    'booking_no', v.booking_no,
    'status', v.status,
    'shop_name', v.shop_name,
    'customer_name', v.customer_name,
    'subtotal_amount', v.subtotal_amount,
    'discount_amount', v.discount_amount,
    'is_free', v.is_free,
    'total_amount', v.total_amount,
    'paid_amount', v.paid_amount,
    'power_fee', v.power_fee,
    'expires_at', v.expires_at,
    'created_at', v.created_at,
    'event', jsonb_build_object(
      'name', e.name,
      'slug', e.slug,
      'bank_name', e.bank_name,
      'bank_account_no', e.bank_account_no,
      'bank_account_name', e.bank_account_name,
      'bank_info', e.bank_info,
      'hold_minutes', e.hold_minutes,
      'installment_min_percent', e.installment_min_percent,
      'installment_due_at', e.installment_due_at
    ),
    'tables', coalesce((
      select jsonb_agg(jsonb_build_object('code', t.code, 'price', bt.price) order by t.code)
      from public.booking_tables bt join public.tables t on t.id = bt.table_id
      where bt.booking_id = v.id), '[]'::jsonb),
    -- counted money, voided entries left out
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'kind', p.kind, 'amount', p.amount,
                                          'created_at', p.created_at) order by p.created_at)
      from public.booking_payments p
      where p.booking_id = v.id and p.kind <> 'void'
        and not exists (select 1 from public.booking_payments x where x.voids_id = p.id)), '[]'::jsonb),
    -- the customer's own slips (waiting or not accepted, with the reason)
    'slips', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'status', s.status, 'amount', s.amount,
                                          'created_at', s.created_at, 'reject_reason', s.reject_reason,
                                          'verify_status', s.verify_status) order by s.created_at)
      from public.payment_slips s
      where s.booking_id = v.id and s.added_by is null and s.status <> 'approved'), '[]'::jsonb)
  );
end;
$$;
revoke execute on function public.payment_page(text) from public;
grant execute on function public.payment_page(text) to anon, authenticated;
