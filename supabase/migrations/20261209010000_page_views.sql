-- Visitor counting for the customer pages, shown in the back office ("สถิติผู้เข้าชม").
-- One row per page open on /, /book/<slug> or /pay/<token>. No IP, no personal data:
-- visitor_id is a random id the browser keeps in localStorage, so "unique visitors" means
-- unique browsers. Admins (signed in and on the allowlist) are not counted.
-- The table is closed to clients; rows go in through track_page_view and come out through
-- page_view_stats (admins only). Data is kept forever.

create table public.page_views (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  page text not null check (page in ('home', 'book', 'pay')),
  event_id uuid references public.events (id) on delete set null,
  visitor_id uuid not null
);

create index page_views_created_at_idx on public.page_views (created_at);
create index page_views_event_created_idx on public.page_views (event_id, created_at);

alter table public.page_views enable row level security;
-- no policies: only the security definer functions below touch it

-- p_key: the event slug for 'book', the pay token for 'pay' (only used to find the event,
-- never stored), null for 'home'.
create or replace function public.track_page_view(p_page text, p_key text, p_visitor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event uuid;
begin
  if p_page is null or p_page not in ('home', 'book', 'pay') or p_visitor is null then
    return;
  end if;
  if public.is_admin() then
    return;
  end if;
  if p_page = 'book' and p_key is not null and length(p_key) <= 200 then
    select id into v_event from public.events where slug = p_key;
  elsif p_page = 'pay' and p_key is not null and length(p_key) between 32 and 200 then
    select event_id into v_event from public.bookings where pay_token = p_key;
  end if;
  insert into public.page_views (page, event_id, visitor_id) values (p_page, v_event, p_visitor);
end;
$$;

revoke all on function public.track_page_view(text, text, uuid) from public;
grant execute on function public.track_page_view(text, text, uuid) to anon, authenticated;

-- Back office stats for [p_from, p_to). p_event null = all events (and pages without one).
-- p_bucket 'hour' or 'day', counted in Thai time (Asia/Bangkok). Empty buckets come back as 0.
create or replace function public.page_view_stats(
  p_from timestamptz,
  p_to timestamptz,
  p_bucket text default 'day',
  p_event uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_step interval;
  v_result jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_from is null or p_to is null or p_to <= p_from then raise exception 'bad range'; end if;
  if p_to - p_from > interval '400 days' then raise exception 'range too long'; end if;
  if p_bucket not in ('hour', 'day') then raise exception 'bad bucket'; end if;
  v_step := case p_bucket when 'hour' then interval '1 hour' else interval '1 day' end;

  with v as (
    select pv.*, date_trunc(p_bucket, pv.created_at at time zone 'Asia/Bangkok') as b
    from public.page_views pv
    where pv.created_at >= p_from and pv.created_at < p_to
      and (p_event is null or pv.event_id = p_event)
  ),
  buckets as (
    select generate_series(
      date_trunc(p_bucket, p_from at time zone 'Asia/Bangkok'),
      (p_to - interval '1 microsecond') at time zone 'Asia/Bangkok',
      v_step
    ) as b
  ),
  series as (
    select bk.b, count(v.id) as views, count(distinct v.visitor_id) as visitors
    from buckets bk left join v on v.b = bk.b
    group by bk.b
  ),
  by_page as (
    select v.page, v.event_id, e.name as event_name,
      count(*) as views, count(distinct v.visitor_id) as visitors
    from v left join public.events e on e.id = v.event_id
    group by v.page, v.event_id, e.name
  )
  select jsonb_build_object(
    'views', (select count(*) from v),
    'visitors', (select count(distinct visitor_id) from v),
    'series', coalesce((
      select jsonb_agg(jsonb_build_object(
        'at', to_char(s.b, 'YYYY-MM-DD"T"HH24:MI:SS'),
        'views', s.views, 'visitors', s.visitors) order by s.b)
      from series s), '[]'::jsonb),
    'by_page', coalesce((
      select jsonb_agg(jsonb_build_object(
        'page', p.page, 'event_id', p.event_id, 'event_name', p.event_name,
        'views', p.views, 'visitors', p.visitors) order by p.views desc)
      from by_page p), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.page_view_stats(timestamptz, timestamptz, text, uuid) from public, anon;
grant execute on function public.page_view_stats(timestamptz, timestamptz, text, uuid) to authenticated;
