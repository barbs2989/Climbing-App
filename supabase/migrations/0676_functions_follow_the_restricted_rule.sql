-- 0676: the functions climbers call follow the "restricted accounts" rule too.
--
-- 0264 and 0675 put the rule on the tables. A SECURITY DEFINER function writes past those policies, so each one that puts
-- something new or changed in front of another climber now asks for itself. The bodies are otherwise exactly as they were.
-- Taking things back, reporting, appealing and proving an email stay open; check:rls (rule 8) lists each with its reason.

CREATE OR REPLACE FUNCTION public.add_crew_gear_item(p_crew_id uuid, p_item text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n integer;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in to coordinate gear'; end if;
  if p_item is null or length(trim(p_item)) = 0 or length(p_item) > 80 then
    raise exception 'a gear item must be 1-80 characters'; end if;
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = auth.uid() and status in ('confirmed','pending')) then
    raise exception 'you are not in this crew'; end if;
  if exists (select 1 from crew_members m, unnest(m.gear_extras) g
              where m.crew_id = p_crew_id and m.user_id = auth.uid() and lower(g) = lower(p_item)) then
    return; end if;
  update crew_members set gear_extras = array_append(gear_extras, p_item)
   where crew_id = p_crew_id and user_id = auth.uid() and coalesce(array_length(gear_extras,1),0) < 50;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'too many gear items'; end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.assign_crew_gear(p_crew_id uuid, p_user_id uuid, p_item text, p_on boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n integer;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in to coordinate gear'; end if;
  if p_item is null or length(trim(p_item)) = 0 or length(p_item) > 80 then
    raise exception 'a gear item must be 1-80 characters'; end if;
  -- The caller: a confirmed member, or a pending one changing only their own claims.
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = auth.uid()
                  and (status = 'confirmed' or (status = 'pending' and p_user_id = auth.uid()))) then
    raise exception 'you are not in this crew'; end if;

  if not p_on then
    update crew_members
       set gear_claims = array(select g from unnest(gear_claims) with ordinality u(g, i) where lower(g) <> lower(p_item) order by i)
     where crew_id = p_crew_id and user_id = p_user_id and status in ('confirmed','pending');
    get diagnostics n = row_count;
    if n = 0 then raise exception 'that climber is not in this crew'; end if;
    return;
  end if;

  -- The target: a confirmed member, or the caller themselves.
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = p_user_id) then
    raise exception 'that climber is not in this crew'; end if;
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = p_user_id
                  and (status = 'confirmed' or (status = 'pending' and p_user_id = auth.uid()))) then
    raise exception 'that climber has not been confirmed in this crew'; end if;
  -- Already theirs, in any spelling: nothing to write, so nothing to refuse (as 0289).
  if exists (select 1 from crew_members m, unnest(m.gear_claims) g
              where m.crew_id = p_crew_id and m.user_id = p_user_id and lower(g) = lower(p_item)) then
    return; end if;
  -- The item: on the crew's list, in any capitals.
  if not exists (select 1 from crew_members m, unnest(m.gear_extras) g
                  where m.crew_id = p_crew_id and lower(g) = lower(p_item)) then
    raise exception 'that item is not on this crew''s gear list'; end if;

  -- One statement, so two taps at once cannot both append: the second re-reads the row the first wrote.
  update crew_members set gear_claims = array_append(gear_claims, p_item)
   where crew_id = p_crew_id and user_id = p_user_id
     and not exists (select 1 from unnest(gear_claims) g where lower(g) = lower(p_item))
     and coalesce(array_length(gear_claims,1),0) < 100;
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from crew_members m, unnest(m.gear_claims) g
                            where m.crew_id = p_crew_id and m.user_id = p_user_id and lower(g) = lower(p_item)) then
    raise exception 'too many gear items'; end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.set_crew_gear_count(p_crew_id uuid, p_user_id uuid, p_item text, p_count integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n integer;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in to coordinate gear'; end if;
  if p_item is null or length(trim(p_item)) = 0 or length(p_item) > 80 then
    raise exception 'a gear item must be 1-80 characters'; end if;
  if p_count is null or p_count < 0 or p_count > 999 then
    raise exception 'a quantity must be 0-999'; end if;
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = auth.uid()
                  and (status = 'confirmed' or (status = 'pending' and p_user_id = auth.uid()))) then
    raise exception 'you are not in this crew'; end if;
  if p_count <= 1 then
    update crew_members set gear_counts = gear_counts - lower(p_item)
     where crew_id = p_crew_id and user_id = p_user_id and status in ('confirmed','pending');
    get diagnostics n = row_count;
    if n = 0 then raise exception 'that climber is not in this crew'; end if;
    return;
  end if;
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = p_user_id) then
    raise exception 'that climber is not in this crew'; end if;
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = p_user_id
                  and (status = 'confirmed' or (status = 'pending' and p_user_id = auth.uid()))) then
    raise exception 'that climber has not been confirmed in this crew'; end if;
  if not exists (select 1 from crew_members m, unnest(m.gear_extras) g
                  where m.crew_id = p_crew_id and lower(g) = lower(p_item)) then
    raise exception 'that item is not on this crew''s gear list'; end if;
  update crew_members set gear_counts = gear_counts || jsonb_build_object(lower(p_item), p_count)
   where crew_id = p_crew_id and user_id = p_user_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.set_crew_gear_wanted(p_crew_id uuid, p_item text, p_count integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in to coordinate gear'; end if;
  if p_item is null or length(trim(p_item)) = 0 or length(p_item) > 80 then
    raise exception 'a gear item must be 1-80 characters'; end if;
  if p_count is not null and (p_count < 0 or p_count > 999) then
    raise exception 'a quantity must be 0-999'; end if;
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = auth.uid() and status = 'confirmed') then
    raise exception 'you are not in this crew'; end if;
  if not exists (select 1 from crew_members m, unnest(m.gear_extras) g
                  where m.crew_id = p_crew_id and lower(g) = lower(p_item)) then
    raise exception 'that item is not on this crew''s gear list'; end if;
  update crew_members
     set gear_wanted = case when coalesce(p_count, 0) = 0 then gear_wanted - lower(p_item)
                            else gear_wanted || jsonb_build_object(lower(p_item), p_count) end
   where crew_id = p_crew_id
     and exists (select 1 from unnest(gear_extras) g where lower(g) = lower(p_item));
end;
$function$;

-- Taking a shared plan back (null) stays open.
CREATE OR REPLACE FUNCTION public.share_crew_itinerary(p_crew_id uuid, p_itinerary jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  me uuid := auth.uid();
begin
  if auth.uid() is not null and p_itinerary is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if me is null then
    raise exception 'sign in to share a plan' using errcode = '42501';
  end if;
  if not exists (
    select 1 from crews c
     where c.id = p_crew_id
       and (c.created_by = me
            or exists (select 1 from crew_members m
                        where m.crew_id = c.id and m.user_id = me and m.status = 'confirmed'))
  ) then
    raise exception 'only the organizer or a confirmed member can share a plan with this crew' using errcode = '42501';
  end if;
  if p_itinerary is not null and (jsonb_typeof(p_itinerary) <> 'object'
       or jsonb_typeof(p_itinerary->'days') <> 'array'
       or jsonb_array_length(p_itinerary->'days') = 0) then
    raise exception 'a plan needs at least one day' using errcode = '22023';
  end if;
  update crews
     set itinerary    = p_itinerary,
         itinerary_by = case when p_itinerary is null then null else me end
   where id = p_crew_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.crew_propose_day(p_crew uuid, p_date date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_crew public.crews%rowtype;
  v_key text := to_char(p_date, 'YYYY-MM-DD');
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if v_uid is null then
    raise exception 'sign in to propose a day' using errcode = '42501';
  end if;
  select * into v_crew from public.crews where id = p_crew for update;
  if not found then
    raise exception 'crew not found' using errcode = 'P0002';
  end if;
  if v_crew.created_by is distinct from v_uid and not exists (
    select 1 from public.crew_members m
    where m.crew_id = p_crew and m.user_id = v_uid and m.status = 'confirmed'
  ) then
    raise exception 'only the crew''s members can propose a day' using errcode = '42501';
  end if;
  if p_date is null or p_date < current_date - 1 then
    raise exception 'pick today or a later day' using errcode = '22023';
  end if;
  if coalesce(v_crew.dates, '[]'::jsonb) ? v_key then
    -- Already proposed: still say the caller can make it, nothing else changes.
    insert into public.crew_day_acks (crew_id, user_id, date) values (p_crew, v_uid, p_date)
      on conflict do nothing;
    return;
  end if;
  if jsonb_array_length(coalesce(v_crew.dates, '[]'::jsonb)) >= 10 then
    raise exception 'a crew can have at most 10 proposed days — take one back first' using errcode = '22023';
  end if;
  update public.crews
     set dates = (select coalesce(jsonb_agg(d order by d), '[]'::jsonb)
                    from (select jsonb_array_elements_text(coalesce(v_crew.dates, '[]'::jsonb)) as d
                          union select v_key) s),
         date_proposers = coalesce(date_proposers, '{}'::jsonb) || jsonb_build_object(v_key, v_uid::text)
   where id = p_crew;
  -- Putting a day forward says you can make it.
  insert into public.crew_day_acks (crew_id, user_id, date) values (p_crew, v_uid, p_date)
    on conflict do nothing;
end;
$function$;

CREATE OR REPLACE FUNCTION public.crew_rank_day(p_crew uuid, p_date date, p_rank integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_crew public.crews%rowtype;
  v_key text := to_char(p_date, 'YYYY-MM-DD');
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if v_uid is null then
    raise exception 'sign in to order the crew''s days' using errcode = '42501';
  end if;
  select * into v_crew from public.crews where id = p_crew;
  if not found then
    raise exception 'crew not found' using errcode = 'P0002';
  end if;
  if v_crew.created_by is distinct from v_uid and not exists (
    select 1 from public.crew_members m
    where m.crew_id = p_crew and m.user_id = v_uid and m.status = 'confirmed'
  ) then
    raise exception 'only the crew''s members can order its days' using errcode = '42501';
  end if;
  if p_date is null or not (coalesce(v_crew.dates, '[]'::jsonb) ? v_key) then
    raise exception 'that day is not one of the crew''s proposed days' using errcode = '22023';
  end if;
  if p_rank is null or p_rank < 1 or p_rank > 10 then
    raise exception 'a day''s place is between 1 and 10' using errcode = '22023';
  end if;

  -- Ordering a day says you can make it.
  insert into public.crew_day_acks (crew_id, user_id, date) values (p_crew, v_uid, p_date)
    on conflict do nothing;

  -- The caller's other days keep their order (unranked ones after the ranked, by date); this day is
  -- put at p_rank, or at the end when p_rank is past it, and everything is renumbered 1..n.
  with ordered as (
    select a.date, row_number() over (order by a.rank nulls last, a.date) as pos
      from public.crew_day_acks a
     where a.crew_id = p_crew and a.user_id = v_uid and a.date <> p_date
  ), cnt as (
    select count(*)::int as n from ordered
  ), placed as (
    select o.date, case when o.pos >= least(p_rank, c.n + 1) then o.pos + 1 else o.pos end as r
      from ordered o cross join cnt c
    union all
    select p_date, least(p_rank, c.n + 1) from cnt c
  )
  update public.crew_day_acks a
     set rank = p.r::smallint
    from placed p
   where a.crew_id = p_crew and a.user_id = v_uid and a.date = p.date;
end;
$function$;

CREATE OR REPLACE FUNCTION public.crew_vote_remove(p_crew uuid, p_target uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_crew public.crews%rowtype;
  v_votes int;
  v_eligible int;
  v_needed int;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if v_uid is null then
    raise exception 'sign in to vote' using errcode = '42501';
  end if;
  -- One vote at a time per crew: the count and the delete below must see the same votes.
  select * into v_crew from public.crews where id = p_crew for update;
  if not found then
    raise exception 'crew not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.crew_members m
                 where m.crew_id = p_crew and m.user_id = v_uid and m.status = 'confirmed') then
    raise exception 'only someone in the crew can vote on who is in it' using errcode = '42501';
  end if;
  if p_target is null or p_target = v_uid then
    raise exception 'to leave the crew, use Leave crew' using errcode = '22023';
  end if;
  if p_target = v_crew.created_by then
    raise exception 'the organizer can''t be voted out — they can hand the crew over or leave' using errcode = '22023';
  end if;
  -- THE OWNER'S RULE, held here too: someone who has not said they are in is not voted on. The organizer
  -- withdraws an invite, and declines a request to join.
  if not exists (select 1 from public.crew_members m
                 where m.crew_id = p_crew and m.user_id = p_target and m.status = 'confirmed') then
    raise exception 'they haven''t said they''re in yet — withdraw the invite instead' using errcode = '22023';
  end if;

  insert into public.crew_removal_votes (crew_id, target_id, voter_id)
  values (p_crew, p_target, v_uid)
  on conflict do nothing;

  select count(*) into v_eligible from public.crew_members m
   where m.crew_id = p_crew and m.status = 'confirmed' and m.user_id <> p_target;
  select count(*) into v_votes from public.crew_removal_votes v
    join public.crew_members m on m.crew_id = v.crew_id and m.user_id = v.voter_id and m.status = 'confirmed'
   where v.crew_id = p_crew and v.target_id = p_target;
  v_needed := v_eligible / 2 + 1;

  if v_votes >= v_needed then
    -- The member row goes; the stale-vote trigger below clears their votes, both ways.
    delete from public.crew_members where crew_id = p_crew and user_id = p_target;
    return jsonb_build_object('removed', true, 'votes', v_votes, 'needed', v_needed);
  end if;
  return jsonb_build_object('removed', false, 'votes', v_votes, 'needed', v_needed);
end;
$function$;

CREATE OR REPLACE FUNCTION public.submit_trip_report(p_crew uuid, p_about uuid, p_outcome text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me uuid := auth.uid(); d date; rid uuid; t date;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if me is null then raise exception 'sign in to file a trip report' using errcode = '42501'; end if;
  d := public.crew_trip_day(p_crew);
  if d is null then raise exception 'this crew has no agreed day' using errcode = '22023'; end if;
  t := public.crew_trip_local_today(p_crew);
  if t < d then raise exception 'reports for this trip open on its day' using errcode = '22023'; end if;
  if t > d + 14 then raise exception 'trip reports close 14 days after the trip' using errcode = '22023'; end if;
  if not public.crew_trip_was_on(p_crew, me, d) then raise exception 'only the climbers on the trip can report on it' using errcode = '42501'; end if;
  if p_outcome = 'called_off' then
    if p_about is not null then raise exception 'calling off a trip names nobody' using errcode = '22023'; end if;
    delete from public.crew_trip_reports where trip_crew = p_crew and trip_date = d and reporter_id = me;
    insert into public.crew_trip_reports (crew_id, trip_crew, reporter_id, about_id, trip_date, outcome) values (p_crew, p_crew, me, null, d, 'called_off')
      returning id into rid;
    return rid;
  end if;
  if p_outcome not in ('on_time','late','cancelled_early','cancelled_late','no_show') then
    raise exception 'unknown outcome %', p_outcome using errcode = '22023';
  end if;
  if p_about is null or p_about = me then raise exception 'a report is about one crewmate' using errcode = '22023'; end if;
  if not public.crew_trip_on_roster(p_crew, p_about, d) then raise exception 'they were not on this crew' using errcode = '42501'; end if;
  delete from public.crew_trip_reports where trip_crew = p_crew and trip_date = d and reporter_id = me and about_id is null;
  select id into rid from public.crew_trip_reports where trip_crew = p_crew and trip_date = d and reporter_id = me and about_id = p_about;
  if rid is null then
    insert into public.crew_trip_reports (crew_id, trip_crew, reporter_id, about_id, trip_date, outcome) values (p_crew, p_crew, me, p_about, d, p_outcome)
      returning id into rid;
  else
    update public.crew_trip_reports set outcome = p_outcome, updated_at = now() where id = rid and outcome is distinct from p_outcome;
  end if;
  return rid;
end $function$;

CREATE OR REPLACE FUNCTION public.reply_to_trip_report(p_report uuid, p_reply text, p_note text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me uuid := auth.uid(); r public.crew_trip_reports; n text := nullif(btrim(coalesce(p_note,'')), '');
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if me is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into r from public.crew_trip_reports where id = p_report;
  if r.id is null or r.about_id is distinct from me or not public.crew_trip_report_revealed(r) then
    raise exception 'there is no such report about you' using errcode = '42501';
  end if;
  if r.outcome = 'on_time' then raise exception 'there is nothing to answer in an on-time report' using errcode = '22023'; end if;
  if r.updated_at < now() - interval '37 days' then raise exception 'replies close 30 days after a report is shown to you' using errcode = '22023'; end if;
  if p_reply not in ('was_there','note') then raise exception 'unknown reply %', p_reply using errcode = '22023'; end if;
  -- One reply per answer (0525): answering another answer never touches this one, and a dispute stays a dispute.
  insert into public.crew_trip_replies (report_id, trip_crew, trip_date, reporter_id, about_id, outcome, reply, note)
  values (r.id, r.trip_crew, r.trip_date, r.reporter_id, r.about_id, r.outcome, p_reply, n)
  on conflict (trip_crew, trip_date, reporter_id, about_id, outcome) do update set
    report_id = excluded.report_id,
    reply = case when public.crew_trip_replies.reply = 'was_there' then 'was_there' else excluded.reply end,
    note = coalesce(excluded.note, public.crew_trip_replies.note), created_at = now();
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.join_group(gid uuid, answers jsonb DEFAULT '[]'::jsonb, agreed_rules boolean DEFAULT false)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  g    groups%rowtype;
  me   uuid := auth.uid();
  qs   jsonb;
  q    jsonb;
  a    text;
  n    int;
  i    int;
  snap jsonb := '[]'::jsonb;
  has_rules boolean;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if me is null then raise exception 'Sign in to join a group' using errcode = '42501'; end if;
  select * into g from groups where id = gid;
  if not found then raise exception 'That group no longer exists' using errcode = 'P0002'; end if;
  if g.visibility <> 'public' then raise exception 'This group is invite only' using errcode = '42501'; end if;
  if exists (select 1 from group_bans b where b.group_id = gid and b.user_id = me) then
    raise exception 'You can’t join this group' using errcode = '42501';
  end if;
  if exists (select 1 from group_members m where m.group_id = gid and m.user_id = me) then
    raise exception 'You have already asked to join, been invited to, or joined this group' using errcode = '23505';
  end if;
  has_rules := jsonb_array_length(coalesce(g.rules, '[]'::jsonb)) > 0;
  if has_rules and not coalesce(agreed_rules, false) then
    raise exception 'Please agree to the group’s rules' using errcode = '23514';
  end if;

  if g.policy = 'open' then
    insert into group_members (group_id, user_id, role, status, rules_agreed_at)
      values (gid, me, 'member', 'active', case when has_rules then now() end);
    delete from group_join_declines d where d.group_id = gid and d.user_id = me;
    return 'active';
  end if;

  if answers is null or jsonb_typeof(answers) <> 'array' then answers := '[]'::jsonb; end if;
  qs := coalesce(g.join_questions, '[]'::jsonb);
  n := jsonb_array_length(qs);
  for i in 0 .. n - 1 loop
    q := qs -> i;
    a := btrim(coalesce(answers ->> i, ''));
    if length(a) > 1000 then
      raise exception 'Your answer to "%" is too long — 1000 characters at most', q ->> 'prompt' using errcode = '22001';
    end if;
    if a = '' and coalesce((q ->> 'required')::boolean, false) then
      raise exception 'Please answer: %', q ->> 'prompt' using errcode = '23514';
    end if;
    if a <> '' and q ->> 'type' = 'choice'
       and not exists (select 1 from jsonb_array_elements_text(q -> 'options') o where o = a) then
      raise exception 'Pick one of the listed answers for: %', q ->> 'prompt' using errcode = '23514';
    end if;
    snap := snap || jsonb_build_array(jsonb_build_object('prompt', q ->> 'prompt', 'type', q ->> 'type', 'answer', a));
  end loop;

  insert into group_members (group_id, user_id, role, status, rules_agreed_at)
    values (gid, me, 'member', 'pending', case when has_rules then now() end);
  if n > 0 then
    insert into group_join_answers (group_id, user_id, answers) values (gid, me, snap);
  end if;
  delete from group_join_declines d where d.group_id = gid and d.user_id = me;
  return 'pending';
end $function$;

CREATE OR REPLACE FUNCTION public.decline_group_request(gid uuid, who uuid, message text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare msg text := nullif(btrim(coalesce(message, '')), '');
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if not is_group_manager(gid) then
    raise exception 'Only the group’s organizer or a moderator can decline a request' using errcode = '42501';
  end if;
  if msg is not null and length(msg) > 500 then
    raise exception 'Keep the message to 500 characters' using errcode = '22001';
  end if;
  delete from group_members m where m.group_id = gid and m.user_id = who and m.status = 'pending';
  if not found then
    raise exception 'That request is no longer waiting — it may have been withdrawn or answered' using errcode = 'P0002';
  end if;
  if msg is not null then
    insert into group_join_declines (group_id, user_id, message, declined_by)
      values (gid, who, msg, auth.uid())
      on conflict (group_id, user_id) do update set message = excluded.message, declined_by = excluded.declined_by, declined_at = now();
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.ban_group_member(gid uuid, who uuid, reason text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r text; why text := nullif(btrim(coalesce(reason, '')), '');
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if not is_group_manager(gid) then
    raise exception 'Only the group’s organizer or a moderator can ban someone' using errcode = '42501';
  end if;
  if who is null or who = auth.uid() then
    raise exception 'You can’t ban yourself' using errcode = '22023';
  end if;
  select role into r from group_members where group_id = gid and user_id = who;
  if r = 'owner' then
    raise exception 'The group’s owner can’t be banned' using errcode = '42501';
  end if;
  if r = 'moderator' and not is_group_owner(gid) then
    raise exception 'Only the owner can ban a moderator' using errcode = '42501';
  end if;
  if why is not null and length(why) > 300 then
    raise exception 'Keep the reason to 300 characters' using errcode = '22001';
  end if;
  delete from group_members where group_id = gid and user_id = who;
  insert into group_bans (group_id, user_id, banned_by, reason) values (gid, who, auth.uid(), why)
    on conflict (group_id, user_id) do update set banned_by = excluded.banned_by, reason = excluded.reason, created_at = now();
end $function$;

CREATE OR REPLACE FUNCTION public.unban_group_member(gid uuid, who uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if not is_group_manager(gid) then
    raise exception 'Only the group’s organizer or a moderator can lift a ban' using errcode = '42501';
  end if;
  delete from group_bans where group_id = gid and user_id = who;
  if not found then raise exception 'They aren’t banned from this group' using errcode = 'P0002'; end if;
end $function$;

CREATE OR REPLACE FUNCTION public.check_in_at_route_base(p_route_id text, p_lat double precision, p_lng double precision, p_accuracy_m double precision, p_samples integer, p_fixed_at timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  me        uuid := auth.uid();
  r         record;
  wp        jsonb;
  wtype     text;
  wname     text;
  wlat      double precision;
  wlng      double precision;
  d         double precision;
  best      double precision := null;   -- distance to the nearest anchor that ACCEPTS the fix
  best_kind text := null;
  near      double precision := null;   -- distance to the nearest anchor of any kind
  near_rad  double precision := null;
  near_kind text := null;
  anchors   integer := 0;
  area_rad  double precision;
  th_d      double precision;
  area_th   double precision;
  prev      record;
  secs      double precision;
  n_day     integer;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if me is null then
    raise exception 'sign in to check in' using errcode = '42501';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    return jsonb_build_object('ok', false, 'reason', 'bad_fix');
  end if;
  -- Matches the client's own bar. A fix this vague cannot place a climber at a cliff base.
  if p_accuracy_m is null or p_accuracy_m <= 0 or p_accuracy_m > 50 then
    return jsonb_build_object('ok', false, 'reason', 'accuracy', 'accuracy_m', p_accuracy_m, 'limit_m', 50);
  end if;
  -- A fix taken with no signal may be sent later, from the car. Seven days bounds how stale a
  -- queued check-in may be; a fix from the future is a clock or a forgery.
  if p_fixed_at is null or p_fixed_at > now() + interval '5 minutes' or p_fixed_at < now() - interval '7 days' then
    return jsonb_build_object('ok', false, 'reason', 'stale');
  end if;

  select rt.id, rt.waypoints, a.lat as alat, a.lng as alng, a.area_type, a.coords_approx
    into r
    from routes rt left join areas a on a.id = rt.area_id
   where rt.id = p_route_id;
  if not found then
    raise exception 'no such route' using errcode = 'P0002';
  end if;

  -- Anchor 1: the area's own coordinate.
  if r.alat is not null and r.alng is not null then
    area_rad := case when r.area_type = 'peak' then 5000 else 500 end
              * case when coalesce(r.coords_approx, false) then 4 else 1 end;
    d := base_checkin_dist_m(p_lat, p_lng, r.alat, r.alng);
    anchors := anchors + 1;
    if d <= area_rad and (best is null or d < best) then best := d; best_kind := coalesce(r.area_type, 'crag'); end if;
    if near is null or d - area_rad < near - near_rad then near := d; near_rad := area_rad; near_kind := coalesce(r.area_type, 'crag'); end if;
  end if;

  -- Anchor 2: any waypoint the route itself records as its base or start.
  if jsonb_typeof(r.waypoints) = 'array' then
    for wp in select * from jsonb_array_elements(r.waypoints) loop
      wtype := lower(coalesce(wp->>'type', ''));
      wname := lower(coalesce(wp->>'name', ''));
      if (wp->>'lat') !~ '^-?[0-9]+(\.[0-9]+)?$' or (wp->>'lng') !~ '^-?[0-9]+(\.[0-9]+)?$' then continue; end if;
      wlat := (wp->>'lat')::double precision;
      wlng := (wp->>'lng')::double precision;
      if route_base_wp_type(wtype)
         or wname ~ '(^|[^a-z])(base of|start of|route start|bergschrund)' then
        d := base_checkin_dist_m(p_lat, p_lng, wlat, wlng);
        anchors := anchors + 1;
        if d <= 600 and (best is null or d < best) then best := d; best_kind := 'base pin'; end if;
        if near is null or d - 600 < near - near_rad then near := d; near_rad := 600; near_kind := 'base pin'; end if;
      end if;
    end loop;
  end if;

  if anchors = 0 then
    return jsonb_build_object('ok', false, 'reason', 'no_location');
  end if;
  if best is null then
    return jsonb_build_object('ok', false, 'reason', 'too_far', 'distance_m', round(near), 'radius_m', near_rad, 'anchor', near_kind);
  end if;

  -- Standing at the trailhead is not standing at the base — unless the climb IS roadside, i.e. its
  -- own coordinate is within 600 m of that trailhead.
  if jsonb_typeof(r.waypoints) = 'array' then
    for wp in select * from jsonb_array_elements(r.waypoints) loop
      wtype := lower(coalesce(wp->>'type', ''));
      if wtype not in ('trailhead', 'trailhead/pass') then continue; end if;
      if (wp->>'lat') !~ '^-?[0-9]+(\.[0-9]+)?$' or (wp->>'lng') !~ '^-?[0-9]+(\.[0-9]+)?$' then continue; end if;
      wlat := (wp->>'lat')::double precision;
      wlng := (wp->>'lng')::double precision;
      th_d := base_checkin_dist_m(p_lat, p_lng, wlat, wlng);
      area_th := case when r.alat is null then null else base_checkin_dist_m(r.alat, r.alng, wlat, wlng) end;
      if th_d <= 300 and (area_th is null or area_th > 600) then
        return jsonb_build_object('ok', false, 'reason', 'trailhead', 'distance_m', round(th_d));
      end if;
    end loop;
  end if;

  -- Impossible travel: your previous check-in on another route, and a speed no car keeps up.
  select lat, lng, fixed_at into prev
    from route_base_checkins
   where user_id = me and route_id <> p_route_id
   order by fixed_at desc limit 1;
  if found then
    secs := greatest(abs(extract(epoch from (p_fixed_at - prev.fixed_at))), 60);
    if base_checkin_dist_m(p_lat, p_lng, prev.lat, prev.lng) / secs > 70 then
      return jsonb_build_object('ok', false, 'reason', 'travel');
    end if;
  end if;

  select count(*) into n_day from route_base_checkins where user_id = me and updated_at > now() - interval '1 day';
  if n_day >= 40 then
    return jsonb_build_object('ok', false, 'reason', 'rate');
  end if;

  insert into route_base_checkins (route_id, user_id, lat, lng, accuracy_m, samples, fixed_at)
  values (p_route_id, me, p_lat, p_lng, p_accuracy_m, greatest(coalesce(p_samples, 1), 1), p_fixed_at)
  on conflict (route_id, user_id) do update
     set lat = excluded.lat, lng = excluded.lng, accuracy_m = excluded.accuracy_m,
         samples = excluded.samples, fixed_at = excluded.fixed_at, updated_at = now();

  return jsonb_build_object('ok', true, 'distance_m', round(best), 'anchor', best_kind);
end;
$function$;

CREATE OR REPLACE FUNCTION public.revive_objective(p_route text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_n integer;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in to change your objectives'; end if;
  update objectives set revived_at = now() where user_id = auth.uid() and route_id = p_route;
  get diagnostics v_n = row_count;
  return v_n = 1;
end;
$function$;

-- Saying "I was not there" stays open; it only takes their name off.
CREATE OR REPLACE FUNCTION public.respond_to_log_tag(p_log_id uuid, p_verdict text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare a uuid; tagged uuid[];
begin
  if auth.uid() is not null and p_verdict is distinct from 'denied' and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in to confirm a climb'; end if;
  if p_verdict not in ('confirmed', 'denied') then raise exception 'verdict must be confirmed or denied'; end if;
  select l.user_id, l.partners into a, tagged from climb_logs l where l.id = p_log_id;
  if a is null or not (auth.uid() = any(coalesce(tagged, '{}'))) or not log_tag_eligible(a) then
    raise exception 'you were not tagged on that climb' using errcode = '42501';
  end if;
  insert into climb_log_confirmations(log_id, partner_id, verdict)
       values (p_log_id, auth.uid(), p_verdict)
  on conflict (log_id, partner_id) do update set verdict = excluded.verdict, created_at = now();
  return p_verdict;
end $function$;

-- Hiding a vouch stays open; showing one again does not.
CREATE OR REPLACE FUNCTION public.set_vouch_hidden(p_vouch uuid, p_hidden boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is not null and p_hidden is distinct from true and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  update public.vouches
     set hidden_at = case when p_hidden then coalesce(hidden_at, now()) else null end
   where id = p_vouch and to_id = auth.uid();
  return found;
end $function$;

-- Runs by itself at sign-in, so it answers 0 instead of an error. The invites stay unclaimed until the account is back.
CREATE OR REPLACE FUNCTION public.claim_my_crew_email_invites()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid   uuid := auth.uid();
  v_email text;
  v_n     integer := 0;
begin
  if v_uid is null or not public.is_active_user(v_uid) then
    return 0;
  end if;

  -- Authoritative: the account's own email, not the JWT claim (which can be
  -- absent depending on how the session was minted).
  select lower(email) into v_email from auth.users where id = v_uid and email_confirmed_at is not null;
  if v_email is null or v_email = '' then
    return 0;
  end if;

  insert into public.crew_members (crew_id, user_id, status, note)
  select i.crew_id, v_uid, 'invited', coalesce(i.note, '')
    from public.crew_email_invites i
   where lower(i.email) = v_email
     and i.claimed_by is null
  on conflict (crew_id, user_id) do nothing;

  update public.crew_email_invites
     set claimed_by = v_uid, claimed_at = now()
   where lower(email) = v_email
     and claimed_by is null;

  get diagnostics v_n = row_count;
  return v_n;
end;
$function$;

-- HANDING OVER stays open to a restricted organizer: it is how a crew or a group gets one who can act. The person
-- receiving it must be in good standing. public.is_active_user() answers only about the caller since 0441, so the test here
-- had stopped refusing anyone; the private one answers about anybody.
CREATE OR REPLACE FUNCTION public.crew_hand_over(p_crew uuid, p_to uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_crew public.crews%rowtype;
begin
  if v_uid is null then
    raise exception 'sign in to hand over a crew' using errcode = '42501';
  end if;
  select * into v_crew from public.crews where id = p_crew for update;
  if not found then
    raise exception 'crew not found' using errcode = 'P0002';
  end if;
  if v_crew.created_by is distinct from v_uid then
    raise exception 'only the crew''s organizer can hand it over' using errcode = '42501';
  end if;
  if p_to is null or p_to = v_uid then
    raise exception 'pick another member of the crew' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.crew_members m
    where m.crew_id = p_crew and m.user_id = p_to and m.status = 'confirmed'
  ) then
    raise exception 'only a confirmed member of the crew can become its organizer' using errcode = '22023';
  end if;
  if not private.is_active_user(p_to) then
    raise exception 'that climber cannot organize a crew right now' using errcode = '22023';
  end if;

  update public.crews set created_by = p_to where id = p_crew;
  update public.crew_members set invited_by = p_to where crew_id = p_crew and invited_by = v_uid;
  update public.crew_email_invites set invited_by = p_to where crew_id = p_crew and invited_by = v_uid;
end;
$function$;

CREATE OR REPLACE FUNCTION public.transfer_group_ownership(gid uuid, new_owner uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me uuid := auth.uid();
begin
  if not is_group_owner(gid) then
    raise exception 'Only the group’s owner can hand it over' using errcode = '42501';
  end if;
  if new_owner is null or new_owner = me then
    raise exception 'Pick another member to hand the group to' using errcode = '22023';
  end if;
  if not exists (select 1 from group_members m where m.group_id = gid and m.user_id = new_owner and m.status = 'active') then
    raise exception 'They have to be a member of the group first' using errcode = 'P0002';
  end if;
  if not private.is_active_user(new_owner) then
    raise exception 'That climber can’t run a group right now' using errcode = '22023';
  end if;
  update group_members set role = 'owner' where group_id = gid and user_id = new_owner;
  update group_members set role = 'moderator' where group_id = gid and user_id = me;
end $function$;
