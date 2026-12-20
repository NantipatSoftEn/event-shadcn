-- Shop check-in by QR code (Army 2026-12-21).
-- Every booking gets a check-in token. Its QR (in the confirmation email and in the back office)
-- opens /admin/checkin?t=<token>; staff scan it at the vendor desk, the booking's shop shows up,
-- staff fill in who registered, tick "รับป้ายร้าน" and press เช็คอิน. Scanning is the shop's
-- signature that it came.
-- Check-ins are kept per day of the event (day = 'YYYY-MM-DD', Bangkok time), and in a separate
-- 'trial' day for trying the system out; trial rows can be wiped without touching real days.
-- The shop sign (ป้ายร้าน) is handed out once per event: the day it was ticked is shown on later
-- days (trial counts on its own).

alter table public.bookings
  add column checkin_token text not null unique
    default replace(gen_random_uuid()::text, '-', '');

create table public.booking_checkins (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  day text not null check (day = 'trial' or day ~ '^\d{4}-\d{2}-\d{2}$'),
  registrant_name text,
  registrant_phone text,
  sign_received boolean not null default false,
  method text not null default 'scan' check (method in ('scan', 'manual')),
  checked_in_at timestamptz not null default now(),
  /** admin email (public.current_admin_email()) */
  checked_in_by text,
  updated_at timestamptz not null default now(),
  updated_by text,
  unique (booking_id, day)
);
create index booking_checkins_event_day_idx on public.booking_checkins (event_id, day);

alter table public.booking_checkins enable row level security;
-- admins read; writes go through the functions below
create policy "booking checkins admin read" on public.booking_checkins
  for select to authenticated using ((select public.is_admin()));
revoke insert, update, delete on public.booking_checkins from anon, authenticated;

alter publication supabase_realtime add table public.booking_checkins;

-- Check a shop in for a day, or change that day's check-in (name, phone, sign).
-- The first check-in keeps its time, method and admin; later saves only change the details.
-- The sign is handed out once: ticking it when another day (same kind: real or trial) already has
-- it is ignored.
create or replace function public.checkin_save(
  p_booking uuid,
  p_day text,
  p_name text default null,
  p_phone text default null,
  p_sign boolean default false,
  p_method text default 'scan'
)
returns public.booking_checkins
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  v_admin text;
  v_sign boolean := coalesce(p_sign, false);
  r public.booking_checkins;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_day is null or not (p_day = 'trial' or p_day ~ '^\d{4}-\d{2}-\d{2}$') then
    raise exception 'bad day';
  end if;
  select * into b from public.bookings where id = p_booking;
  if not found then raise exception 'booking not found'; end if;
  if b.status <> 'confirmed' then raise exception 'booking not confirmed'; end if;
  v_admin := public.current_admin_email();

  if v_sign and exists (
    select 1 from public.booking_checkins c
    where c.booking_id = p_booking and c.day <> p_day and c.sign_received
      and ((c.day = 'trial') = (p_day = 'trial'))
  ) then
    v_sign := false;
  end if;

  insert into public.booking_checkins as c (
    booking_id, event_id, day, registrant_name, registrant_phone, sign_received, method,
    checked_in_by, updated_by
  )
  values (
    p_booking, b.event_id, p_day,
    nullif(btrim(left(p_name, 200)), ''),
    nullif(btrim(left(p_phone, 50)), ''),
    v_sign,
    case when p_method = 'manual' then 'manual' else 'scan' end,
    v_admin, v_admin
  )
  on conflict (booking_id, day) do update set
    registrant_name = excluded.registrant_name,
    registrant_phone = excluded.registrant_phone,
    sign_received = excluded.sign_received,
    updated_at = now(),
    updated_by = v_admin
  returning * into r;
  return r;
end;
$$;
revoke all on function public.checkin_save(uuid, text, text, text, boolean, text) from public;
grant execute on function public.checkin_save(uuid, text, text, text, boolean, text) to authenticated;

-- Undo a day's check-in.
create or replace function public.checkin_undo(p_booking uuid, p_day text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  delete from public.booking_checkins where booking_id = p_booking and day = p_day;
end;
$$;
revoke all on function public.checkin_undo(uuid, text) from public;
grant execute on function public.checkin_undo(uuid, text) to authenticated;

-- "ล้างข้อมูลทดลอง": remove an event's trial check-ins. Returns how many were removed.
create or replace function public.checkin_clear_trial(p_event uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  delete from public.booking_checkins where event_id = p_event and day = 'trial';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.checkin_clear_trial(uuid) from public;
grant execute on function public.checkin_clear_trial(uuid) to authenticated;
