-- 0691: two follow-ups to the log form (owner note, 2026-12-25).
--
-- 1. A PRIVATE REPORT'S SHORT ROPE COUNTS. The log form's "Rope you used" gained Single 30 m, 40 m and 50 m
--    (the lengths parties carry on glaciers and alpine ridges). route_private_conditions (0515) hands a
--    non-public report's rope to the route page only when it is one of the form's fixed choices, so that a
--    row written straight through the API cannot put words on a route page anonymously. Its list was the
--    old four; a private report that picked 40 m would have had its rope dropped. The list is now the
--    form's seven (COND_ENUMS.rapRope in ClimbMatchCore.jsx). Nothing else in the function changes.
--
-- 2. THE REVIEW DESK CAN FILE A WORKLIST ITEM. The desk's "From trip reports" section works out, in the
--    owner's browser, what climbers reported that a climb's page does not hold (lib/reportLeads.js). The
--    owner's Done or Ignore on one has to be remembered, and review_worklist (0530) is where the desk
--    remembers a finding: but only the service key could insert into it. file_worklist_item is the admin's
--    own door: it files one item keyed (audit, item_key) with the status the owner chose, or changes the
--    status of the one already there. Admin only, like resolve_worklist_item.

begin;

create or replace function public.route_private_conditions(p_route text)
returns table(id uuid, reporter_key text, date_climbed date, tick_type text, discipline text,
  cond_tags text[], outcome_reasons text[], approach_minutes integer, climb_minutes integer,
  descent_minutes integer, car_to_car_minutes integer, snow_condition text, freezing_level_ft integer,
  water_level text, bug_pressure text, trail_condition text, protection_quality text, anchor_quality text,
  crowd_level text, temp_f integer, snow_depth text, seepage text, mud text, nights_out integer,
  camp_names text[], rappel_count integer, rappel_longest_m integer, rappel_rope text, summited boolean,
  sun_vote text)
language sql stable security definer set search_path = public, pg_temp
as $$
  select private.opaque_log_id(l.id),
         md5('reporter:' || (select salt from private.log_hash_salt) || ':' || l.user_id::text || ':' || l.route_id),
         l.date_climbed, l.tick_type, l.discipline,
         l.cond_tags, l.outcome_reasons,
         l.approach_minutes, l.climb_minutes, l.descent_minutes, l.car_to_car_minutes,
         l.snow_condition, l.freezing_level_ft, l.water_level, l.bug_pressure, l.trail_condition,
         l.protection_quality, l.anchor_quality, l.crowd_level,
         l.temp_f, l.snow_depth, l.seepage, l.mud,
         l.nights_out, l.camp_names,
         l.rappel_count, l.rappel_longest_m,
         case when l.rappel_rope in ('Single 30 m', 'Single 40 m', 'Single 50 m', 'Single 60 m', 'Single 70 m', 'Single 80 m', 'Double ropes') then l.rappel_rope end,
         l.summited,
         case when l.sun_vote in ('more', 'accurate', 'less') then l.sun_vote end
    from climb_logs l
   where l.route_id = p_route
     and l.trip_report_visibility is distinct from 'public'
     and l.moderation = 'visible'
     and (auth.uid() is null or l.user_id <> auth.uid())
     and not (l.trip_report_visibility = 'friends' and is_my_friend(l.user_id))
     and not (l.trip_report_visibility = 'crew' and l.crew_id in (
           select cm.crew_id from crew_members cm where cm.user_id = auth.uid() and cm.status = 'confirmed'))
     and not exists (select 1 from blocked_users b
                      where (b.blocker = l.user_id and b.blocked = auth.uid())
                         or (b.blocker = auth.uid() and b.blocked = l.user_id))
   order by l.date_climbed desc nulls last
   limit 60;
$$;

comment on column climb_logs.rappel_rope is 'Rope the party rappelled on: Single 30 m | Single 40 m | Single 50 m | Single 60 m | Single 70 m | Single 80 m | Double ropes.';

create or replace function public.file_worklist_item(p_audit text, p_item_key text, p_route_id text, p_title text,
  p_detail text default null, p_status text default 'open', p_note text default null)
returns uuid
language plpgsql security definer set search_path = public, pg_temp
as $$
declare uid uuid := auth.uid(); rid uuid;
begin
  if not is_admin(uid) then raise exception 'only an admin can file a worklist item' using errcode = '42501'; end if;
  if p_status not in ('open', 'done', 'ignored') then raise exception 'unknown status: %', p_status; end if;
  if nullif(btrim(coalesce(p_audit, '')), '') is null or nullif(btrim(coalesce(p_item_key, '')), '') is null then
    raise exception 'a worklist item needs an audit and a key';
  end if;
  if p_route_id is null or not exists (select 1 from routes r where r.id = p_route_id) then
    raise exception 'no climb with id %', p_route_id;
  end if;
  insert into review_worklist (audit, item_key, route_id, title, detail, status, note, resolved_by, resolved_at)
  values (left(btrim(p_audit), 80), left(btrim(p_item_key), 400), p_route_id, left(btrim(p_title), 300),
          left(nullif(btrim(coalesce(p_detail, '')), ''), 4000), p_status,
          left(nullif(btrim(coalesce(p_note, '')), ''), 1000),
          case when p_status = 'open' then null else uid end,
          case when p_status = 'open' then null else now() end)
  on conflict (audit, item_key) do update
     set status = excluded.status, note = excluded.note, title = excluded.title, detail = excluded.detail,
         last_seen = now(), resolved_by = excluded.resolved_by, resolved_at = excluded.resolved_at
  returning id into rid;
  return rid;
end; $$;

revoke all on function public.file_worklist_item(text, text, text, text, text, text, text) from public, anon;
grant execute on function public.file_worklist_item(text, text, text, text, text, text, text) to authenticated, service_role;

commit;
