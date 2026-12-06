-- Event logo + venue photos (Army 2026-12-06).
-- Uploaded in the back office event form, shown on the public booking page.
--   logo_url      public URL of the event's logo; null = no logo shown
--   venue_photos  public URLs of up to 5 venue photos, in display order
-- events is already readable by everyone (select *), so no table policy change is needed.
alter table public.events
  add column if not exists logo_url text,
  add column if not exists venue_photos text[] not null default '{}';

alter table public.events
  drop constraint if exists events_venue_photos_max5;
alter table public.events
  add constraint events_venue_photos_max5
  check (coalesce(array_length(venue_photos, 1), 0) <= 5);

-- Public bucket for event images; only admins may upload, change or delete.
insert into storage.buckets (id, name, public) values ('event-media', 'event-media', true)
  on conflict (id) do nothing;

drop policy if exists "event-media admin write" on storage.objects;
create policy "event-media admin write" on storage.objects for all to authenticated
  using (bucket_id = 'event-media' and (select public.is_admin()))
  with check (bucket_id = 'event-media' and (select public.is_admin()));
