-- 0623: an approved ROUTE edit is written into its routes column, as an approved AREA edit already is.
--
-- The bug (verified 2026-12-02): approve_field_contribution (latest body 0536) marks the edit approved, locks the
-- field High, writes moderation_actions and notifies, and writes NO routes column. Only `grade` was written back,
-- by apply_agreed_grade (0309), and its allowed-scale CASE had no alpine or mountaineering entry, so on the
-- disciplines most edited the grade was skipped too. The route page looked right only because the browser
-- overlays approved contributions (ClimbMatch.jsx routeForDetail); every reader of the stored column -- the
-- area lists and their thin row (lib/db-catalog.js fetchAreaRoutes, RouteRow), the Route finder, search, the
-- summit briefing, a state downloaded for offline use -- kept the old value. Area edits never had this bug:
-- apply_approved_area_field (0319/0536) writes the areas column from a trigger.
--
-- 1. _route_field_column(field): the routes column an approved edit of this field is WRITTEN to, or null for a
--    field that stays overlay-only. The column comes from contribution_fields; the allow-list is here.
-- 2. _route_field_to_column(field, value): the edit's value in the column's own shape and units, the same
--    conversion the page's overlay applies (ClimbMatch.jsx CONV), or null when it cannot be stored safely.
--    JSON null means "clear the column" (an approved removal).
-- 3. _write_route_column(route, column, value): one typed write through jsonb_populate_record. A value the
--    column refuses (a CHECK, the 0216 duplicate-name trigger, a type) is skipped with a WARNING, never raised:
--    the approval stands in the ledger and the page still overlays it, exactly as the area applier behaves.
-- 4. apply_approved_route_field(route, field): writes the latest approved value (owner's adjusted value first),
--    fired by trg_contribution_applies_approved_route_field after a status change to 'approved'.
-- 5. contributions.prior_column + trg_capture_prior_value: the COLUMN's own value just before an approval wrote
--    it (prior_value keeps the page value, units of the form, for the desk). When the column already holds an
--    earlier approval's write, that approval's prior_column is carried forward, so taking every approval back
--    returns the column to what it held before the first one.
-- 6. withdraw_approval: a written field is re-applied from what is still approved, or put back to prior_column
--    when nothing approved is left -- only while the column still holds what this approval wrote, so a later
--    write by anyone else is never undone. 0536's body with that branch added.
-- 7. apply_agreed_grade: alpine and mountaineering get their scales (lib/grade.js gradeSystemForDiscipline:
--    alpine is YDS, mountaineering is Class) -- alpine also takes Class, WI, M and aid, the headline scales its
--    rows carry. A snow step ("Mod. Snow") on alpine / mountaineering writes the text; 0246 fills snow_grade_num
--    and 0555 re-reads a Class row's grade_num. 0309's body otherwise.
--
-- OVERLAY-ONLY, deliberately (the page keeps showing them through the overlay; the column is unchanged):
--   grade              its own path, apply_agreed_grade (item 7), which also writes grade_system / grade_num.
--   discipline, rockStyle   a discipline is locked (0406) and drives disciplines[], the grade scale and 0280/0366.
--   rack, gear, rackItems, draws, screws   the counted rack: the edit sheet sends rows inside `rack`
--                      (rackEditValue) and counts as separate fields the overlay merges into rack_items.
--   ropeLen            a pick-two of labels ("60 m"), not the column's one integer.
--   variations         the column holds objects with detail; the sheet edits names only.
--   style              no form offers it (2026-11-05); legacy rows only.
--   road, access       partial objects the overlay MERGES into the stored object.
--   timing, approachLogistics, climate, seasonalHazards, crowds, partnerRequirements, seasonalGuidance,
--   emergency          structured objects built by per-type editors; no SQL twin of their shapes.
--   waypoints, pitchDetail, rappelDetail, bivy, approachVariants, climbingRoute   structured lists the client
--                      normalises (normalizeWaypoints, pitch prose) and the research ledger pins (0437).
--   itinerary          day by day or nothing (lib/itineraryShape.js is the one checker; check:itinerary-shape).
--   gpxPts             a recorded track only, with elev_pts beside it (lib/db-route-row.js recordedTrackPts).
--   condWindow, permitUrl, topo   no routes column.
--
-- Not backfilled here: approvals made before 0623 stay overlay-only until a throttled, owner-approved run
-- re-applies them (one apply_approved_route_field call per route and field).

begin;

-- ── 1. which fields are written, and where ──
create or replace function public._route_field_column(p_field text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select cf.column_name
    from contribution_fields cf
   where cf.form_key = p_field
     and cf.column_name is not null
     and p_field in (
       -- text
       'name','fa','ffa','fwa','rock','aspect','season','protRating','aidGrade','ropeType','ropeNote','ascender',
       'landing','startType','location','anchor','fixedGear','rockQuality','wet','crux','rockGrade','iceGrade',
       'face','alpineGrade','commit','rap','rappelCountNote','outingShape','permit','comms','approach',
       'descentText','overview','beta','bestSeason','sun','glacierTravel','snowInSeason','snowFreeFrom',
       -- numbers
       'pitchCount','angle','pads','bolts','alpineDraws','highPointFt','length','gain','loss','dist',
       -- lists
       'haz','objHaz','altNames','whatToBring','watchOut','proTips','extraFacts');
$$;
revoke all on function public._route_field_column(text) from public, anon, authenticated;

-- ── 2. the value in the column's shape ──
create or replace function public._route_field_to_column(p_field text, raw jsonb) returns jsonb
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  txt text; n numeric; arr jsonb;
begin
  if raw is null then return null; end if;

  if p_field in ('name','fa','ffa','fwa','rock','aspect','season','protRating','aidGrade','ropeType','ropeNote',
                 'ascender','landing','startType','location','anchor','fixedGear','rockQuality','wet','crux',
                 'rockGrade','iceGrade','face','alpineGrade','commit','rap','rappelCountNote','outingShape',
                 'permit','comms','approach','descentText','overview','beta','bestSeason','sun',
                 'glacierTravel','snowInSeason','snowFreeFrom') then
    if jsonb_typeof(raw) = 'null' then txt := '';
    elsif jsonb_typeof(raw) = 'string' then txt := btrim(raw #>> '{}');
    else return null; end if;                                  -- an object or a list is not this column's text
    if txt = '' then
      if p_field = 'name' then return null; end if;            -- a route always has a name
      return 'null'::jsonb;
    end if;
    return to_jsonb(txt);
  end if;

  if p_field in ('pitchCount','angle','pads','bolts','alpineDraws','highPointFt','length','gain','loss','dist') then
    if jsonb_typeof(raw) = 'null' or (jsonb_typeof(raw) = 'string' and btrim(raw #>> '{}') = '') then
      return 'null'::jsonb;
    end if;
    n := _jnum(raw);
    if n is null then return null; end if;
    -- An adjusted value at approval (p_value) is not range-checked the way a climber's is, and ::int on a
    -- huge number aborted the approval with "integer out of range". Say what is wrong instead.
    if abs(n) > 100000000 then
      raise exception 'That number is too large for this field.' using errcode = 'P0001';
    end if;
    -- The edit sheet sends canonical units (SuggestFix CANON): length and high point in FEET, gain and loss in
    -- METRES, distance in km. The columns are length_m, gain_ft, loss_ft, dist_km.
    return case p_field
      when 'length' then to_jsonb(round(n * 0.3048)::int)
      when 'gain'   then to_jsonb(round(n * 3.28084)::int)
      when 'loss'   then to_jsonb(round(n * 3.28084)::int)
      when 'dist'   then to_jsonb(round(n, 3))
      else to_jsonb(round(n)::int) end;
  end if;

  if p_field in ('haz','objHaz','altNames') then
    -- comma lists (CONV.haz / objHaz / altNames); an array the sheet already split passes through
    if jsonb_typeof(raw) = 'array' then
      if exists (select 1 from jsonb_array_elements(raw) e where jsonb_typeof(e) <> 'string') then return null; end if;
      select coalesce(jsonb_agg(btrim(e #>> '{}') order by o), '[]'::jsonb) into arr
        from jsonb_array_elements(raw) with ordinality x(e, o) where btrim(e #>> '{}') <> '';
    elsif jsonb_typeof(raw) in ('string','null') then
      select coalesce(jsonb_agg(btrim(s) order by o), '[]'::jsonb) into arr
        from regexp_split_to_table(coalesce(raw #>> '{}', ''), ',\s*') with ordinality x(s, o) where btrim(s) <> '';
    else return null; end if;
    return case when jsonb_array_length(arr) = 0 then 'null'::jsonb else arr end;
  end if;

  if p_field in ('whatToBring','watchOut','proTips') then
    -- one per line (CONV.whatToBring / watchOut / proTips); a line of punctuation alone is dropped
    if jsonb_typeof(raw) = 'array' then
      if exists (select 1 from jsonb_array_elements(raw) e where jsonb_typeof(e) <> 'string') then return null; end if;
      arr := raw;
    elsif jsonb_typeof(raw) in ('string','null') then
      select coalesce(jsonb_agg(btrim(s) order by o), '[]'::jsonb) into arr
        from regexp_split_to_table(coalesce(raw #>> '{}', ''), '\n+') with ordinality x(s, o)
       where (p_field = 'proTips' and btrim(s) <> '')
          or (p_field <> 'proTips' and regexp_replace(s, '[;,.\s—–-]', '', 'g') <> '');
    else return null; end if;
    return case when jsonb_array_length(arr) = 0 then 'null'::jsonb else arr end;
  end if;

  if p_field = 'extraFacts' then
    -- "Label: value" one per line (CONV.extraFacts, 0461): split at the first colon, 60 / 300 characters, 20 rows
    if jsonb_typeof(raw) = 'array' then arr := raw;
    elsif jsonb_typeof(raw) in ('string','null') then
      select coalesce(jsonb_agg(jsonb_build_object('label', l, 'value', v) order by o), '[]'::jsonb) into arr
        from (select o, left(btrim(split_part(s, ':', 1)), 60) as l,
                     left(btrim(substr(s, strpos(s, ':') + 1)), 300) as v
                from regexp_split_to_table(coalesce(raw #>> '{}', ''), '\n+') with ordinality x(s, o)
               where strpos(s, ':') > 0) y
       where l <> '' and v <> '';
      if jsonb_array_length(arr) > 20 then
        select jsonb_agg(e order by i) into arr from jsonb_array_elements(arr) with ordinality z(e, i) where i <= 20;
      end if;
    else return null; end if;
    return case when jsonb_array_length(arr) = 0 then 'null'::jsonb else arr end;
  end if;

  return null;
end;
$$;
revoke all on function public._route_field_to_column(text, jsonb) from public, anon, authenticated;

-- The column's stored value as JSON ('null' for an empty one), the same form _route_field_to_column returns.
create or replace function public._route_column_value(p_route_id text, p_col text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(to_jsonb(r) -> p_col, 'null'::jsonb) from routes r where r.id = p_route_id;
$$;
revoke all on function public._route_column_value(text, text) from public, anon, authenticated;

-- ── 3. one typed write ──
create or replace function public._write_route_column(p_route_id text, p_col text, p_val jsonb) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_col is null or p_val is null then return false; end if;
  if not exists (select 1 from pg_attribute
                  where attrelid = 'public.routes'::regclass and attname = p_col and attnum > 0 and not attisdropped) then
    return false;
  end if;
  execute format(
    'update public.routes set %1$I = (jsonb_populate_record(null::public.routes, $1)).%1$I
      where id = $2 and %1$I is distinct from (jsonb_populate_record(null::public.routes, $1)).%1$I', p_col)
    using jsonb_build_object(p_col, p_val), p_route_id;
  return true;
exception when others then
  raise warning 'route % column % was not written (%): the approval stands and the page overlays it', p_route_id, p_col, sqlerrm;
  return false;
end;
$$;
revoke all on function public._write_route_column(text, text, jsonb) from public, anon, authenticated;

-- ── 4. the applier ──
create or replace function public.apply_approved_route_field(p_route_id text, p_field text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare col text; raw jsonb; val jsonb;
begin
  col := _route_field_column(p_field);
  if col is null then return; end if;
  -- The LATEST approved value the column ACCEPTS. Walking past one the column refuses (a CHECK) keeps one
  -- answer for one set of standing approvals, whatever order they were made and taken back in.
  for raw in
    select coalesce(c.applied_value, c.value)
      from contributions c
     where c.route_id = p_route_id and c.kind = 'field' and c.field = p_field and c.status = 'approved'
     order by c.reviewed_at desc nulls last, c.created_at desc
  loop
    val := _route_field_to_column(p_field, raw);
    continue when val is null;
    perform _write_route_column(p_route_id, col, val);
    exit when _route_column_value(p_route_id, col) is not distinct from val;
  end loop;
end;
$$;
revoke all on function public.apply_approved_route_field(text, text) from public, anon, authenticated;

create or replace function public.trg_apply_approved_route_field()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.kind = 'field' and new.route_id is not null and new.field is not null then
    perform apply_approved_route_field(new.route_id, new.field);
  end if;
  return new;
end;
$$;
revoke all on function public.trg_apply_approved_route_field() from public, anon, authenticated;
drop trigger if exists trg_contribution_applies_approved_route_field on public.contributions;
create trigger trg_contribution_applies_approved_route_field
  after update of status on public.contributions
  for each row when (new.status = 'approved') execute function public.trg_apply_approved_route_field();

-- ── 5. the column's value before the approval ──
alter table public.contributions add column if not exists prior_column jsonb;
comment on column public.contributions.prior_column is
  'The routes column''s own stored value just before this edit was approved and written to it (0623), as {"v": value}, so withdraw_approval can put the column back. Carried forward from the previous approval when the column held that approval''s write. Null for fields that are not written back and for approvals made before 0623.';

-- prior_column is the database's to set, at approval: a value sent with the insert is dropped, so "null"
-- keeps meaning "approved before 0623" (guard_contribution_status nulls prior_value the same way).
create or replace function public.trg_prior_column_is_not_the_senders() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  new.prior_column := null;
  return new;
end $$;
revoke all on function public.trg_prior_column_is_not_the_senders() from public, anon, authenticated;
drop trigger if exists trg_contribution_prior_column_unset on public.contributions;
create trigger trg_contribution_prior_column_unset before insert on public.contributions
  for each row execute function public.trg_prior_column_is_not_the_senders();

create or replace function public.trg_capture_prior_value() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare col text; cur jsonb; lp jsonb; lraw jsonb;
begin
  if new.kind = 'field' and old.status = 'pending' and new.status = 'approved' and new.field is not null then
    if new.route_id is not null then
      new.prior_value := jsonb_build_object('v', route_field_page_value(new.route_id, new.field));
      -- 0623: the column a written field lands in, as it is now. The GRADE is kept the same way (its
      -- column is written by apply_agreed_grade): prior_value is the PAGE's value, which is the previous
      -- approval's, so two grade approvals taken back older-first used to leave the withdrawn older grade
      -- in the column. prior_column carries the column's own original forward instead.
      col := case when new.field = 'grade' then 'grade' else _route_field_column(new.field) end;
      if col is not null then
        cur := _route_column_value(new.route_id, col);
        -- The column's ORIGINAL value is the one the OLDEST approval still standing recorded, and it is
        -- carried forward while the column holds ANY standing approval's write. (Carried from the latest
        -- approval only, an approval the column refused in the middle of a stack broke the chain, and the
        -- next one recorded an earlier approval's value as "the original".)
        select c.prior_column into lp
          from contributions c
         where c.id <> new.id and c.route_id = new.route_id and c.kind = 'field' and c.field = new.field
           and c.status = 'approved' and c.prior_column is not null
         order by c.reviewed_at asc nulls first, c.created_at asc
         limit 1;
        if lp is not null and exists (
             select 1 from contributions c
              where c.id <> new.id and c.route_id = new.route_id and c.kind = 'field' and c.field = new.field
                and c.status = 'approved'
                and (case when new.field = 'grade' then coalesce(c.applied_value, c.value)
                          else _route_field_to_column(new.field, coalesce(c.applied_value, c.value)) end) is not distinct from cur) then
          new.prior_column := lp;                              -- the column holds a standing approval's write
        else
          new.prior_column := jsonb_build_object('v', cur);
        end if;
      end if;
    elsif new.area_id is not null then
      new.prior_value := jsonb_build_object('v', _area_field_value(new.area_id, new.field));
    end if;
  end if;
  return new;
end $$;
revoke all on function public.trg_capture_prior_value() from public, anon, authenticated;

-- ── 6. taking an approval back restores the column ──
create or replace function public.withdraw_approval(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  c contributions%rowtype;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  is_area boolean;
  left_approved boolean;
  prior jsonb;
  conv record;
  place text; flabel text;
  col text;
  rr record; v jsonb; wrote boolean;
begin
  if not can_review(uid) then raise exception 'only ClimbMatch can take back an approval' using errcode = '42501'; end if;
  if v_reason is null or char_length(v_reason) < 10 then
    raise exception 'give the reason the climber will be shown (at least 10 characters)';
  end if;
  select * into c from contributions where id = p_id for update;
  if not found then raise exception 'no contribution with id %', p_id; end if;
  if c.kind <> 'field' or c.field is null then raise exception 'only a field edit can be taken back (this is %)', c.kind; end if;
  if c.status <> 'approved' then raise exception 'contribution % is %, not approved', p_id, c.status; end if;
  is_area := c.area_id is not null and c.route_id is null;

  select exists (select 1 from contributions x
                  where x.id <> c.id and x.kind = 'field' and x.status = 'approved' and x.field = c.field
                    and x.route_id is not distinct from c.route_id and x.area_id is not distinct from c.area_id)
    into left_approved;

  -- Fields written to their table need the earlier value when nothing approved is left to fall back on.
  if not left_approved and (is_area or c.field = 'grade') and c.prior_value is null then
    raise exception 'This approval was made before ClimbMatch kept the earlier value, so it can''t be undone automatically. Use Edit value to set the right one.';
  end if;

  update contributions
     set status = 'rejected', reviewed_by = uid, reviewed_at = now(),
         review_note = left('Approval taken back: ' || v_reason, 2000)
   where id = c.id;

  -- An approval made before 0623 recorded no column value. If one is still standing it is about to be
  -- written into the column for the first time (re-applied below), so hand it the original this approval
  -- recorded: otherwise taking THAT one back later could not put the column back.
  if not is_area and c.prior_column is not null then
    update contributions x set prior_column = c.prior_column
     where x.id <> c.id and x.route_id = c.route_id and x.kind = 'field' and x.field = c.field
       and x.status = 'approved' and x.prior_column is null;
  end if;

  if is_area then
    if left_approved then
      perform apply_approved_area_field(c.area_id, c.field);
    else
      prior := c.prior_value -> 'v';
      update areas set
        blurb         = case when c.field = 'blurb'         then prior #>> '{}' else blurb end,
        approach      = case when c.field = 'approach'      then prior #>> '{}' else approach end,
        approach_min  = case when c.field = 'approach_min'  then (prior #>> '{}')::int else approach_min end,
        parking_note  = case when c.field = 'parking_note'  then prior #>> '{}' else parking_note end,
        rock          = case when c.field = 'rock'          then prior #>> '{}' else rock end,
        aspect        = case when c.field = 'aspect'        then prior #>> '{}' else aspect end,
        elevation_ft  = case when c.field = 'elevation_ft'  then (prior #>> '{}')::int else elevation_ft end,
        season_months = case when c.field = 'season_months' then
                          (select array_agg((x #>> '{}')::smallint order by (x #>> '{}')::smallint) from jsonb_array_elements(coalesce(prior, '[]'::jsonb)) x)
                        else season_months end,
        parking_lat   = case when c.field = 'parking_pin' then (prior ->> 'lat')::double precision else parking_lat end,
        parking_lng   = case when c.field = 'parking_pin' then (prior ->> 'lng')::double precision else parking_lng end,
        parking_name  = case when c.field = 'parking_pin' then prior ->> 'name' else parking_name end
      where id = c.area_id;
    end if;
  else
    if c.field = 'grade' then
      if left_approved then
        perform apply_agreed_grade(c.route_id);
        -- The grade left standing may be one its scale REFUSED (V3 on a sport route): then nothing was
        -- written and the column still holds the grade being taken back. Put the original back.
        if c.prior_column is not null
           and (select btrim(r.grade) from routes r where r.id = c.route_id) is not distinct from btrim(coalesce(c.applied_value, c.value) #>> '{}')
           and (select btrim(coalesce(x.applied_value, x.value) #>> '{}') from contributions x
                 where x.route_id = c.route_id and x.kind = 'field' and x.field = 'grade' and x.status = 'approved'
                 order by x.reviewed_at desc nulls last, x.created_at desc limit 1)
               is distinct from (select btrim(r.grade) from routes r where r.id = c.route_id) then
          prior := c.prior_column -> 'v';
          if jsonb_typeof(prior) = 'string' then
            select * into conv from picker_grade_num(prior #>> '{}');
            update routes set grade = prior #>> '{}',
                   grade_system = coalesce(conv.sys, grade_system), grade_num = coalesce(conv.num, grade_num)
             where id = c.route_id;
          else
            update routes set grade = null, grade_num = null where id = c.route_id;
          end if;
        end if;
      else
        -- The column's own earlier value when this approval recorded one (0623), else the page's (0530).
        prior := case when c.prior_column is not null then c.prior_column -> 'v' else c.prior_value -> 'v' end;
        if jsonb_typeof(prior) = 'string' then
          select * into conv from picker_grade_num(prior #>> '{}');
          update routes set grade = prior #>> '{}',
                 grade_system = coalesce(conv.sys, grade_system), grade_num = coalesce(conv.num, grade_num)
           where id = c.route_id;
        elsif c.prior_column is not null and (prior is null or jsonb_typeof(prior) = 'null') then
          -- the route had NO grade before this approval: taking it back leaves none
          update routes set grade = null, grade_num = null where id = c.route_id;
        end if;
      end if;
    end if;
    -- 0623: a field written to its routes column follows the approvals too. With an approved edit left, that
    -- edit is written; with none, the column goes back to what it held before -- only while it still holds
    -- what this approval wrote, so a later write by someone else is not undone. An approval made before 0623
    -- (no prior_column) never wrote the column, so there is nothing to put back.
    col := _route_field_column(c.field);
    if col is not null then
      if left_approved then
        -- The column takes the LATEST standing approval it ACCEPTS. The latest of all may be one the
        -- column refused (a CHECK): at its approval the column kept the approval before it, so it does
        -- here too. Only when the column accepts none of them does it go back to its original, and only
        -- while it still holds the value being taken back.
        wrote := false;
        for rr in select coalesce(y.applied_value, y.value) as raw from contributions y
                  where y.route_id = c.route_id and y.kind = 'field' and y.field = c.field and y.status = 'approved'
                  order by y.reviewed_at desc nulls last, y.created_at desc loop
          v := _route_field_to_column(c.field, rr.raw);
          continue when v is null;
          perform _write_route_column(c.route_id, col, v);
          if _route_column_value(c.route_id, col) is not distinct from v then wrote := true; exit; end if;
        end loop;
        if not wrote and c.prior_column is not null
           and _route_column_value(c.route_id, col) is not distinct from _route_field_to_column(c.field, coalesce(c.applied_value, c.value)) then
          perform _write_route_column(c.route_id, col, coalesce(c.prior_column -> 'v', 'null'::jsonb));
        end if;
      elsif c.prior_column is not null
            and _route_column_value(c.route_id, col) is not distinct from _route_field_to_column(c.field, coalesce(c.applied_value, c.value)) then
        perform _write_route_column(c.route_id, col, coalesce(c.prior_column -> 'v', 'null'::jsonb));
      end if;
    end if;
    -- The page overlays the latest approved edit, else the column. Drop the lock the approval set when no
    -- approved edit of this field is left.
    if not left_approved then
      delete from route_field_confidence
       where route_id = c.route_id and field = c.field and reason = 'Approved by ClimbMatch';
    end if;
    -- The research ledger follows, LAST: it has to see the column as this function left it (a trigger on
    -- the status change ran before the column was put back, and guessed). The function is 0624's; called
    -- by name so this file stands without it.
    if to_regprocedure('public._ledger_after_withdrawal(uuid)') is not null then
      execute 'select public._ledger_after_withdrawal($1)' using c.id;
    end if;
  end if;

  insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
  values (uid, 'withdraw_approval', 'contribution', c.id::text, _contributor_uuid(c.contributor),
          coalesce(c.route_id, c.area_id, '') || '/' || c.field || ': ' || v_reason);

  place  := case when is_area then coalesce((select name from areas where id = c.area_id), 'an area')
                 else coalesce((select name from routes where id = c.route_id), 'a route') end;
  flabel := case when is_area then area_field_label(c.field)
                 else coalesce((select label from contribution_fields where form_key = c.field), c.field) end;
  perform _notify(_contributor_uuid(c.contributor), 'contribution_withdrawn', 'An edit of yours was taken back',
    'Your edit to ' || flabel || ' on ' || place || ' was taken off the page after another look. This is not a strike. Reason: ' || v_reason,
    case when is_area then jsonb_build_object('area', c.area_id, 'field', c.field, 'contribution', c.id)
         else jsonb_build_object('route', c.route_id, 'field', c.field, 'contribution', c.id) end);
end;
$$;
revoke all on function public.withdraw_approval(uuid, text) from public, anon;
grant execute on function public.withdraw_approval(uuid, text) to authenticated;

-- ── 7. the grade reaches alpine and mountaineering ──
create or replace function public.apply_agreed_grade(p_route_id text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r record; raw text; conv record; allowed text[];
begin
  select id, discipline, grade into r from routes where id = p_route_id;
  if not found then return; end if;

  allowed := case r.discipline
    when 'sport' then array['yds'] when 'trad' then array['yds'] when 'toprope' then array['yds']
    when 'bouldering' then array['v'] when 'ice' then array['wi', 'yds']
    when 'mixed' then array['m', 'yds'] when 'aid' then array['aid', 'yds']
    when 'scrambling' then array['class'] when 'hiking' then array['class']
    -- 0623: the two disciplines whose grades were never written back
    when 'alpine' then array['yds', 'class', 'wi', 'm', 'aid']
    when 'mountaineering' then array['class']
    else array[]::text[] end;
  if cardinality(allowed) = 0 then return; end if;

  -- The most recently APPROVED grade THIS DISCIPLINE'S SCALE ACCEPTS, as the owner approved it. Walking
  -- past a refused one (V3 on a sport route) keeps one answer for one set of standing approvals: reading
  -- the latest alone, the column depended on the order approvals had been made and taken back in.
  for raw in
    select btrim(coalesce(c.applied_value, c.value) #>> '{}')
      from contributions c
     where c.route_id = p_route_id and c.kind = 'field' and c.field = 'grade' and c.status = 'approved'
       and jsonb_typeof(coalesce(c.applied_value, c.value)) = 'string'
     order by c.reviewed_at desc nulls last, c.created_at desc
  loop
    continue when raw is null or raw = '';
    if r.grade is not distinct from raw then return; end if;

    select * into conv from picker_grade_num(raw);
    if conv.sys is null and r.discipline in ('alpine', 'mountaineering') and snow_grade_step(raw) is not null then
      -- 0623: a snow step has no picker number; the text is the grade, 0246 fills snow_grade_num, and on a Class
      -- row 0555 re-reads grade_num from the new text (none, for a snow step alone).
      update routes set grade = raw where id = p_route_id;
      return;
    end if;
    continue when conv.sys is null or conv.num is null or not (conv.sys = any (allowed));

    update routes set
      grade = raw, grade_system = conv.sys, grade_num = conv.num,
      ice_grade_num   = case when conv.sys = 'wi'  then conv.num else ice_grade_num end,
      mixed_grade_num = case when conv.sys = 'm'   then conv.num else mixed_grade_num end,
      aid_grade_num   = case when conv.sys = 'aid' then conv.num else aid_grade_num end
    where id = p_route_id;
    return;
  end loop;
end;
$$;
revoke all on function public.apply_agreed_grade(text) from public, anon, authenticated;

commit;

-- Confirm (each on its own):
--   select public._route_field_to_column('gain', '1000'::jsonb);            -- 3281
--   select public._route_field_to_column('haz', '"Rockfall, Loose rock"');  -- ["Rockfall", "Loose rock"]
--   select tgname from pg_trigger where tgname = 'trg_contribution_applies_approved_route_field';
