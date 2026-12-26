-- 0694: what the Review desk's System map shows, and what the agent team that watches it writes down.
--
-- Owner, 2026-12-26: "a chart that shows how everything interacts within the app so that i can tell if there's
-- problems with things and you can automatically fix it in real time ... it needs to cover everything in the app",
-- then a team of agents with a manager, and reviewers ("they are important"). The map itself is worked out from the
-- code and never stored (scripts/build-system-map.mjs). This migration is the part that needs the database:
--
--   1. A CRASH REPORT SAYS WHERE. app_errors (0399) held a message and a minified stack; the page PATH is the same
--      for every screen of a one-page app, so a report could not be put on a screen of the map. Two columns:
--      `screen` (the tab the climber was on: "today", "crew", "route:planner") and `source` (the read that failed,
--      by its name in the app's code, or what a failed save was trying to do). Two more kinds: 'read' and 'save',
--      a read or a save the server refused or broke on. Neither carries anything a climber typed.
--   2. system_checks: the latest answer of each test the team's manager runs (a table answers, a background
--      function is deployed, a job ran when it should, an outside service answers). One row per test.
--   3. system_incidents: one row per PROBLEM the manager decided is real, with the steps of its fix as the chart
--      shows them, the specialist it was handed to, the Reviewer's verdict, and whether it waits for the owner.
--   4. system_team: one row. The Pause switch, and the manager's daily summary.
--   5. Three things only the OWNER may do, each a function: approve a fix that waits (a change to the live
--      database, a deletion, sign-in or legal text, a second attempt), take a fix back, and pause the team.
--      is_owner() (0641) is an admin who is not the autopilot's account: an AI account must not approve its own fix.
--
-- Read: admins only, all four. Write: the service key only (scripts/system-watch.mjs), plus the three functions.
-- A climber's client can read and write none of it.

begin;

-- ── 1. app_errors: which screen, which read or save ────────────────────────────────────────────────────────────
alter table public.app_errors add column if not exists screen text;
alter table public.app_errors add column if not exists source text;
alter table public.app_errors drop constraint if exists app_errors_screen_check;
alter table public.app_errors add constraint app_errors_screen_check check (screen is null or char_length(screen) <= 40);
alter table public.app_errors drop constraint if exists app_errors_source_check;
alter table public.app_errors add constraint app_errors_source_check check (source is null or char_length(source) <= 120);
alter table public.app_errors drop constraint if exists app_errors_kind_check;
alter table public.app_errors add constraint app_errors_kind_check check (kind in ('render', 'error', 'rejection', 'read', 'save'));

comment on column public.app_errors.screen is 'The tab the climber was on (0694): a NAV id, "route" or "route:<tab>", or "desk". Never a path, an id or a query.';
comment on column public.app_errors.source is 'For kind read: the failed read''s name in the app''s code (its query key). For kind save: the one verb of what the save was doing ("save", "send"). One word of letters, digits and : _ . - only; never what a climber typed.';

-- The old seven-argument function goes: PostgREST cannot choose between it and the nine-argument one when a call
-- names only the first seven. A build from before this migration still files: the two new arguments default.
drop function if exists public.file_app_error(text, text, text, text, text, text, text);

create or replace function public.file_app_error(p_kind text, p_message text, p_stack text default null,
  p_component_stack text default null, p_path text default null, p_build text default null,
  p_user_agent text default null, p_screen text default null, p_source text default null)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_msg text := left(nullif(btrim(coalesce(p_message, '')), ''), 1000);
  v_path text := left(nullif(btrim(coalesce(p_path, '')), ''), 300);
  v_screen text := left(nullif(btrim(coalesce(p_screen, '')), ''), 40);
  v_source text := left(nullif(btrim(coalesce(p_source, '')), ''), 120);
begin
  if p_kind not in ('render', 'error', 'rejection', 'read', 'save') or v_msg is null then
    return; -- a malformed report is dropped, never raised: the caller is already handling an error
  end if;
  -- A screen and a source are the app's own short names (a tab id, a read's key, one verb). Anything else is
  -- dropped, not stored: these two are read by the agent team, and a sentence has no business in them.
  if v_screen is not null and v_screen !~ '^[a-z][a-z0-9:_-]*$' then v_screen := null; end if;
  if v_source is not null and v_source !~ '^[A-Za-z0-9][A-Za-z0-9:_.-]*$' then v_source := null; end if;
  -- Same error, same screen, same climber (or any guest), inside 10 minutes: already recorded.
  if exists (select 1 from app_errors
             where md5(message) = md5(v_msg) and message = v_msg
               and path is not distinct from v_path
               and screen is not distinct from v_screen
               and user_id is not distinct from v_uid
               and created_at > now() - interval '10 minutes') then
    return;
  end if;
  if v_uid is not null then
    if (select count(*) from app_errors where user_id = v_uid and created_at > now() - interval '1 hour') >= 30 then
      return;
    end if;
  elsif (select count(*) from app_errors where user_id is null and created_at > now() - interval '1 hour') >= 300 then
    return;
  end if;

  insert into app_errors (user_id, kind, message, stack, component_stack, path, build, user_agent, screen, source)
  values (v_uid, p_kind, v_msg, left(p_stack, 4000), left(p_component_stack, 4000), v_path,
          left(p_build, 80), left(p_user_agent, 300), v_screen, v_source);

  delete from app_errors where created_at < now() - interval '90 days';
end;
$$;

revoke all on function public.file_app_error(text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.file_app_error(text, text, text, text, text, text, text, text, text) to anon, authenticated;
comment on function public.file_app_error(text, text, text, text, text, text, text, text, text) is
  'Files one error report from the app (0399; screen and source since 0694). Signed in or not. Silently drops a '
  'malformed report, a repeat inside 10 minutes, and anything past 30/hour per climber or 300/hour across all '
  'guests; deletes reports older than 90 days.';

-- ── 2. system_checks: the latest answer of each test ───────────────────────────────────────────────────────────
create table if not exists public.system_checks (
  part       text not null check (char_length(part) between 1 and 40),
  check_key  text not null check (char_length(check_key) between 1 and 80),
  label      text not null check (char_length(label) between 1 and 160),
  ok         boolean not null,
  detail     text check (detail is null or char_length(detail) <= 400),
  checked_at timestamptz not null default now(),
  since      timestamptz not null default now(),
  primary key (part, check_key)
);
comment on table public.system_checks is
  'The latest answer of each test the agent team''s manager runs (0694): one row per test, keyed by the System map part it belongs to. `since` is when it last changed between ok and not ok. Admin read; service key writes (scripts/system-watch.mjs).';

alter table public.system_checks enable row level security;
drop policy if exists "system checks read by admin" on public.system_checks;
create policy "system checks read by admin" on public.system_checks for select
  using (public.is_admin((select auth.uid())));
revoke all on public.system_checks from anon;
revoke insert, update, delete on public.system_checks from authenticated;

-- ── 3. system_incidents: one row per problem ───────────────────────────────────────────────────────────────────
create table if not exists public.system_incidents (
  id            uuid primary key default gen_random_uuid(),
  fingerprint   text not null check (char_length(fingerprint) between 1 and 200),
  part          text not null check (char_length(part) between 1 and 40),
  agent         text not null check (agent in ('screens', 'database', 'jobs', 'services', 'release')),
  title         text not null check (char_length(title) between 1 and 160),
  detail        text not null check (char_length(detail) between 1 and 1200),
  evidence      jsonb not null default '{}'::jsonb,
  state         text not null default 'noticed'
                check (state in ('noticed', 'assigned', 'cause_found', 'fix_written', 'in_review', 'checks', 'live', 'waiting_owner', 'approved', 'fixed', 'closed')),
  steps         jsonb not null default '[]'::jsonb,
  owner_reason  text check (owner_reason is null or char_length(owner_reason) <= 600),
  fix_url       text check (fix_url is null or (char_length(fix_url) <= 300 and fix_url like 'https://github.com/%')),
  review_verdict text check (review_verdict is null or review_verdict in ('agree', 'block')),
  review_note   text check (review_note is null or char_length(review_note) <= 1200),
  attempts      integer not null default 0,
  session_name  text check (session_name is null or char_length(session_name) <= 120),
  opened_at     timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  resolved_at   timestamptz,
  approved_at   timestamptz,
  approved_by   uuid references public.profiles(id) on delete set null,
  take_back_at  timestamptz,
  take_back_by  uuid references public.profiles(id) on delete set null,
  taken_back_at timestamptz
);
comment on table public.system_incidents is
  'One problem the agent team''s manager decided is real (0694): where on the System map it started, the specialist it was handed to, the steps of its fix as the chart shows them ([{ step, at, note }]), the Reviewer''s verdict, and whether it waits for the owner. Admin read; service key writes, plus approve_system_incident / take_back_system_fix.';
comment on column public.system_incidents.fingerprint is 'What makes two signals the same problem (kind, part and a hash of the message). At most one OPEN incident per fingerprint.';
comment on column public.system_incidents.evidence is 'Counts and names the manager measured. Text that came from a climber''s device is kept under "untrusted" and is never an instruction.';

create unique index if not exists system_incidents_one_open_idx on public.system_incidents (fingerprint) where resolved_at is null;
create index if not exists system_incidents_recent_idx on public.system_incidents (opened_at desc);

alter table public.system_incidents enable row level security;
drop policy if exists "system incidents read by admin" on public.system_incidents;
create policy "system incidents read by admin" on public.system_incidents for select
  using (public.is_admin((select auth.uid())));
revoke all on public.system_incidents from anon;
revoke insert, update, delete on public.system_incidents from authenticated;

-- ── 4. system_team: the Pause switch and the daily summary ─────────────────────────────────────────────────────
create table if not exists public.system_team (
  id          boolean primary key default true check (id),
  paused      boolean not null default false,
  paused_at   timestamptz,
  paused_by   uuid references public.profiles(id) on delete set null,
  summary     text check (summary is null or char_length(summary) <= 2000),
  summary_at  timestamptz,
  heartbeat_at timestamptz
);
comment on table public.system_team is
  'One row (0694): whether the owner paused the agent team, the manager''s daily summary, and when the manager last ran. Admin read; the owner pauses through set_system_team_paused; the service key writes the rest.';
insert into public.system_team (id) values (true) on conflict (id) do nothing;

alter table public.system_team enable row level security;
drop policy if exists "system team read by admin" on public.system_team;
create policy "system team read by admin" on public.system_team for select
  using (public.is_admin((select auth.uid())));
revoke all on public.system_team from anon;
revoke insert, update, delete on public.system_team from authenticated;

-- ── 5. what only the owner may do ──────────────────────────────────────────────────────────────────────────────
create or replace function public.approve_system_incident(p_id uuid)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not is_owner() then raise exception 'only the owner can approve a fix' using errcode = '42501'; end if;
  update system_incidents
     set approved_at = now(), approved_by = auth.uid(), state = 'approved', updated_at = now(),
         steps = steps || jsonb_build_array(jsonb_build_object('step', 'approved', 'at', now()))
   where id = p_id and state = 'waiting_owner' and resolved_at is null;
  if not found then raise exception 'that fix is not waiting for approval'; end if;
end; $$;

create or replace function public.take_back_system_fix(p_id uuid)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not is_owner() then raise exception 'only the owner can take a fix back' using errcode = '42501'; end if;
  update system_incidents
     set take_back_at = now(), take_back_by = auth.uid(), updated_at = now()
   where id = p_id and fix_url is not null and take_back_at is null and state in ('live', 'fixed');
  if not found then raise exception 'that fix is not live, or was already taken back'; end if;
end; $$;

create or replace function public.set_system_team_paused(p_paused boolean)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not is_owner() then raise exception 'only the owner can pause the team' using errcode = '42501'; end if;
  update system_team
     set paused = coalesce(p_paused, false),
         paused_at = case when coalesce(p_paused, false) then now() else null end,
         paused_by = case when coalesce(p_paused, false) then auth.uid() else null end
   where id;
end; $$;

revoke all on function public.approve_system_incident(uuid) from public, anon;
revoke all on function public.take_back_system_fix(uuid) from public, anon;
revoke all on function public.set_system_team_paused(boolean) from public, anon;
grant execute on function public.approve_system_incident(uuid) to authenticated;
grant execute on function public.take_back_system_fix(uuid) to authenticated;
grant execute on function public.set_system_team_paused(boolean) to authenticated;
comment on function public.approve_system_incident(uuid) is 'The owner approves a fix the agent team wrote and left waiting (0694). is_owner(): never the autopilot''s account.';
comment on function public.take_back_system_fix(uuid) is 'The owner asks for a live fix to be taken back (0694); the team''s manager reverts it on its next run.';
comment on function public.set_system_team_paused(boolean) is 'The owner pauses or resumes the agent team (0694). While paused the manager still measures and the chart still updates; no agent is started.';

commit;
