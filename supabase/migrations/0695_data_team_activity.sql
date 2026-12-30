-- 0695: data_team_activity — what the data team did, for the Review desk's Data team section (review.html#datateam).
--
-- Owner decision 2026-12-26: a team of agents researches and fills route and area data and re-checks what is
-- live (docs/codebase/data-team.md), and "I would like you to add a dashboard of activities on the review desk".
-- Each step a batch finishes writes one row here: which batch, which step, where, how it went, and COUNTS. After
-- each batch one 'scoreboard' row carries the team's running totals: which publishers its facts rest on, what the
-- research log holds, and the newest lessons.
--
--   * A LOG, NOT A QUEUE. Nothing reads this table to act. What the team writes to a page goes through
--     enrich:apply and runDataJob with their own checks; a row here only says that it happened.
--   * No page text and no source URLs: counts, a short note, and for a publish step the items left for the owner
--     (the climb's name, the field, the reason).
--   * Read: admins only. No insert/update/delete policy: only the service key writes
--     (scripts/data-team/activity.mjs), so a client cannot plant a row.

begin;

create table if not exists public.data_team_activity (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  kind       text not null default 'stage' check (kind in ('stage', 'scoreboard', 'lesson')),
  batch      text check (batch is null or char_length(batch) <= 80),
  line       text check (line is null or line in ('fill', 'verify', 'audit', 'proofread')),
  stage      text check (stage is null or char_length(stage) <= 80),
  status     text not null default 'ok' check (status in ('ok', 'preview', 'parked', 'failed')),
  state      text check (state is null or char_length(state) <= 40),
  discipline text check (discipline is null or char_length(discipline) <= 40),
  counts     jsonb not null default '{}'::jsonb check (jsonb_typeof(counts) = 'object'),
  detail     jsonb check (detail is null or jsonb_typeof(detail) = 'object'),
  note       text check (note is null or char_length(note) <= 600)
);

comment on table public.data_team_activity is
  'What the data team did (0695): one row per finished step of a batch, plus a running scoreboard. A log for review.html#datateam; nothing acts on it. Admin read; service key writes.';

create index if not exists data_team_activity_at_idx on public.data_team_activity (at desc);

alter table public.data_team_activity enable row level security;
drop policy if exists "data team activity read by admin" on public.data_team_activity;
create policy "data team activity read by admin" on public.data_team_activity for select
  using (public.is_admin((select auth.uid())));

revoke all on public.data_team_activity from anon;
revoke insert, update, delete on public.data_team_activity from authenticated;

commit;

-- VERIFY:
--   select count(*) from public.data_team_activity;                                    -- 0 until the first batch
--   select policyname, cmd from pg_policies where tablename = 'data_team_activity';    -- one select policy
