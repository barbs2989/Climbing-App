-- DIFFICULTY BREAKDOWN: a lower number is always LESS of what the word names (owner, 2026-12-25).
--
-- Two axes ran against their own names. `protection` (trad) scored a bold, runout climb 5/5 and
-- `landing` (bouldering) scored the worst landing 5/5, so "Protection 5/5" read as well protected
-- and meant the opposite. The app now asks both the way the word reads, 5 = best, and adds a
-- separate Gear placements axis for trad (how easy and solid the gear is to place).
--
-- New axis keys, each higher-is-better:
--   prot_good     Protection       (trad, ice, mixed, aid)
--   gear_good     Gear placements  (trad)
--   landing_good  Landing          (bouldering)
-- They are NEW keys on purpose, as in 0374: a stored read never silently changes its meaning.
-- Each read stored under the old keys is turned over (6 - rating) into the new key, and the old
-- row removed. The old keys stay valid so a phone still running the previous build gets no error.

alter table route_difficulty_ratings drop constraint if exists route_difficulty_ratings_axis_check;
alter table route_difficulty_ratings add constraint route_difficulty_ratings_axis_check
  check (axis in (
    'physical','technical','exposure','commitment','routefinding',
    'power','endurance','fingery','mental','protection','sustained','strenuous','height','landing',
    'prot_good','gear_good','landing_good'
  ));

drop policy if exists "difficulty ratings insert own" on route_difficulty_ratings;
create policy "difficulty ratings insert own" on route_difficulty_ratings for insert
  with check ((select auth.uid()) = user_id and rating between 1 and 5
    and axis in (
      'physical','technical','exposure','commitment','routefinding',
      'power','endurance','fingery','mental','protection','sustained','strenuous','height','landing',
      'prot_good','gear_good','landing_good'
    ));

drop policy if exists "difficulty ratings update own" on route_difficulty_ratings;
create policy "difficulty ratings update own" on route_difficulty_ratings for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and rating between 1 and 5
    and axis in (
      'physical','technical','exposure','commitment','routefinding',
      'power','endurance','fingery','mental','protection','sustained','strenuous','height','landing',
      'prot_good','gear_good','landing_good'
    ));

-- Turn the stored reads over. A climber who already has a read under the new key keeps it.
insert into route_difficulty_ratings (route_id, axis, user_id, rating)
select r.route_id,
       case r.axis when 'protection' then 'prot_good' else 'landing_good' end,
       r.user_id,
       (6 - r.rating)::smallint
  from route_difficulty_ratings r
 where r.axis in ('protection', 'landing')
on conflict (route_id, axis, user_id) do nothing;

delete from route_difficulty_ratings where axis in ('protection', 'landing');

-- Confirm:
--   select axis, count(*) from route_difficulty_ratings group by 1 order by 1;   -- no protection / landing
--   select pg_get_constraintdef(oid) from pg_constraint where conname = 'route_difficulty_ratings_axis_check';
