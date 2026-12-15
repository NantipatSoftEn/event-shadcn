-- History of table changes on a booking, so the back office can show how many tables were
-- moved, added or removed (overview, calendar, booking sheet). Written by change_booking_tables;
-- changes made before this migration were not recorded.
--   moved    a table given up and another taken in the same change (paired first)
--   added    tables taken beyond the ones given up
--   removed  tables given up beyond the ones taken
-- e.g. A1,A2 -> B1,B2,B3 = moved 2, added 1;  A1,A2,A3 -> B1 = moved 1, removed 2.

create table public.booking_table_changes (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  old_codes text[] not null default '{}',
  new_codes text[] not null default '{}',
  moved integer not null default 0 check (moved >= 0),
  added integer not null default 0 check (added >= 0),
  removed integer not null default 0 check (removed >= 0),
  old_total integer,
  new_total integer,
  note text,
  changed_by uuid references auth.users (id) on delete set null,
  changed_by_email text,
  changed_at timestamptz not null default now()
);
create index booking_table_changes_booking_idx on public.booking_table_changes (booking_id, changed_at);
create index booking_table_changes_event_idx on public.booking_table_changes (event_id, changed_at);

alter table public.booking_table_changes enable row level security;
create policy "booking table changes admin read" on public.booking_table_changes
  for select to authenticated using ((select public.is_admin()));
revoke insert, update, delete on public.booking_table_changes from anon, authenticated;

-- same as before (20261206040000_no_slip_booking.sql), plus the history row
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
  v_old_ids uuid[];
  v_old_codes text[];
  v_new_codes text[];
  v_added integer;
  v_removed integer;
  v_moved integer;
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

  -- remember the tables before the change, for the history
  select coalesce(array_agg(bt.table_id), '{}') into v_old_ids
    from public.booking_tables bt where bt.booking_id = p_booking_id;
  select coalesce(array_agg(t.code order by t.code), '{}') into v_old_codes
    from public.tables t where t.id = any (v_old_ids);
  select coalesce(array_agg(t.code order by t.code), '{}') into v_new_codes
    from public.tables t where t.id = any (p_table_ids);
  select count(*) into v_added from unnest(p_table_ids) n(id) where not (n.id = any (v_old_ids));
  select count(*) into v_removed from unnest(v_old_ids) o(id) where not (o.id = any (p_table_ids));
  -- a table out and a table in is one move; what is left over was added or removed
  v_moved := least(v_added, v_removed);
  v_added := v_added - v_moved;
  v_removed := v_removed - v_moved;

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

  if v_moved + v_added + v_removed > 0 then
    insert into public.booking_table_changes
      (booking_id, event_id, old_codes, new_codes, moved, added, removed,
       old_total, new_total, note, changed_by, changed_by_email)
    values
      (p_booking_id, v_booking.event_id, v_old_codes, v_new_codes, v_moved, v_added, v_removed,
       v_old, v_subtotal - v_discount, nullif(p_note, ''), auth.uid(), public.current_admin_email());
  end if;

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
