-- Survey links by email (Army 2026-12-21).
-- One invite per survey and customer email: bookings of one event with the same email get one
-- email listing all their booths. The link in that email carries the invite's token
-- (/survey/<code>?r=<token>), so an answer sent through it is tied to the shop:
-- "ตอบแล้ว" in the back office, the shop name beside the answer, one answer per link.
-- The public link / QR stays anonymous.

create table public.survey_invites (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys (id) on delete cascade,
  /** lower(trim(email)) */
  email_key text not null,
  booking_ids uuid[] not null default '{}',
  /** shop names + booths at the last send, shown beside answers in the results */
  shop_label text,
  token text not null unique
    default replace(gen_random_uuid()::text, '-', ''),
  /** the last attempt: sent, failed, or redirected (EMAIL_REDIRECT_TO was on: not counted) */
  last_status text check (last_status in ('sent', 'failed', 'redirected')),
  last_error text,
  last_attempt_at timestamptz,
  /** last real send to the customer (null = not sent yet) */
  sent_at timestamptz,
  send_count integer not null default 0,
  responded_at timestamptz,
  response_id uuid,
  created_at timestamptz not null default now(),
  unique (survey_id, email_key)
);
create index survey_invites_booking_ids_idx on public.survey_invites using gin (booking_ids);

alter table public.survey_invites enable row level security;
-- admins read; only the Edge Function (service_role) and the functions below write
create policy "survey invites admin read" on public.survey_invites
  for select to authenticated using ((select public.is_admin()));
revoke insert, update, delete on public.survey_invites from anon, authenticated;

alter table public.survey_responses
  add column invite_id uuid references public.survey_invites (id) on delete set null;
alter table public.survey_invites
  add constraint survey_invites_response_id_fkey
  foreign key (response_id) references public.survey_responses (id) on delete set null;

-- a deleted answer frees its link again
create or replace function public.survey_invites_answer_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.invite_id is not null then
    update public.survey_invites
      set responded_at = null, response_id = null
      where id = old.invite_id and response_id = old.id;
  end if;
  return old;
end;
$$;
create trigger survey_responses_free_invite
  after delete on public.survey_responses
  for each row execute function public.survey_invites_answer_deleted();

alter table public.email_logs drop constraint email_logs_kind_check;
alter table public.email_logs add constraint email_logs_kind_check
  check (kind in ('confirmation', 'test', 'resend', 'partial', 'received', 'survey', 'survey_test'));

-- Public page: has this personal link answered already? null = no such link for this survey.
create or replace function public.survey_invite_answered(p_code text, p_token text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select i.responded_at is not null
  from public.survey_invites i
  join public.surveys s on s.id = i.survey_id
  where s.code = p_code and i.token = p_token
    and length(p_code) <= 64 and length(p_token) <= 64;
$$;
revoke all on function public.survey_invite_answered(text, text) from public;
grant execute on function public.survey_invite_answered(text, text) to anon, authenticated;

-- submit_survey_response gains p_invite (the token from the email link). Same errors as before.
-- A valid personal link answers once (the device check is skipped for it); an unknown token is
-- ignored and the answer counts as anonymous.
drop function if exists public.submit_survey_response(text, jsonb, uuid, text);
create or replace function public.submit_survey_response(
  p_code text,
  p_answers jsonb,
  p_device uuid default null,
  p_locale text default null,
  p_invite text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.surveys;
  inv public.survey_invites;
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

  if p_invite is not null and length(p_invite) <= 64 then
    select * into inv from public.survey_invites
      where survey_id = s.id and token = p_invite
      for update;
  end if;

  if inv.id is not null then
    if inv.responded_at is not null then raise exception 'already answered'; end if;
  elsif s.one_per_device and p_device is not null and exists (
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

  insert into public.survey_responses (survey_id, answers, device_id, locale, ip_hash, invite_id)
  values (
    s.id,
    p_answers,
    p_device,
    case when p_locale in ('th', 'en', 'zh-Hant') then p_locale else null end,
    v_hash,
    inv.id
  )
  returning id into v_id;

  if inv.id is not null then
    update public.survey_invites set responded_at = now(), response_id = v_id where id = inv.id;
  end if;
  return v_id;
end;
$$;
revoke all on function public.submit_survey_response(text, jsonb, uuid, text, text) from public;
grant execute on function public.submit_survey_response(text, jsonb, uuid, text, text)
  to anon, authenticated;
