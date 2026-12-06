-- Live countdown on the public booking page (Army 2026-12-06).
-- Set per event in the back office, like the event name or bank account:
--   countdown_at     the moment the countdown reaches zero; null = no countdown shown
--   countdown_label  text above the clock, e.g. "ปิดรับจองใน"; null = default label in the app
-- events is already readable by everyone (select *), so no policy change is needed.
alter table public.events
  add column if not exists countdown_at timestamptz,
  add column if not exists countdown_label text;
