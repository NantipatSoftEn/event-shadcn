-- Yellow alert banner at the top of the public booking page (Army 2026-12-07).
-- Set per event in the back office:
--   alert_text     first line = big heading, further lines = smaller details; null = nothing to show
--   alert_enabled  on/off switch, so the text can be kept while the banner is hidden
-- events is already readable by everyone (select *), so no policy change is needed.
alter table public.events
  add column if not exists alert_text text,
  add column if not exists alert_enabled boolean not null default false;
