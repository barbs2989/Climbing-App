-- 0640: a vouch rests on a climb the two climbers did together (owner, 2026-12-09).
--
-- WHY: since the trust score was removed (0335), the vouches a climber received are one of the two
-- things a stranger judges them by, and Help calls them "Endorsements from climbers you have roped
-- up with". Nothing enforced that. `vouches` let any signed-in climber vouch for any other (0038:
-- the insert policy checks only who is writing; 0169 added "not yourself"), the receiver could do
-- nothing about a vouch, a block or a ban left a vouch standing, and the table was readable by
-- anyone holding the public key, signed in or not.
--
-- WHAT CHANGES
--   1. A vouch REFERENCES the climb it rests on: a climb log of the voucher's that names the
--      receiver as a partner (log_id), unless the receiver answered that they were not on it
--      (the log form already refused that vouch), or a crew trip both were on whose day has
--      passed (trip_crew + trip_date). A trip the crew called off, or that a crewmate reported one
--      of the two missing from, backs nothing. A trigger checks it on every write by the voucher.
--   2. A vouch whose log is deleted, edited to drop the partner, denied by the partner, or taken down stops counting and
--      showing until its voucher points it at another shared climb. Nothing is destroyed: the
--      voucher still reads it (vouches_given().needs_climb). A crew trip's roster is fixed once its
--      day comes (0525); what crewmates then report about it is read the same way, live.
--   3. Still one vouch per pair; the voucher may now also change which climb it rests on.
--   4. A new or reworded vouch says at least one thing: would climb again, a star, a skill or words.
--   5. The RECEIVER can hide a vouch (set_vouch_hidden) and report one (kind 'vouch').
--   6. A block either way, a banned voucher or a suspended voucher silences a vouch for as long as
--      that lasts. Computed on read, so lifting the block or the suspension brings it back.
--   7. Vouches are readable by signed-in climbers only, through vouches_about(). The table itself is
--      readable by a vouch's own voucher and the team, so a hidden, blocked or unbacked vouch cannot
--      be fetched by asking it directly; and the voucher cannot select the columns that say their
--      vouch was hidden. Withdrawing a vouch and vouching again does not undo a hide or a take-down
--      (vouch_marks). A held or removed vouch can be appealed by its voucher.
--   8. partner_counts() counts only vouches that show. reliability_of_users() no longer returns
--      vouch stars: a receiver can now hide a vouch, and the Reliability record is the one figure
--      on a profile its owner cannot shape.
--   9. Existing vouches: each is attached to a shared climb where one exists (the newest, or the
--      one on the route the vouch already names); the rest need a climb.
--
-- NOT HERE, ON PURPOSE: leaderboard() still computes a `vouches` figure and a 'vouched' board. The
-- app stops drawing that board in the same PR; the function is being rewritten by the Ranks
-- redesign, and restating it here from main's body would undo that work in whichever order the two
-- merge. The board's SQL goes when that lands.

begin;

-- 1. what a vouch rests on, and what can silence it ------------------------------------------------
alter table public.vouches
  add column if not exists log_id        uuid references public.climb_logs(id) on delete set null,
  add column if not exists trip_crew     uuid,
  add column if not exists trip_date     date,
  add column if not exists trip_route_id text,
  add column if not exists trip_area_id  text,
  add column if not exists hidden_at     timestamptz,
  add column if not exists updated_at    timestamptz,
  add column if not exists moderation    text not null default 'visible';

alter table public.vouches drop constraint if exists vouches_moderation_chk;
alter table public.vouches add  constraint vouches_moderation_chk check (moderation in ('visible', 'held', 'removed'));
alter table public.vouches drop constraint if exists vouches_one_climb;
alter table public.vouches add  constraint vouches_one_climb check (log_id is null or trip_crew is null);
alter table public.vouches drop constraint if exists vouches_trip_shape;
alter table public.vouches add  constraint vouches_trip_shape check ((trip_crew is null) = (trip_date is null));
create index if not exists vouches_log_id_idx on public.vouches(log_id) where log_id is not null;

comment on column public.vouches.log_id is 'The voucher''s climb log this vouch rests on; it must name the receiver as a partner (0640). Null once that log is deleted.';
comment on column public.vouches.trip_crew is 'With trip_date: the crew trip this vouch rests on. Not a foreign key: a trip outlives its crew, as crew_trip_reports.trip_crew does (0522).';
comment on column public.vouches.trip_route_id is 'The trip''s climb, copied when the vouch was pointed at the trip, so the card can still name it after the crew is gone.';
comment on column public.vouches.hidden_at is 'Set by the RECEIVER (set_vouch_hidden): the vouch leaves their profile and every count. The voucher is not told.';

-- Can this log back a vouch from its author for this partner? The author's own log, still up, naming the
-- partner, and the partner has not answered "I wasn't on this climb" (climb_log_confirmations, 'denied').
create or replace function private.vouch_log_ok(p_log uuid, p_from uuid, p_to uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.climb_logs l
     where l.id = p_log and l.user_id = p_from and p_to = any(l.partners) and l.moderation = 'visible'
       and not exists (select 1 from public.climb_log_confirmations k
                        where k.log_id = l.id and k.partner_id = p_to and k.verdict = 'denied'));
$$;
revoke all on function private.vouch_log_ok(uuid, uuid, uuid) from public, anon, authenticated;

-- Can this crew trip back a vouch between these two? Being on the roster (crew_trip_was_on) is not having climbed:
-- the trip backs nothing when a crewmate's report says one of the two did not come (no-show, or cancelled; revealed
-- and not answered "I was there", the rule reliability_of_users counts by), or when it was called off and no report
-- puts either of them on it. CALLED OFF needs one of the two themselves to say so, or two crewmates: reports are
-- optional, so a third member who bailed and filed "called off" alone must not silence the two who went and filed
-- nothing. Reports outlive the crew (0522), so this reads the same after a disband.
create or replace function private.vouch_trip_ok(p_crew uuid, p_day date, p_from uuid, p_to uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select not exists (
           select 1 from public.crew_trip_reports r
            where r.trip_crew = p_crew and r.trip_date = p_day and r.about_id in (p_from, p_to)
              and r.outcome in ('no_show', 'cancelled_early', 'cancelled_late')
              and public.crew_trip_report_revealed(r)
              and not exists (select 1 from public.crew_trip_replies y
                               where y.trip_crew = r.trip_crew and y.trip_date = r.trip_date and y.reporter_id = r.reporter_id
                                 and y.about_id = r.about_id and y.outcome = r.outcome and y.reply = 'was_there'))
     and not ((exists (select 1 from public.crew_trip_reports r
                        where r.trip_crew = p_crew and r.trip_date = p_day and r.about_id is null and r.reporter_id in (p_from, p_to))
               or (select count(distinct r.reporter_id) from public.crew_trip_reports r
                    where r.trip_crew = p_crew and r.trip_date = p_day and r.about_id is null) >= 2)
              and not exists (select 1 from public.crew_trip_reports r
                               where r.trip_crew = p_crew and r.trip_date = p_day and r.about_id in (p_from, p_to)
                                 and r.outcome in ('on_time', 'late')));
$$;
revoke all on function private.vouch_trip_ok(uuid, date, uuid, uuid) from public, anon, authenticated;

-- Does the vouch still rest on a climb? Both kinds are read as they are NOW.
create or replace function private.vouch_backed(v public.vouches)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select (v.trip_crew is not null and private.vouch_trip_ok(v.trip_crew, v.trip_date, v.from_id, v.to_id))
      or (v.log_id is not null and private.vouch_log_ok(v.log_id, v.from_id, v.to_id));
$$;

-- Backed, not taken down, no block either way, and its voucher's account in good standing.
create or replace function private.vouch_live(v public.vouches)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select private.vouch_backed(v)
     and v.moderation = 'visible'
     and private.is_active_user(v.from_id)
     and not exists (select 1 from public.blocked_users b
                      where (b.blocker = v.from_id and b.blocked = v.to_id) or (b.blocker = v.to_id and b.blocked = v.from_id));
$$;

-- What a third party reads and every count counts.
create or replace function private.vouch_shown(v public.vouches)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select v.hidden_at is null and private.vouch_live(v);
$$;

revoke all on function private.vouch_backed(public.vouches) from public, anon, authenticated;
revoke all on function private.vouch_shown(public.vouches)  from public, anon, authenticated;
revoke all on function private.vouch_live(public.vouches)   from public, anon, authenticated;

-- How many climbers' vouches SHOW on this climber's profile, for the caller. partner_counts() runs as the caller (its
-- climb count is whatever RLS lets that caller read) and cannot read the vouches of other pairs, so it asks here.
-- Nothing for a signed-out caller, or for one the climber has blocked (who cannot read the profile either).
create or replace function private.vouch_count(p_user uuid)
returns integer
language sql stable security definer
set search_path = public, pg_temp
as $$
  select case when auth.uid() is null or profile_owner_blocked_me(p_user) then 0
              else (select count(distinct v.from_id)::integer from public.vouches v
                     where v.to_id = p_user and v.from_id <> p_user
                       -- ...and the caller's own vouch counts for THEM while it is hidden, as vouches_about lists it.
                       and (private.vouch_shown(v) or (v.from_id = auth.uid() and private.vouch_live(v)))) end;
$$;
revoke all on function private.vouch_count(uuid) from public, anon;
grant execute on function private.vouch_count(uuid) to authenticated;

-- A WITHDRAWN VOUCH THAT IS POSTED AGAIN IS THE SAME VOUCH. The voucher may withdraw a vouch (0038's delete policy) and
-- vouch again; a fresh row would arrive un-hidden and un-moderated and under a NEW ID, so withdrawing and re-posting
-- would undo the receiver's hide and the team's take-down, and leave every report filed against the old id pointing
-- at nothing while the same words stood under the new one. So what the withdrawn row was is kept here per pair (its
-- id, and whether it was hidden, held or removed) and the next vouch between the same two takes it back. No client
-- role reads or writes it. A mark goes with either account (the cascades below), and none is written while an
-- account is being deleted.
create table if not exists public.vouch_marks (
  from_id    uuid not null references public.profiles(id) on delete cascade,
  to_id      uuid not null references public.profiles(id) on delete cascade,
  vouch_id   uuid not null,
  hidden_at  timestamptz,
  moderation text not null default 'visible',
  primary key (from_id, to_id)
);
alter table public.vouch_marks enable row level security;
revoke all on public.vouch_marks from public, anon, authenticated;
comment on table public.vouch_marks is 'What a withdrawn vouch was (its id; hidden by its receiver, held or removed by the team), taken back by the next vouch between the same two climbers (0640). RLS with no policy: definer functions only.';

create or replace function public.vouch_keep_marks()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  -- Not while either account is being deleted: the vouch is going because they are.
  if exists (select 1 from public.profiles p where p.id = old.from_id)
     and exists (select 1 from public.profiles p where p.id = old.to_id) then
    insert into public.vouch_marks (from_id, to_id, vouch_id, hidden_at, moderation)
    values (old.from_id, old.to_id, old.id, old.hidden_at, old.moderation)
    on conflict (from_id, to_id) do update set vouch_id = excluded.vouch_id, hidden_at = excluded.hidden_at, moderation = excluded.moderation;
  end if;
  return old;
end $$;
revoke all on function public.vouch_keep_marks() from public, anon, authenticated;
drop trigger if exists vouches_keep_marks on public.vouches;
create trigger vouches_keep_marks after delete on public.vouches for each row execute function public.vouch_keep_marks();

-- 2. the write rules ------------------------------------------------------------------------------
create or replace function public.vouch_rules()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare me uuid := auth.uid(); j jsonb; d date; climb_changed boolean; words_changed boolean; mark record;
begin
  -- Migrations and service-key maintenance carry no caller; the rules bind climbers.
  if me is null then return new; end if;

  if tg_op = 'INSERT' then
    new.created_at := now(); new.updated_at := null; new.hidden_at := null; new.moderation := 'visible';
    new.trip_route_id := null; new.trip_area_id := null;
    -- The id is the database's to give, never the client's: reports and appeals point at a vouch by its id, and a
    -- voucher who could choose one could post under the id of a withdrawn vouch of another pair.
    new.id := gen_random_uuid();
    -- ...except what the last vouch between these two carried when it was withdrawn (vouch_marks).

    select m.vouch_id, m.hidden_at, m.moderation into mark from public.vouch_marks m where m.from_id = new.from_id and m.to_id = new.to_id;
    if found then
      new.id := mark.vouch_id; new.hidden_at := mark.hidden_at; new.moderation := mark.moderation;
      delete from public.vouch_marks m where m.from_id = new.from_id and m.to_id = new.to_id;
    end if;
    climb_changed := true; words_changed := true;
  else
    if new.from_id is distinct from old.from_id or new.to_id is distinct from old.to_id or new.created_at is distinct from old.created_at then
      raise exception 'a vouch cannot be moved to another climber' using errcode = '42501';
    end if;
    climb_changed := new.log_id is distinct from old.log_id or new.trip_crew is distinct from old.trip_crew or new.trip_date is distinct from old.trip_date;
    words_changed := new.reason is distinct from old.reason;
    -- Hiding, un-hiding and a team take-down change neither; they arrive through definer functions.
    if not climb_changed and not words_changed then return new; end if;
    -- A climb that goes away (the log's ON DELETE SET NULL lands here, as whoever deleted the log) leaves the vouch
    -- needing a climb. That is always allowed, or a vouch would stop its own log being deleted.
    if climb_changed and not words_changed and new.log_id is null and new.trip_crew is null then
      new.trip_route_id := null; new.trip_area_id := null;
      return new;
    end if;
    if me <> new.from_id then raise exception 'only its voucher can change a vouch' using errcode = '42501'; end if;
    new.updated_at := now();
  end if;

  if not private.is_active_user(new.from_id) then
    raise exception 'your account cannot post right now' using errcode = '42501';
  end if;
  -- One message for a block in either direction: nothing tells a blocked climber that they are.
  if exists (select 1 from public.blocked_users b
              where (b.blocker = new.from_id and b.blocked = new.to_id) or (b.blocker = new.to_id and b.blocked = new.from_id)) then
    raise exception 'you cannot vouch for this climber' using errcode = '42501';
  end if;

  if climb_changed and (tg_op = 'INSERT' or new.log_id is not null or new.trip_crew is not null) then
    if new.log_id is not null then
      if not private.vouch_log_ok(new.log_id, new.from_id, new.to_id) then
        raise exception 'a vouch rests on a climb you logged with them' using errcode = '22023';
      end if;
      new.trip_route_id := null; new.trip_area_id := null;
    elsif new.trip_crew is not null then
      d := public.crew_trip_day(new.trip_crew);
      if d is null or new.trip_date is distinct from d
         or now() < public.crew_trip_start(new.trip_crew, d + 1)
         or not public.crew_trip_was_on(new.trip_crew, new.from_id, d)
         or not public.crew_trip_was_on(new.trip_crew, new.to_id, d)
         or not private.vouch_trip_ok(new.trip_crew, d, new.from_id, new.to_id) then
        raise exception 'a vouch rests on a crew trip you were both on, once its day has passed' using errcode = '22023';
      end if;
      select c.route_id, c.area_id into new.trip_route_id, new.trip_area_id from public.crews c where c.id = new.trip_crew;
    else
      raise exception 'a vouch needs a climb you did together' using errcode = '22023';
    end if;
  end if;

  if words_changed then
    j := public.try_jsonb(new.reason);
    -- Every term is coalesced: a key the vouch does not carry compares as NULL, and `not (false or NULL)` is NULL,
    -- which an IF reads as "do not raise". check:vouch-rules caught an empty vouch getting through that way.
    if not (
         (j is null and btrim(coalesce(new.reason, '')) <> '')                    -- plain words, the oldest shape
      or coalesce(j ->> 'wouldClimbAgain', '') = 'true'
      or btrim(coalesce(j ->> 'text', '')) <> ''
      or coalesce(jsonb_typeof(j -> 'skills') = 'array' and jsonb_array_length(j -> 'skills') > 0, false)
      or exists (select 1 from jsonb_each_text(case when jsonb_typeof(j -> 'ratings') = 'object' then j -> 'ratings' else '{}'::jsonb end) e
                  where e.value ~ '^[1-5](\.\d+)?$')
    ) then
      raise exception 'a vouch says at least one thing' using errcode = '22023';
    end if;
    if char_length(new.reason) > 8000 then raise exception 'that vouch is too long' using errcode = '22023'; end if;
  end if;
  return new;
end $$;
revoke all on function public.vouch_rules() from public, anon, authenticated;

drop trigger if exists vouches_rules on public.vouches;
create trigger vouches_rules before insert or update on public.vouches for each row execute function public.vouch_rules();

-- The voucher may reword a vouch (0238) and now also point it at another shared climb. Nothing else.
revoke update on public.vouches from anon, authenticated;
grant update (reason, log_id, trip_crew, trip_date) on public.vouches to authenticated;

-- 3. who can read a vouch ---------------------------------------------------------------------------
-- THE TABLE is read by a vouch's own voucher (their writes return the row) and by the team, and by nobody else:
-- every other reader goes through vouches_about(), which applies the rules above, refuses a viewer the climber has
-- blocked, and gives a climb's month rather than its day. And the voucher's own read leaves out the columns that would
-- tell them what they are not told: whether their vouch was hidden, held or removed (vouches_given() says the last two).
drop policy if exists "view vouches" on public.vouches;
drop policy if exists "read vouches signed in" on public.vouches;
drop policy if exists "read own vouches" on public.vouches;
create policy "read own vouches" on public.vouches for select to authenticated using (
  from_id = (select auth.uid()) or is_admin((select auth.uid()))
);
revoke select on public.vouches from anon, authenticated;
grant select (id, from_id, to_id, reason, created_at, updated_at, log_id, trip_crew, trip_date) on public.vouches to authenticated;

-- 4. what the screens call ----------------------------------------------------------------------------
-- The climbs the caller shares with one climber, newest first: what the vouch sheet lists, and an empty
-- answer is "you cannot vouch for them yet".
create or replace function public.vouch_climbs_with(p_user uuid)
returns table(kind text, log_id uuid, crew_id uuid, climbed_on date, route_id text, area_id text, place text)
language sql stable security definer
set search_path = public, pg_temp
as $$
  with me as (select auth.uid() as u),
  ok as (
    select me.u from me
     where me.u is not null and p_user is not null and p_user <> me.u
       and not exists (select 1 from public.blocked_users b
                        where (b.blocker = me.u and b.blocked = p_user) or (b.blocker = p_user and b.blocked = me.u))
  ),
  mine as (
    select m.crew_id from public.crew_members m, ok where m.user_id = ok.u
    union
    select x.crew_id from public.crew_departures x, ok where x.user_id = ok.u
  )
  select * from (
    select 'log'::text, l.id, null::uuid, l.date_climbed, l.route_id, null::text, r.name
      from ok
      join public.climb_logs l on l.user_id = ok.u and private.vouch_log_ok(l.id, ok.u, p_user)
      left join public.routes r on r.id = l.route_id
    union all
    select 'trip'::text, null::uuid, c.id, t.d, c.route_id, c.area_id, coalesce(r.name, a.name)
      from ok
      join public.crews c on c.id in (select crew_id from mine)
      cross join lateral (select public.crew_trip_day(c.id) as d) t
      left join public.routes r on r.id = c.route_id
      left join public.areas a on a.id = c.area_id
     where t.d is not null
       and now() >= public.crew_trip_start(c.id, t.d + 1)
       and public.crew_trip_was_on(c.id, ok.u, t.d)
       and public.crew_trip_was_on(c.id, p_user, t.d)
       and private.vouch_trip_ok(c.id, t.d, ok.u, p_user)
  ) s(kind, log_id, crew_id, climbed_on, route_id, area_id, place)
  order by climbed_on desc
  limit 50;
$$;
comment on function public.vouch_climbs_with(uuid) is
  'The climbs the caller shares with one climber: their own logs naming that climber as a partner, and crew trips both were on whose day has passed. A vouch must rest on one (0640). Empty when either blocked the other.';
revoke all on function public.vouch_climbs_with(uuid) from public, anon;
grant execute on function public.vouch_climbs_with(uuid) to authenticated;

-- Which of these climbers the caller shares a climb with: one read for a list of Vouch buttons.
create or replace function public.vouchable_among(p_ids uuid[])
returns setof uuid
language sql stable security definer
set search_path = public, pg_temp
as $$
  select u.id
    from (select distinct x as id from unnest(p_ids[1:200]) x) u
   where auth.uid() is not null and u.id <> auth.uid()
     and exists (select 1 from public.vouch_climbs_with(u.id));
$$;
comment on function public.vouchable_among(uuid[]) is 'Of these climbers, the ones the caller shares a climb with and so can vouch for (0640). 200 ids at most.';
revoke all on function public.vouchable_among(uuid[]) from public, anon;
grant execute on function public.vouchable_among(uuid[]) to authenticated;

-- The vouches ABOUT one climber, as the caller may read them. The climb's day is given as its month: a
-- vouch can rest on a log its reader cannot open.
create or replace function public.vouches_about(p_user uuid)
returns table(id uuid, from_id uuid, to_id uuid, reason text, created_at timestamptz, updated_at timestamptz,
              hidden boolean, climb_route_id text, climb_area_id text, climb_name text, climb_month date)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select v.id, v.from_id, v.to_id, v.reason, v.created_at, v.updated_at, v.hidden_at is not null and p_user = auth.uid(),
         coalesce(l.route_id, v.trip_route_id), v.trip_area_id, coalesce(r.name, a.name),
         date_trunc('month', coalesce(l.date_climbed, v.trip_date))::date
    from public.vouches v
    left join public.climb_logs l on l.id = v.log_id
    left join public.routes r on r.id = coalesce(l.route_id, v.trip_route_id)
    left join public.areas a on a.id = v.trip_area_id
   where auth.uid() is not null and v.to_id = p_user
     and private.vouch_live(v)
     -- A hidden vouch is still handed to the climber it is about (marked hidden) and to its own VOUCHER (not marked):
     -- "the voucher is not told" has to hold on the receiver's profile too, where a vouch of theirs gone missing, with
     -- their own list saying nothing is wrong, could only mean it was hidden.
     and (v.hidden_at is null or p_user = auth.uid() or v.from_id = auth.uid())
     and not profile_owner_blocked_me(p_user)
   order by v.created_at desc
   limit 500;
$$;
comment on function public.vouches_about(uuid) is
  'The vouches a climber received that rest on a climb and are not silenced by a block, a ban or a take-down (0640). One they hid is returned to them marked hidden, and to its own voucher unmarked, and to nobody else. Signed-in only.';
revoke all on function public.vouches_about(uuid) from public, anon;
grant execute on function public.vouches_about(uuid) to authenticated;

-- The vouches the caller GAVE. needs_climb is the only state a voucher is told: not that a vouch was hidden, nor a block.
create or replace function public.vouches_given()
returns table(id uuid, to_id uuid, reason text, created_at timestamptz, updated_at timestamptz, needs_climb boolean, removed boolean, held boolean,
              log_id uuid, trip_crew uuid, trip_date date, climb_route_id text, climb_area_id text, climb_name text, climb_on date)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select v.id, v.to_id, v.reason, v.created_at, v.updated_at, not private.vouch_backed(v), v.moderation = 'removed', v.moderation = 'held',
         case when private.vouch_backed(v) then v.log_id end, v.trip_crew, v.trip_date,
         case when private.vouch_backed(v) then coalesce(l.route_id, v.trip_route_id) end, v.trip_area_id,
         case when private.vouch_backed(v) then coalesce(r.name, a.name) end,
         case when private.vouch_backed(v) then coalesce(l.date_climbed, v.trip_date) end
    from public.vouches v
    left join public.climb_logs l on l.id = v.log_id and l.user_id = v.from_id
    left join public.routes r on r.id = coalesce(l.route_id, v.trip_route_id)
    left join public.areas a on a.id = v.trip_area_id
   where auth.uid() is not null and v.from_id = auth.uid()
   order by v.created_at desc
   limit 500;
$$;
comment on function public.vouches_given() is 'The caller''s own vouches, each with the climb it rests on, or needs_climb when that climb no longer counts; held and removed say what the team did. Never whether its receiver hid it (0640).';
revoke all on function public.vouches_given() from public, anon;
grant execute on function public.vouches_given() to authenticated;

-- The receiver hides or shows a vouch about them. True when a row was theirs to change.
create or replace function public.set_vouch_hidden(p_vouch uuid, p_hidden boolean)
returns boolean
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  update public.vouches
     set hidden_at = case when p_hidden then coalesce(hidden_at, now()) else null end
   where id = p_vouch and to_id = auth.uid();
  return found;
end $$;
comment on function public.set_vouch_hidden(uuid, boolean) is 'The receiver of a vouch hides it from their profile and every count, or shows it again (0640). The voucher is not told.';
revoke all on function public.set_vouch_hidden(uuid, boolean) from public, anon;
grant execute on function public.set_vouch_hidden(uuid, boolean) to authenticated;

-- 5. the counts ---------------------------------------------------------------------------------------
create or replace function public.partner_counts(p_ids uuid[])
returns table(id uuid, climbs integer, vouches integer)
language sql stable security invoker
set search_path = public, pg_temp
as $$
  select p.id,
         (select count(*)::integer from climb_logs l
           where l.user_id = p.id
             and l.stars is not null and l.tick_type is distinct from 'Conditions'),
         private.vouch_count(p.id)
    from public.profiles p
   where p.id = any(p_ids[1:200]);
$$;
comment on function public.partner_counts(uuid[]) is
  'Climbs the CALLER can read (RLS decides; not conditions-only reports) and distinct vouchers whose vouch SHOWS (rests on a climb, not hidden, not silenced: 0640), for each of these climbers (partner cards). Signed-in only (0460, 0463, 0468).';
revoke execute on function public.partner_counts(uuid[]) from public, anon;
grant execute on function public.partner_counts(uuid[]) to authenticated;

-- Reliability is what crewmates REPORTED, and nothing else: no vouch stars (the return type loses rel_n and rel_avg).
drop function if exists public.reliability_of_users(uuid[]);
create function public.reliability_of_users(p_ids uuid[])
returns table(id uuid, trips integer, on_time integer, late integer, cancelled_early integer, cancelled_late integer, no_show integer)
language sql stable security definer
set search_path = public, pg_temp
as $$
  with ids as (select distinct u from unnest(p_ids[1:200]) u),
  rep as (
    select r.about_id, r.trip_crew, r.trip_date, r.outcome,
           case r.outcome when 'on_time' then 5 when 'cancelled_early' then 4 when 'late' then 3 when 'cancelled_late' then 2 else 1 end as rank
      from public.crew_trip_reports r
     where r.about_id in (select u from ids)
       and public.crew_trip_report_revealed(r)
       and not exists (select 1 from public.crew_trip_replies y where y.trip_crew = r.trip_crew and y.trip_date = r.trip_date
                        and y.reporter_id = r.reporter_id and y.about_id = r.about_id and y.outcome = r.outcome and y.reply = 'was_there')
  ),
  -- For each subject's trip: of the OTHER crewmates who filed anything for it, how many said it was called off.
  filers as (
    select s.about_id, s.trip_crew, s.trip_date,
           count(distinct f.reporter_id) filter (where f.reporter_id <> s.about_id) as n_filers,
           count(distinct f.reporter_id) filter (where f.reporter_id <> s.about_id and f.about_id is null) as n_called_off
      from (select distinct about_id, trip_crew, trip_date from rep) s
      join public.crew_trip_reports f on f.trip_crew = s.trip_crew and f.trip_date = s.trip_date
     group by s.about_id, s.trip_crew, s.trip_date
  ),
  kept as (
    select rep.* from rep join filers fl using (about_id, trip_crew, trip_date)
     where not (fl.n_called_off >= 1 and fl.n_called_off * 2 >= fl.n_filers)
  ),
  trip as (select distinct on (about_id, trip_crew, trip_date) about_id, outcome from kept order by about_id, trip_crew, trip_date, rank desc)
  select ids.u,
         coalesce((select count(*) from trip t where t.about_id = ids.u), 0)::integer,
         coalesce((select count(*) from trip t where t.about_id = ids.u and t.outcome = 'on_time'), 0)::integer,
         coalesce((select count(*) from trip t where t.about_id = ids.u and t.outcome = 'late'), 0)::integer,
         coalesce((select count(*) from trip t where t.about_id = ids.u and t.outcome = 'cancelled_early'), 0)::integer,
         coalesce((select count(*) from trip t where t.about_id = ids.u and t.outcome = 'cancelled_late'), 0)::integer,
         coalesce((select count(*) from trip t where t.about_id = ids.u and t.outcome = 'no_show'), 0)::integer
    from ids
   where exists (select 1 from public.profiles p where p.id = ids.u);
$$;
comment on function public.reliability_of_users(uuid[]) is
  'Per climber: crew trips crewmates reported on (revealed, undisputed, one outcome per trip) and how many were on time / late / cancelled with notice / cancelled last minute / no-show. Counts only: no reporter is named, and no vouch stars since 0640. Signed-in only (0519).';
revoke all on function public.reliability_of_users(uuid[]) from public, anon;
grant execute on function public.reliability_of_users(uuid[]) to authenticated;

-- 6. a vouch can be reported, held and removed --------------------------------------------------------
alter table user_reports drop constraint if exists user_reports_target_kind_chk;
alter table user_reports add  constraint user_reports_target_kind_chk check (target_kind is null or target_kind in
  ('message','crew_message','group_post','group_event','comment','trip_report','group','topo','topo_line','list','profile','vouch'));

-- 0492's _set_content_moderation and 0539's report_content, restated with one branch added to each.
CREATE OR REPLACE FUNCTION public._set_content_moderation(p_kind text, p_id text, p_state text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_owner uuid;
begin
  perform set_config('app.moderation_bypass', 'on', true);
  if    p_kind = 'message'      then update messages       set moderation = p_state where id::text = p_id returning sender_id  into v_owner;
  elsif p_kind = 'crew_message' then update crews_messages set moderation = p_state where id::text = p_id returning user_id    into v_owner;
  elsif p_kind = 'group_post'   then update group_posts    set moderation = p_state where id::text = p_id returning author     into v_owner;
  elsif p_kind = 'group_event'  then update group_events   set moderation = p_state where id::text = p_id returning host       into v_owner;
  elsif p_kind = 'comment'      then update comments       set moderation = p_state where id::text = p_id returning user_id    into v_owner;
  elsif p_kind = 'trip_report'  then update climb_logs     set moderation = p_state where id::text = p_id returning user_id    into v_owner;
  elsif p_kind = 'group'        then update groups         set moderation = p_state where id::text = p_id returning created_by into v_owner;
  elsif p_kind = 'topo'         then update topos          set moderation = p_state where id::text = p_id returning created_by into v_owner;
  elsif p_kind = 'topo_line'    then update topo_lines     set moderation = p_state where id::text = p_id returning created_by into v_owner;
  elsif p_kind = 'list'         then update user_lists     set moderation = p_state where id::text = p_id returning user_id    into v_owner;
  elsif p_kind = 'vouch'        then update vouches        set moderation = p_state where id::text = p_id returning from_id    into v_owner;
  else raise exception 'content of kind % cannot be held or removed', p_kind;
  end if;
  perform set_config('app.moderation_bypass', '', true);
  return v_owner;
end;
$function$;

CREATE OR REPLACE FUNCTION public.report_content(p_kind text, p_id text, p_reason text, p_detail text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid        uuid := auth.uid();
  v_author   uuid;
  v_text     text;
  v_media    jsonb;
  v_name     text;
  v_id       uuid;
  v_reporters int;
  v_state    text;
begin
  if uid is null then
    raise exception 'sign in to report content' using errcode = '42501';
  end if;
  if p_reason is null or length(btrim(p_reason)) = 0 then
    raise exception 'choose a reason for the report';
  end if;
  if (select count(*) from user_reports where reporter = uid and created_at > now() - interval '1 day') >= 30 then
    raise exception 'you have filed a lot of reports today — try again tomorrow';
  end if;

  if p_kind = 'message' then
    select m.sender_id, m.body, case when coalesce(m.image_url, '') = '' and coalesce(m.video_path, '') = '' then null
                else (case when coalesce(m.image_url, '') = '' then '[]'::jsonb else jsonb_build_array(m.image_url) end)
                  || (case when coalesce(m.video_path, '') = '' then '[]'::jsonb else jsonb_build_array('chat-videos/' || m.video_path) end) end
      into v_author, v_text, v_media
      from messages m
     where m.id::text = p_id and (m.sender_id = uid or m.recipient_id = uid);
  elsif p_kind = 'crew_message' then
    select cm.user_id, cm.body, case when coalesce(cm.image_url, '') = '' and coalesce(cm.video_path, '') = '' then null
                else (case when coalesce(cm.image_url, '') = '' then '[]'::jsonb else jsonb_build_array(cm.image_url) end)
                  || (case when coalesce(cm.video_path, '') = '' then '[]'::jsonb else jsonb_build_array('chat-videos/' || cm.video_path) end) end
      into v_author, v_text, v_media
      from crews_messages cm
     where cm.id::text = p_id
       and (exists (select 1 from crew_members m where m.crew_id = cm.crew_id and m.user_id = uid and m.status = 'confirmed')
            or exists (select 1 from crews c where c.id = cm.crew_id and c.created_by = uid));
  elsif p_kind = 'group_post' then
    select p.author, p.body, p.photos into v_author, v_text, v_media
      from group_posts p where p.id::text = p_id and is_group_member(p.group_id);
  elsif p_kind = 'group_event' then
    select e.host, concat_ws(E'\n', e.title, e.descr, e.location), null into v_author, v_text, v_media
      from group_events e where e.id::text = p_id and (is_group_member(e.group_id) or is_invited_to_group_event(e.id));
  elsif p_kind = 'comment' then
    select c.user_id, c.text, null into v_author, v_text, v_media
      from comments c where c.id::text = p_id and not c.deleted and comment_target_readable(c.target_id);
  elsif p_kind = 'trip_report' then
    select l.user_id, concat_ws(E'\n', l.notes, l.beta, l.gear_beta, l.road_note, l.outcome_note, l.sun_note), l.photos
      into v_author, v_text, v_media
      from climb_logs l
     where l.id::text = p_id
       and (l.user_id = uid or l.trip_report_visibility = 'public'
            or (l.trip_report_visibility = 'crew'
                and l.crew_id in (select cm.crew_id from crew_members cm where cm.user_id = uid and cm.status = 'confirmed'))
            or (l.trip_report_visibility = 'friends' and are_friends(uid, l.user_id)));
  elsif p_kind = 'group' then
    select g.created_by, concat_ws(E'\n', g.name, g.blurb, g.location), null into v_author, v_text, v_media
      from groups g where g.id::text = p_id and (g.visibility = 'public' or is_group_member(g.id) or is_group_invited(g.id));
  elsif p_kind = 'topo' then
    select t.created_by, concat_ws(E'\n', t.alt, t.photographer, t.caption), jsonb_build_array(t.storage_path) into v_author, v_text, v_media
      from topos t where t.id::text = p_id;
  elsif p_kind = 'topo_line' then
    select l.created_by, screening_text('topo_line', to_jsonb(l)), jsonb_build_array(t.storage_path) into v_author, v_text, v_media
      from topo_lines l join topos t on t.id = l.topo_id where l.id::text = p_id;
  elsif p_kind = 'list' then
    select l.user_id, concat_ws(E'\n', l.name, l.description), null into v_author, v_text, v_media
      from user_lists l where l.id::text = p_id and (l.shared or l.user_id = uid);
  elsif p_kind = 'profile' then
    select pr.id, concat_ws(E'\n', pr.name, '@' || pr.username, pr.bio, pr.location),
           (case when coalesce(pr.avatar, '') = '' then '[]'::jsonb else jsonb_build_array(pr.avatar) end)
             || coalesce(to_jsonb(pr.photos), '[]'::jsonb)
      into v_author, v_text, v_media
      from profiles pr where pr.id::text = p_id and not profile_owner_blocked_me(pr.id);
  elsif p_kind = 'vouch' then
    -- Reportable by the climber it is about, and by anyone it is shown to. Its own voucher always finds it, so that the
    -- answer they get is "you cannot report your own content" whether or not it was hidden: "not available" for a
    -- vouch their own list calls fine would tell them it was.
    select v.from_id,
           concat_ws(E'\n',
             coalesce(public.try_jsonb(v.reason) ->> 'text', case when public.try_jsonb(v.reason) is null then v.reason end),
             'Climb named: ' || nullif(public.try_jsonb(v.reason) ->> 'route', ''),
             'Ratings: ' || nullif((public.try_jsonb(v.reason) -> 'ratings')::text, '{}'),
             'Skills: ' || nullif((public.try_jsonb(v.reason) -> 'skills')::text, '[]'),
             case when (public.try_jsonb(v.reason) ->> 'wouldClimbAgain') = 'true' then 'Would climb again' end),
           null
      into v_author, v_text, v_media
      from vouches v
     where v.id::text = p_id and (v.to_id = uid or v.from_id = uid or private.vouch_shown(v));
  else
    raise exception 'unknown kind of content: %', p_kind;
  end if;

  if v_author is null then
    raise exception 'that content is not available to report' using errcode = 'P0002';
  end if;
  if v_author = uid then
    raise exception 'you cannot report your own content';
  end if;

  select case when pr.show_name and coalesce(pr.name, '') <> '' then pr.name
              when coalesce(pr.username, '') <> '' then '@' || pr.username
              else 'A climber' end
    into v_name from profiles pr where pr.id = v_author;

  insert into user_reports (reporter, reported_id, reported_name, reason, detail, status,
                            target_kind, target_id, snapshot, snapshot_media, snapshot_at)
  values (uid, v_author::text, coalesce(v_name, 'A climber'), left(btrim(p_reason), 120),
          nullif(left(btrim(coalesce(p_detail, '')), 2000), ''), 'open',
          p_kind, p_id, left(v_text, 8000), v_media, now())
  on conflict (reporter, target_kind, target_id) where target_kind is not null and reporter is not null
  do update set reason = excluded.reason, detail = coalesce(excluded.detail, user_reports.detail),
                status = 'open', snapshot = excluded.snapshot, snapshot_media = excluded.snapshot_media,
                snapshot_at = excluded.snapshot_at, created_at = now()
  returning id into v_id;

  if p_kind <> 'profile' then
    select count(distinct reporter) into v_reporters
      from user_reports where target_kind = p_kind and target_id = p_id and status in ('open', 'reviewing');
    if v_reporters >= 3 then
      v_state := case
        when p_kind = 'message'      then (select moderation from messages       where id::text = p_id)
        when p_kind = 'crew_message' then (select moderation from crews_messages where id::text = p_id)
        when p_kind = 'group_post'   then (select moderation from group_posts    where id::text = p_id)
        when p_kind = 'group_event'  then (select moderation from group_events   where id::text = p_id)
        when p_kind = 'comment'      then (select moderation from comments       where id::text = p_id)
        when p_kind = 'trip_report'  then (select moderation from climb_logs     where id::text = p_id)
        when p_kind = 'group'        then (select moderation from groups         where id::text = p_id)
        when p_kind = 'topo'         then (select moderation from topos          where id::text = p_id)
        when p_kind = 'topo_line'    then (select moderation from topo_lines     where id::text = p_id)
        when p_kind = 'list'         then (select moderation from user_lists     where id::text = p_id)
        when p_kind = 'vouch'        then (select moderation from vouches        where id::text = p_id)
      end;
      if v_state = 'visible' then
        perform _set_content_moderation(p_kind, p_id, 'held');
        insert into moderation_actions (actor, action, target_kind, target_id, target_owner, report_id, note)
        values (null, 'auto_hold', p_kind, p_id, v_author, v_id, v_reporters || ' climbers reported it');
      end if;
    end if;
  end if;
  return v_id;
end;
$function$;

-- 0492's file_appeal, restated with one branch added: the voucher of a held or removed vouch can ask for another look.
CREATE OR REPLACE FUNCTION public.file_appeal(p_kind text, p_id text, p_message text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid  uuid := auth.uid();
  ok   boolean := false;
  v_id uuid;
begin
  if uid is null then raise exception 'sign in to appeal' using errcode = '42501'; end if;
  if p_message is null or length(btrim(p_message)) = 0 then raise exception 'say why it should be looked at again'; end if;
  if p_kind = 'account' then
    ok := not is_active_user(uid);
    p_id := uid::text;
  elsif p_kind = 'contributing' then
    ok := not can_contribute_fields(uid) or not can_flag(uid);
    p_id := uid::text;
  elsif p_kind = 'message'      then ok := exists (select 1 from messages       where id::text = p_id and sender_id  = uid and moderation <> 'visible');
  elsif p_kind = 'crew_message' then ok := exists (select 1 from crews_messages where id::text = p_id and user_id    = uid and moderation <> 'visible');
  elsif p_kind = 'group_post'   then ok := exists (select 1 from group_posts    where id::text = p_id and author     = uid and moderation <> 'visible');
  elsif p_kind = 'group_event'  then ok := exists (select 1 from group_events   where id::text = p_id and host       = uid and moderation <> 'visible');
  elsif p_kind = 'comment'      then ok := exists (select 1 from comments       where id::text = p_id and user_id    = uid and moderation <> 'visible');
  elsif p_kind = 'trip_report'  then ok := exists (select 1 from climb_logs     where id::text = p_id and user_id    = uid and moderation <> 'visible');
  elsif p_kind = 'group'        then ok := exists (select 1 from groups         where id::text = p_id and created_by = uid and moderation <> 'visible');
  elsif p_kind = 'topo'         then ok := exists (select 1 from topos          where id::text = p_id and created_by = uid and moderation <> 'visible');
  elsif p_kind = 'topo_line'    then ok := exists (select 1 from topo_lines     where id::text = p_id and created_by = uid and moderation <> 'visible');
  elsif p_kind = 'list'         then ok := exists (select 1 from user_lists     where id::text = p_id and user_id    = uid and moderation <> 'visible');
  elsif p_kind = 'vouch'        then ok := exists (select 1 from vouches        where id::text = p_id and from_id    = uid and moderation <> 'visible');
  end if;
  if not ok then raise exception 'there is nothing of yours to appeal there' using errcode = 'P0002'; end if;
  insert into moderation_appeals (appellant, target_kind, target_id, message)
  values (uid, p_kind, p_id, left(btrim(p_message), 2000))
  on conflict (appellant, target_kind, target_id) where status = 'open'
  do update set message = excluded.message, created_at = now()
  returning id into v_id;
  return v_id;
end;
$function$;

-- 0492's set_account_standing, restated with one line added: "remove everything they posted" takes the vouches they
-- gave too. A ban or a live suspension already silences them; without this a trip-backed vouch came back, words and
-- all, when a suspension that removed the climber's content lapsed.
CREATE OR REPLACE FUNCTION public.set_account_standing(p_user uuid, p_status text, p_days integer DEFAULT NULL::integer, p_reason text DEFAULT NULL::text, p_remove_content boolean DEFAULT false, p_report uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid  uuid := auth.uid();
  v_until timestamptz;
begin
  if not is_admin(uid) then
    raise exception 'only ClimbMatch Safety can change an account''s standing' using errcode = '42501';
  end if;
  if p_user is null or p_user = uid then
    raise exception 'choose another climber';
  end if;
  if is_admin(p_user) then
    raise exception 'an admin account cannot be suspended or banned from here';
  end if;
  if p_status not in ('active', 'suspended', 'banned') then
    raise exception 'unknown status: %', p_status;
  end if;
  if p_status <> 'active' and (p_reason is null or length(btrim(p_reason)) = 0) then
    raise exception 'give the reason the climber will be shown';
  end if;
  if p_status = 'suspended' then
    if p_days is null or p_days < 1 or p_days > 365 then
      raise exception 'a suspension lasts 1 to 365 days';
    end if;
    v_until := now() + make_interval(days => p_days);
  end if;

  insert into account_standing (user_id, status, until, reason, set_by, set_at)
  values (p_user, p_status, v_until, coalesce(nullif(btrim(p_reason), ''), 'Reinstated'), uid, now())
  on conflict (user_id) do update
    set status = excluded.status, until = excluded.until, reason = excluded.reason,
        set_by = excluded.set_by, set_at = excluded.set_at;

  -- The auth half: a ban refuses sign-in and refresh; anything else lifts it.
  update auth.users set banned_until = case when p_status = 'banned' then now() + interval '100 years' else null end
   where id = p_user;

  if p_remove_content and p_status <> 'active' then
    perform set_config('app.moderation_bypass', 'on', true);
    update messages       set moderation = 'removed' where sender_id  = p_user and moderation <> 'removed';
    update crews_messages set moderation = 'removed' where user_id    = p_user and moderation <> 'removed';
    update group_posts    set moderation = 'removed' where author     = p_user and moderation <> 'removed';
    update group_events   set moderation = 'removed' where host       = p_user and moderation <> 'removed';
    update comments       set moderation = 'removed' where user_id    = p_user and moderation <> 'removed';
    update climb_logs     set moderation = 'removed' where user_id    = p_user and moderation <> 'removed';
    update groups         set moderation = 'removed' where created_by = p_user and moderation <> 'removed';
    update topos          set moderation = 'removed' where created_by = p_user and moderation <> 'removed';
    update topo_lines     set moderation = 'removed' where created_by = p_user and moderation <> 'removed';
    update user_lists     set moderation = 'removed' where user_id    = p_user and moderation <> 'removed';
    update vouches        set moderation = 'removed' where from_id    = p_user and moderation <> 'removed';
    perform set_config('app.moderation_bypass', '', true);
    insert into moderation_actions (actor, action, target_kind, target_id, target_owner, report_id, note)
    values (uid, 'remove_all', 'account', p_user::text, p_user, p_report, 'everything they posted');
  end if;

  insert into moderation_actions (actor, action, target_kind, target_id, target_owner, report_id, note)
  values (uid, case p_status when 'banned' then 'ban' when 'suspended' then 'suspend' else 'reinstate' end,
          'account', p_user::text, p_user, p_report,
          coalesce(nullif(btrim(p_reason), ''), 'Reinstated') || case when p_days is not null and p_status = 'suspended' then ' (' || p_days || ' days)' else '' end);

  if p_status <> 'active' then
    update user_reports set status = 'actioned', reviewed_by = uid, reviewed_at = now()
     where status in ('open', 'reviewing') and (reported_id = p_user::text or id = p_report);
  end if;
end;
$function$;

-- 7. the vouches that already exist ---------------------------------------------------------------------
-- Each is attached to a climb the two share, where there is one: the one on the route the vouch already
-- names, else the newest. A vouch with none is left without a climb, which is "needs a climb" (2 above).
with cand as (
  select v.id as vid, 'log'::text as kind, l.id as log_id, null::uuid as crew, l.date_climbed as d, l.route_id as rid, null::text as aid
    from public.vouches v
    join public.climb_logs l on l.user_id = v.from_id and private.vouch_log_ok(l.id, v.from_id, v.to_id)
   where v.log_id is null and v.trip_crew is null
  union all
  select v.id, 'trip', null::uuid, c.id, t.d, c.route_id, c.area_id
    from public.vouches v
    join public.crews c on true
    cross join lateral (select public.crew_trip_day(c.id) as d) t
   where v.log_id is null and v.trip_crew is null
     and t.d is not null and now() >= public.crew_trip_start(c.id, t.d + 1)
     and public.crew_trip_was_on(c.id, v.from_id, t.d) and public.crew_trip_was_on(c.id, v.to_id, t.d)
     and private.vouch_trip_ok(c.id, t.d, v.from_id, v.to_id)
),
pick as (
  select distinct on (c.vid) c.*
    from cand c join public.vouches v on v.id = c.vid
   order by c.vid, coalesce(c.rid = (public.try_jsonb(v.reason) ->> 'routeId'), false) desc, c.d desc
)
update public.vouches v
   set log_id        = case when p.kind = 'log'  then p.log_id end,
       trip_crew     = case when p.kind = 'trip' then p.crew end,
       trip_date     = case when p.kind = 'trip' then p.d end,
       trip_route_id = case when p.kind = 'trip' then p.rid end,
       trip_area_id  = case when p.kind = 'trip' then p.aid end
  from pick p
 where p.vid = v.id;

commit;
