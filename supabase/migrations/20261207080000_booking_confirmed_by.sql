-- Who or what confirmed a booking, shown in the back office (booking sheet + bookings table).
--   confirmed_via  'admin'    an admin's action made it confirmed (approve / count a slip, add cash,
--                             press "ยืนยันการจอง", make it free ...): confirmed_by(_email) = that admin
--                  'slip2go'  Slip2Go checked the slip and the money reached the total, nobody pressed
--                  'free'     nothing to pay (free table / total 0), confirmed on its own
--                  null       not confirmed, or confirmed before this column existed and not guessable
-- Stamped by a trigger, so every path that confirms a booking is covered without touching each one.
-- Leaving confirmed (tables changed, a payment voided ...) clears the stamp; the next confirm sets it again.

alter table public.bookings
  add column confirmed_via text check (confirmed_via in ('admin', 'slip2go', 'free')),
  add column confirmed_by uuid references auth.users (id) on delete set null,
  add column confirmed_by_email text;

create or replace function public.stamp_booking_confirmer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  if new.status = 'confirmed'
     and (tg_op = 'INSERT' or old.status is distinct from 'confirmed') then
    v_email := public.current_admin_email();
    if v_email is not null then
      new.confirmed_via := 'admin';
      new.confirmed_by := auth.uid();
      new.confirmed_by_email := v_email;
    else
      -- not an admin session: Edge Functions (service_role) or the customer's own booking
      new.confirmed_via := case when coalesce(new.total_amount, 0) <= 0 then 'free' else 'slip2go' end;
      new.confirmed_by := null;
      new.confirmed_by_email := null;
    end if;
  elsif new.status <> 'confirmed' and tg_op = 'UPDATE' and old.status = 'confirmed' then
    new.confirmed_via := null;
    new.confirmed_by := null;
    new.confirmed_by_email := null;
  end if;
  return new;
end;
$$;

revoke all on function public.stamp_booking_confirmer() from public, anon, authenticated;

create trigger bookings_stamp_confirmer
  before insert or update of status on public.bookings
  for each row execute function public.stamp_booking_confirmer();

-- ---------------------------------------------------------------- backfill (best guess)
-- Bookings confirmed before this migration: guess from what is on record.
with last_money as (
  select distinct on (p.booking_id) p.booking_id, p.source, p.created_by, p.created_by_email
  from public.booking_payments p
  where p.kind in ('slip', 'cash')
    and not exists (select 1 from public.booking_payments v where v.voids_id = p.id)
  order by p.booking_id, p.created_at desc
),
last_slip as (
  select distinct on (s.booking_id) s.booking_id, s.reviewed_by, s.verify_status
  from public.payment_slips s
  where s.status = 'approved'
  order by s.booking_id, s.created_at desc
),
guess as (
  select b.id,
    case
      when lm.source = 'slip2go' then 'slip2go'
      when lm.source = 'admin' and lm.created_by_email is not null then 'admin'
      when ls.booking_id is not null and ls.reviewed_by is null and ls.verify_status = 'passed' then 'slip2go'
      when ls.reviewed_by is not null then 'admin'
      when lm.booking_id is null and coalesce(b.total_amount, 0) <= 0 and not b.is_free then 'free'
    end as via,
    case
      when lm.source = 'admin' and lm.created_by_email is not null then lm.created_by
      when (lm.source is distinct from 'slip2go') and ls.reviewed_by is not null then ls.reviewed_by
    end as by_id,
    case
      when lm.source = 'admin' and lm.created_by_email is not null then lm.created_by_email
    end as by_email
  from public.bookings b
  left join last_money lm on lm.booking_id = b.id
  left join last_slip ls on ls.booking_id = b.id
  where b.status = 'confirmed' and b.confirmed_via is null
)
update public.bookings b
  set confirmed_via = g.via,
      confirmed_by = case when g.via = 'admin' then g.by_id end,
      confirmed_by_email = case
        when g.via <> 'admin' then null
        when g.by_email is not null then g.by_email
        else (select lower(i.email) from auth.identities i
              where i.user_id = g.by_id and i.provider = 'google' limit 1)
      end
  from guess g
  where b.id = g.id and g.via is not null;
