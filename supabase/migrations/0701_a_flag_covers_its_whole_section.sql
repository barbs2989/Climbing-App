-- 0701: a flag covers the whole section it was tapped on.
--
-- Until now a flag named ONE detail, or the whole route. The flag in TECHNICAL STATS sat on the grade, so a climber
-- who saw a wrong rock type or elevation gain filed "Flag Grade". A flag can now name its section as printed on the
-- page ("TECHNICAL STATS") and carry every detail that section shows:
--   section  the heading, null for a flag on one detail or on the whole route
--   fields   the contribution_fields keys the section covers; each one that is medium reads low while the flag is open
-- `field` stays null for a section with no detail of its own, so older flags keep their meaning.
--
-- Safe to run twice. The three-argument call an already-open app makes still works: the new arguments have defaults.

begin;

alter table public.route_flags add column if not exists section text;
alter table public.route_flags add column if not exists fields text[];
alter table public.route_flags drop constraint if exists route_flags_section_check;
alter table public.route_flags add constraint route_flags_section_check check (section is null or char_length(section) between 1 and 80);

-- One open flag per climber per target, and two sections are two targets.
drop index if exists public.route_flags_one_open_per_target;
create unique index route_flags_one_open_per_target
  on public.route_flags (reporter, route_id, coalesce(field, ''), coalesce(section, '')) where status = 'open';

CREATE OR REPLACE FUNCTION public._route_field_level_for(r routes, p_field text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  f      contribution_fields%rowtype;
  v      jsonb;
  explicit text;
  ex_by  uuid;
  ex_why text;
  v_empty boolean;
  lvl    text;
begin
  select level, set_by, reason into explicit, ex_by, ex_why
    from route_field_confidence where route_id = r.id and field = p_field;
  -- The owner's hand-set level always wins.
  if explicit is not null and ex_by is not null then return explicit; end if;

  select * into f from contribution_fields where form_key = p_field;
  if not found then return coalesce(explicit, 'medium'); end if;

  if f.column_name is null then
    v_empty := true;
  else
    v := to_jsonb(r) -> f.column_name;
    v_empty := v is null or v = 'null'::jsonb
      or (jsonb_typeof(v) = 'string' and btrim(v #>> '{}') = '')
      or (jsonb_typeof(v) = 'array'  and jsonb_array_length(v) = 0)
      or (jsonb_typeof(v) = 'object' and v = '{}'::jsonb);
  end if;
  if v_empty and exists (select 1 from contributions c where c.route_id = r.id and c.kind = 'field'
                          and c.field = p_field and c.status = 'approved') then
    v_empty := false;
  end if;
  if v_empty then return 'low'; end if;

  -- A mirrored research lock (0437) or an approval's upsert (0309) on a field that holds something.
  if explicit is not null then
    if ex_why = 'research: single-source' then return 'medium'; end if;
    return explicit;
  end if;

  if p_field in ('name') then return 'high'; end if;
  if p_field in ('discipline', 'rockStyle') then return 'high'; end if;
  if p_field = 'grade' and r.discipline in ('sport', 'trad', 'toprope', 'bouldering', 'ice', 'aid', 'mixed') then
    return 'high';
  end if;
  if r.verif is not null and r.verif ->> 'status' = 'verified' then return 'high'; end if;
  if f.is_gear and r.gear_confidence = 'verified' then return 'high'; end if;

  lvl := 'medium';
  if f.is_gear and r.gear_confidence = 'inferred' then lvl := 'low'; end if;
  if f.is_prose and coalesce(r.auto_generated, false) then lvl := 'low'; end if;
  if lvl = 'medium' and exists (select 1 from route_flags where route_id = r.id and (field = p_field or p_field = any(fields)) and status = 'open') then
    lvl := 'low';
  end if;
  return lvl;
end;
$function$;
revoke all on function public._route_field_level_for(routes, text) from public, anon, authenticated;

-- Dropped, not replaced: a second overload would make the three-argument call ambiguous.
drop function if exists public.file_route_flag(text, text, text);
CREATE OR REPLACE FUNCTION public.file_route_flag(p_route_id text, p_field text, p_note text, p_section text DEFAULT NULL::text, p_fields text[] DEFAULT NULL::text[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  v_id uuid;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_section text := left(nullif(btrim(coalesce(p_section, '')), ''), 80);
  v_fields text[];
begin
  if uid is null then raise exception 'sign in to flag route information' using errcode = '42501'; end if;
  if not is_active_user(uid) or not can_flag(uid) then raise exception 'Your account cannot flag route information right now.' using errcode = '42501'; end if;
  if v_note is null or char_length(v_note) < 5 then raise exception 'Say what looks wrong (at least 5 characters).'; end if;  -- 0530
  if not exists (select 1 from routes where id = p_route_id) then raise exception 'no route with id %', p_route_id; end if;
  if p_field is not null and not exists (select 1 from contribution_fields where form_key = p_field) then
    raise exception 'unknown field: %', p_field;
  end if;
  -- 0701: a section flag names its section and carries the details the section shows. Only known details are kept.
  if v_section is not null then
    select array_agg(form_key order by form_key) into v_fields from contribution_fields where form_key = any(p_fields);
  end if;
  if not is_admin(uid) and (select count(*) from route_flags where reporter = uid and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'You’ve flagged a lot today — try again tomorrow.';
  end if;
  insert into route_flags (route_id, field, note, reporter, section, fields)
  values (p_route_id, p_field, left(v_note, 1000), uid, v_section, v_fields)
  on conflict (reporter, route_id, coalesce(field, ''), coalesce(section, '')) where status = 'open'
  do update set note = excluded.note, fields = excluded.fields, created_at = now()
  returning id into v_id;
  return v_id;
end;
$function$;
revoke all on function public.file_route_flag(text, text, text, text, text[]) from public, anon;
grant execute on function public.file_route_flag(text, text, text, text, text[]) to authenticated;

CREATE OR REPLACE FUNCTION public.resolve_route_flag(p_id uuid, p_status text, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  f   route_flags%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not can_review(uid) then raise exception 'only ClimbMatch Safety can resolve a flag' using errcode = '42501'; end if;  -- 0530: a reviewer too
  if p_status not in ('fixed', 'dismissed') then raise exception 'unknown status: %', p_status; end if;
  select * into f from route_flags where id = p_id and status = 'open' for update;
  if not found then raise exception 'that flag is not open' using errcode = 'P0002'; end if;
  update route_flags set status = p_status, resolved_at = now(), resolved_by = uid, resolution_note = v_note where id = p_id;
  insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
  values (uid, case p_status when 'fixed' then 'flag_fixed' else 'flag_dismissed' end, 'route_flag', p_id::text, f.reporter,
          f.route_id || '/' || coalesce(f.section, f.field, '*') || coalesce(': ' || v_note, ''));
  perform _notify(f.reporter, 'flag_resolved',
    case p_status when 'fixed' then 'Thanks — the route page was fixed' else 'Your flag was reviewed' end,
    'On ' || coalesce((select name from routes where id = f.route_id), 'a route') ||
    case when f.section is not null then ' (' || f.section || ')' when f.field is not null then ' (' || coalesce((select label from contribution_fields where form_key = f.field), f.field) || ')' else '' end ||
    case p_status when 'fixed' then ': fixed.' else ': no change was needed.' end || coalesce(' ' || v_note, ''),
    jsonb_build_object('route', f.route_id, 'field', f.field, 'flag', f.id));
end;
$function$;
revoke all on function public.resolve_route_flag(uuid, text, text) from public, anon;
grant execute on function public.resolve_route_flag(uuid, text, text) to authenticated;

commit;
