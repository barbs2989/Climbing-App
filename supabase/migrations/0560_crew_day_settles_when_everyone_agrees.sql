-- 0560: a crew's day is STORED the moment everyone agrees on it, not only when the organizer taps a button.
--
-- THE BUG (found 2026-12-02). The crew card says "Locked in: <day>" when every confirmed crewmate has said they can
-- make the same day — agreedDate() in ClimbMatchCore.jsx works that out from the acks on every render. But
-- crews.agreed_date was written only by the organizer's "Pick this day" (offered only when TWO OR MORE days fully
-- agree) or "Lock this day anyway". So in the common case — one day, everyone in — the screen said locked and the
-- database said nothing, and everything after the trip reads the stored day: crew_trip_day() (so submit_trip_report
-- raised 'this crew has no agreed day' and crew_recap returned nothing), crew_record_departure (a bail before the
-- trip went unrecorded), the 0525 day lock and disband guard, my_trip_recaps, crew_listings' "already climbed" rule
-- (0518), and the app's "Who showed up?" alert. After-trip reports, and the reliability term of match %, never began.
--
-- THE FIX: the database keeps crews.agreed_date equal to the day the card shows, by the card's own rule
-- (crew_settled_day below is agreedDate() written in SQL), whenever the acks, the confirmed roster or the crew's days
-- change. Writing the day — rather than teaching crew_trip_day() to derive it — is deliberate: a dozen readers above
-- read the stored column, and a derived day would have left every one of them (departures above all) still blind,
-- and would have let a late un-tick move a trip that had already happened.
--
-- THE RULE (agreedDate, ClimbMatchCore.jsx):
--   * a day is AGREED when every confirmed member has an "I can make it" row on it (crew_day_acks);
--   * a day the ORGANIZER PICKED ("Pick this day") wins while it is still agreed;
--   * else the one agreed day among the crew's proposed days; with several, the crew's order of them (0483: each
--     member's positions by crew_day_acks.rank, a day a member did not order counting as their last place), ties
--     to the earliest day;
--   * none agreed: no day.
-- crews.date_auto says which kind a stored day is: true when the database settled it from the ticks, so a later
-- change of anyone's order still moves it (a stored day that always won would have frozen the crew's order the
-- moment it first settled); false when the organizer picked or locked it. The card reads it the same way.
-- WHAT IT NEVER TOUCHES:
--   * a day the organizer LOCKED ANYWAY (date_forced) — that is the organizer's call, not the ticks';
--   * a stored day that has already COME (the crew's local date, 0527): the trip happened on it, its reports and
--     departures are keyed to it, and an un-tick afterwards must not move it. 0525's lock already refused the
--     organizer changing it in the report window; this keeps the ticks from doing it at any time.

begin;

alter table public.crews add column if not exists date_auto boolean not null default false;
comment on column public.crews.date_auto is
  'True when agreed_date was settled by the database because every confirmed member ticked that day (0560); false when the organizer picked or locked it. A settled day follows the crew''s order of its agreed days; a picked one wins while it is still agreed.';

-- ── the rule ────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.crew_day_agreed(p_crew uuid, p_day text)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select p_day is not null
     and exists (select 1 from public.crew_members m where m.crew_id = p_crew and m.status = 'confirmed')
     and not exists (select 1 from public.crew_members m
                      where m.crew_id = p_crew and m.status = 'confirmed'
                        and not exists (select 1 from public.crew_day_acks a
                                         where a.crew_id = p_crew and a.user_id = m.user_id and to_char(a.date, 'YYYY-MM-DD') = p_day));
$$;
revoke all on function public.crew_day_agreed(uuid, text) from public, anon, authenticated;

-- agreedDate(c) for a stored crew: p_dates is crews.dates, p_stored the organizer's PICKED day (null when the stored
-- day is one the database settled, date_auto).
create or replace function public.crew_settled_day(p_crew uuid, p_dates jsonb, p_stored text)
returns text
language sql stable security definer
set search_path = public, pg_temp
as $$
  with dl as (select case when jsonb_typeof(p_dates) = 'array' then p_dates else '[]'::jsonb end as j),
  -- the days on the table: the proposed days, or the stored day alone when none are listed (agreedDate's `ds`)
  ds as (
    select distinct d from dl, jsonb_array_elements_text(dl.j) d where jsonb_array_length(dl.j) > 0
    union
    select p_stored from dl where jsonb_array_length(dl.j) = 0 and p_stored is not null
  ),
  fulld as (select d from ds where public.crew_day_agreed(p_crew, d)),
  -- each member's position for each day they ordered (dayRankPos): by rank, then by date
  pos as (
    select a.user_id, to_char(a.date, 'YYYY-MM-DD') as d,
           row_number() over (partition by a.user_id order by a.rank, to_char(a.date, 'YYYY-MM-DD') collate "C") as p
      from public.crew_day_acks a where a.crew_id = p_crew and a.rank > 0
  ),
  lastp as (select greatest(jsonb_array_length(dl.j), 1) + 1 as n from dl)
  select case
    when public.crew_day_agreed(p_crew, p_stored) then p_stored
    else (select f.d from fulld f
           order by (select sum(coalesce(pos.p, (select n from lastp)))
                       from public.crew_members m
                       left join pos on pos.user_id = m.user_id and pos.d = f.d
                      where m.crew_id = p_crew and m.status = 'confirmed'),
                    f.d collate "C"
           limit 1)
  end;
$$;
revoke all on function public.crew_settled_day(uuid, jsonb, text) from public, anon, authenticated;
comment on function public.crew_settled_day(uuid, jsonb, text) is
  'The day a crew has settled on, by the crew card''s own rule (agreedDate in ClimbMatchCore.jsx): the organizer''s picked day (p_stored) while every confirmed member can make it, else the agreed proposed day (several: the crew''s order, 0483, ties to the earliest), else null (0560).';

-- A stored day that has already come, by the crew's own date (0527).
create or replace function public.crew_day_has_come(p_crew uuid, p_day text)
returns boolean
language sql stable
set search_path = public, pg_temp
as $$ select case when p_day ~ '^\d{4}-\d{2}-\d{2}$' then public.crew_trip_local_today(p_crew) >= p_day::date else false end $$;
revoke all on function public.crew_day_has_come(uuid, text) from public, anon, authenticated;

-- ── the crew's own row changes (days proposed / taken back, Pick this day, Lock anyway and its undo) ───────────────
-- Named so it fires BEFORE crews_keep_day_while_reportable (triggers fire in name order), which then judges the
-- final value.
create or replace function public.crew_settle_day_on_row()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare base text; v text;
begin
  if new.date_forced then new.date_auto := false; return new; end if;
  if new.agreed_date is not distinct from old.agreed_date and public.crew_day_has_come(old.id, old.agreed_date) then return new; end if;
  -- A day WRITTEN as a pick stands as written: the app offers Pick this day only on a day everyone can make, and a
  -- day set by hand (the SQL editor, a fixture) must not be silently overwritten. The ticks move it later if they
  -- stop agreeing (crew_settle_day_after_change).
  if new.agreed_date is distinct from old.agreed_date and new.agreed_date is not null and not new.date_auto then return new; end if;
  base := case when new.date_auto then null else new.agreed_date end;   -- a settled day is worked out again; a picked one may win
  v := public.crew_settled_day(new.id, new.dates, base);
  new.agreed_date := v;
  new.date_auto := v is not null and v is distinct from base;
  return new;
end $$;
revoke all on function public.crew_settle_day_on_row() from public, anon, authenticated;
drop trigger if exists crews_a_settle_day on public.crews;
create trigger crews_a_settle_day before update of dates, agreed_date, date_forced, date_auto on public.crews
  for each row execute function public.crew_settle_day_on_row();

-- ── an "I can make it" or a confirmed member comes or goes ──────────────────────────────────────────────────────────
-- Named after crew_members_departed, so a departure is recorded against the day as it stood.
create or replace function public.crew_settle_day_after_change()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare cid uuid; c public.crews%rowtype; base text; v text; auto boolean;
begin
  cid := case when tg_op = 'DELETE' then old.crew_id else new.crew_id end;
  select * into c from public.crews where id = cid;
  if not found or c.date_forced or public.crew_day_has_come(cid, c.agreed_date) then return null; end if;
  base := case when c.date_auto then null else c.agreed_date end;
  v := public.crew_settled_day(cid, c.dates, base);
  auto := v is not null and v is distinct from base;
  if v is distinct from c.agreed_date or auto is distinct from c.date_auto then
    update public.crews set agreed_date = v, date_auto = auto where id = cid;
  end if;
  return null;
end $$;
revoke all on function public.crew_settle_day_after_change() from public, anon, authenticated;
drop trigger if exists crew_day_acks_settle_day on public.crew_day_acks;
create trigger crew_day_acks_settle_day after insert or delete or update of date, rank on public.crew_day_acks
  for each row execute function public.crew_settle_day_after_change();
drop trigger if exists crew_members_settle_day on public.crew_members;
create trigger crew_members_settle_day after insert or delete or update of status on public.crew_members
  for each row execute function public.crew_settle_day_after_change();

-- ── crews already agreed with no stored day (3 on production when this was written: one trip on 2026-11-18, whose
--    reports open now, and two to come) ──────────────────────────────────────────────────────────────────────────────
update public.crews c set agreed_date = s.v, date_auto = true
  from (select id, public.crew_settled_day(id, dates, null) as v from public.crews
         where agreed_date is null and not date_forced) s
 where c.id = s.id and s.v is not null;

commit;
