-- Event surveys ("แบบประเมิน", Army 2026-12-18).
-- An event can have several surveys. Each survey has one public link /survey/<code>:
-- anyone with the link can answer, no login, answers are anonymous (not tied to a booking).
--
-- The questions live in surveys.definition (jsonb): sections -> questions, with the
-- show-if conditions and "go to section" jumps. The app owns that shape
-- (src/features/surveys/data/schema.ts). Deleting a question that already has answers only
-- marks it deleted in the definition, so old answers stay readable in the results.
--
-- survey_responses.answers is jsonb keyed by question id.
-- Respondents' files go to the private bucket survey-uploads/<survey id>/...

create table public.surveys (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  -- public link code: random, cannot be guessed from the event
  code text not null unique
    default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  title text not null,
  description text,
  status text not null default 'draft' check (status in ('draft', 'open', 'closed')),
  -- optional automatic window, only while status = 'open'
  opens_at timestamptz,
  closes_at timestamptz,
  -- optional cap: the survey stops taking answers once it has this many
  max_responses integer check (max_responses is null or max_responses > 0),
  -- true = one answer per browser (remembered on the device + checked by device id)
  one_per_device boolean not null default true,
  thank_you_text text,
  closed_text text,
  cover_url text,
  theme_color text check (theme_color is null or theme_color ~ '^#[0-9a-fA-F]{6}$'),
  show_event_logo boolean not null default true,
  definition jsonb not null default '{"sections": []}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index surveys_event_id_idx on public.surveys (event_id);

create table public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys (id) on delete cascade,
  created_at timestamptz not null default now(),
  answers jsonb not null default '{}'::jsonb,
  -- random id the browser keeps in localStorage (same one the visitor counter uses)
  device_id uuid,
  locale text,
  -- md5 of the caller's IP + survey id, only for the spam limit; the IP itself is not kept
  ip_hash text
);
create index survey_responses_survey_created_idx
  on public.survey_responses (survey_id, created_at);
create index survey_responses_device_idx
  on public.survey_responses (survey_id, device_id);
create index survey_responses_ip_idx
  on public.survey_responses (survey_id, ip_hash, created_at);

alter table public.surveys enable row level security;
alter table public.survey_responses enable row level security;

create policy "surveys admin all" on public.surveys for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "survey responses admin read" on public.survey_responses
  for select to authenticated using ((select public.is_admin()));
create policy "survey responses admin delete" on public.survey_responses
  for delete to authenticated using ((select public.is_admin()));
-- no insert policy: answers go in through submit_survey_response

create or replace function public.surveys_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger surveys_touch before update on public.surveys
  for each row execute function public.surveys_touch();

-- Is the survey taking answers right now? Returns null when yes, else the reason:
-- 'draft', 'closed', 'not_yet', 'ended', 'full'.
create or replace function public.survey_block_reason(p_survey public.surveys)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_survey.status = 'draft' then 'draft'
    when p_survey.status = 'closed' then 'closed'
    when p_survey.opens_at is not null and now() < p_survey.opens_at then 'not_yet'
    when p_survey.closes_at is not null and now() >= p_survey.closes_at then 'ended'
    when p_survey.max_responses is not null and (
      select count(*) from public.survey_responses r where r.survey_id = p_survey.id
    ) >= p_survey.max_responses then 'full'
    else null
  end;
$$;
revoke all on function public.survey_block_reason(public.surveys) from public;

-- The public page. Drafts are only shown to admins (preview).
create or replace function public.get_public_survey(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.surveys;
  e public.events;
  v_reason text;
begin
  if p_code is null or length(p_code) > 64 then return null; end if;
  select * into s from public.surveys where code = p_code;
  if not found then return null; end if;
  if s.status = 'draft' and not coalesce(public.is_admin(), false) then return null; end if;
  select * into e from public.events where id = s.event_id;
  v_reason := public.survey_block_reason(s);
  return jsonb_build_object(
    'id', s.id,
    'title', s.title,
    'description', s.description,
    'status', s.status,
    'opens_at', s.opens_at,
    'closes_at', s.closes_at,
    'one_per_device', s.one_per_device,
    'thank_you_text', s.thank_you_text,
    'closed_text', s.closed_text,
    'cover_url', s.cover_url,
    'theme_color', s.theme_color,
    'show_event_logo', s.show_event_logo,
    'definition', s.definition,
    'blocked', v_reason,
    'event_name', e.name,
    'event_logo_url', e.logo_url
  );
end;
$$;
revoke all on function public.get_public_survey(text) from public;
grant execute on function public.get_public_survey(text) to anon, authenticated;

-- Send one answer set. Errors (English codes, mapped to text by the app):
-- 'survey not found', 'survey not open: <reason>', 'already answered', 'too many answers',
-- 'answers too large'.
create or replace function public.submit_survey_response(
  p_code text,
  p_answers jsonb,
  p_device uuid default null,
  p_locale text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.surveys;
  v_reason text;
  v_headers jsonb;
  v_ip text;
  v_hash text;
  v_id uuid;
begin
  if p_code is null or length(p_code) > 64 then raise exception 'survey not found'; end if;
  -- lock the survey row so the max_responses cap holds under concurrent sends
  select * into s from public.surveys where code = p_code for update;
  if not found then raise exception 'survey not found'; end if;
  v_reason := public.survey_block_reason(s);
  if v_reason is not null then raise exception 'survey not open: %', v_reason; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'answers must be an object';
  end if;
  if pg_column_size(p_answers) > 200000 then raise exception 'answers too large'; end if;

  if s.one_per_device and p_device is not null and exists (
    select 1 from public.survey_responses r where r.survey_id = s.id and r.device_id = p_device
  ) then
    raise exception 'already answered';
  end if;

  begin
    v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then
    v_headers := null;
  end;
  v_ip := coalesce(
    v_headers ->> 'cf-connecting-ip',
    split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1)
  );
  if v_ip is not null and btrim(v_ip) <> '' then
    v_hash := md5(btrim(v_ip) || ':' || s.id::text);
    -- one network: at most 30 answers per survey in 10 minutes (an event venue shares Wi-Fi)
    if (
      select count(*) from public.survey_responses r
      where r.survey_id = s.id and r.ip_hash = v_hash
        and r.created_at > now() - interval '10 minutes'
    ) >= 30 then
      raise exception 'too many answers';
    end if;
  end if;

  insert into public.survey_responses (survey_id, answers, device_id, locale, ip_hash)
  values (
    s.id,
    p_answers,
    p_device,
    case when p_locale in ('th', 'en', 'zh-Hant') then p_locale else null end,
    v_hash
  )
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.submit_survey_response(text, jsonb, uuid, text) from public;
grant execute on function public.submit_survey_response(text, jsonb, uuid, text)
  to anon, authenticated;

-- Answer counts for the survey list in the back office.
create or replace function public.survey_response_counts()
returns table (survey_id uuid, responses bigint, last_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.survey_id, count(*), max(r.created_at)
  from public.survey_responses r
  where public.is_admin()
  group by r.survey_id;
$$;
revoke all on function public.survey_response_counts() from public;
grant execute on function public.survey_response_counts() to authenticated;

-- ---------------------------------------------------------------- respondents' files
-- Private bucket, 5 MB a file, images and PDF only. Anyone may add a file under the folder
-- of a survey that is taking answers; only admins can read or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'survey-uploads', 'survey-uploads', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
        'application/pdf']
)
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.survey_accepts_uploads(p_folder text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.surveys s
    where s.id::text = p_folder and public.survey_block_reason(s) is null
  );
$$;
revoke all on function public.survey_accepts_uploads(text) from public;
grant execute on function public.survey_accepts_uploads(text) to anon, authenticated;

drop policy if exists "survey-uploads public insert" on storage.objects;
create policy "survey-uploads public insert" on storage.objects for insert
  to anon, authenticated
  with check (
    bucket_id = 'survey-uploads'
    and public.survey_accepts_uploads((storage.foldername(name))[1])
  );

drop policy if exists "survey-uploads admin read" on storage.objects;
create policy "survey-uploads admin read" on storage.objects for select to authenticated
  using (bucket_id = 'survey-uploads' and (select public.is_admin()));

drop policy if exists "survey-uploads admin delete" on storage.objects;
create policy "survey-uploads admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'survey-uploads' and (select public.is_admin()));
