-- The public floorplan shows a popup with the shop's name and logo when a booked table is tapped.
-- booked_logos now also returns the shop name and booking id (to group a shop's tables).
-- Still only confirmed bookings that uploaded a logo.

drop function if exists public.booked_logos(uuid);

create function public.booked_logos(p_event_id uuid)
returns table (table_id uuid, logo_path text, shop_name text, booking_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select bt.table_id, b.logo_path, b.shop_name, b.id
  from public.booking_tables bt
  join public.bookings b on b.id = bt.booking_id
  where b.event_id = p_event_id
    and b.status = 'confirmed'
    and b.logo_path is not null;
$$;

grant execute on function public.booked_logos(uuid) to anon, authenticated;
