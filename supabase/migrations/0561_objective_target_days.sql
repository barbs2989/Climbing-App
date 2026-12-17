-- 0561: an objective's TARGET DAY is stored on the account (owner, 2026-12-02, Calendar redesign).
--
-- Logbook › My Objectives lets a climber set a Target day per saved climb. It lived only in
-- IndexedDB (lib/offline.js saveObjDates), so a day set on the phone never reached the website, and
-- clearing site data lost them all. The Calendar now lists target days and marks them on its month
-- grid, so the two devices would disagree about what the climber has planned.
--
-- Its OWN table, not a column on `objectives`: that table is PUBLIC read (0031, it backs
-- "N climbers want this"), and a target day says when somebody plans to be away from home. This
-- table is readable and writable by its owner alone, like conversation_state (0422).
--
-- The composite foreign key to objectives means removing a climb from My Objectives removes its
-- day with it, and a day can never be set on a climb that is not an objective.

begin;

create table if not exists public.objective_target_days (
  user_id    uuid not null default auth.uid(),
  route_id   text not null,
  target_day date not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, route_id),
  foreign key (user_id, route_id) references public.objectives(user_id, route_id) on delete cascade
);

alter table public.objective_target_days enable row level security;

drop policy if exists "own target days read" on public.objective_target_days;
create policy "own target days read" on public.objective_target_days for select using (auth.uid() = user_id);
drop policy if exists "own target days insert" on public.objective_target_days;
create policy "own target days insert" on public.objective_target_days for insert with check (auth.uid() = user_id);
drop policy if exists "own target days update" on public.objective_target_days;
create policy "own target days update" on public.objective_target_days for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own target days delete" on public.objective_target_days;
create policy "own target days delete" on public.objective_target_days for delete using (auth.uid() = user_id);

revoke all on public.objective_target_days from anon;
grant select, insert, update, delete on public.objective_target_days to authenticated;

commit;
