-- "Why are section names High · locked when there's no info? ... most are high and locked, which it
-- shouldn't be." (owner note, 2026-12-17.) Two defects in how the research ledger's lock reaches the
-- confidence chip (0437 mirror → route_field_confidence → _route_field_level_for):
--
--   1. An EXPLICIT row won before the emptiness test, so a mirrored research lock stayed HIGH on a
--      field whose column held nothing (or had since been emptied) — a locked heading over an empty
--      section, which a climber could then only flag. The owner's 0406 rule: "when there's no
--      information they should be able to edit it". A mirror row (set_by NULL, reason 'research:%')
--      now yields to emptiness exactly as the computed level does. A level the owner set by hand
--      (set_by not null) still wins everywhere.
--   2. A lock written from ONE source ('research: single-source', 2,843 of the 5,078 explicit rows)
--      read "High · locked", the same as two agreeing publishers or an official page. One source is
--      on file, not checked: it reads MEDIUM and stays open to a climber's edit. The ledger itself
--      still refuses a batch rewrite of it (that is the ledger's job, not the chip's).
--
-- Same body as 0406 otherwise; the insert guard and the page's map both ask this function.
begin;

create or replace function _route_field_level_for(r routes, p_field text) returns text
language plpgsql stable security definer set search_path = public, pg_temp as $$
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
  if lvl = 'medium' and exists (select 1 from route_flags where route_id = r.id and field = p_field and status = 'open') then
    lvl := 'low';
  end if;
  return lvl;
end;
$$;
revoke all on function _route_field_level_for(routes, text) from public, anon, authenticated;

commit;
