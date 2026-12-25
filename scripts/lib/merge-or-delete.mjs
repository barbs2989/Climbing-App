// THE ONE WAY TO MERGE OR DELETE A CLIMB OR AN AREA (item 9 of the 2026-12-23 cleanup review).
//
// Deleting a climb or an area takes 20-odd kinds of row with it (star ratings, saved areas, check-ins,
// submitted photos), and nothing in the database refuses. Every job used to type its own list of tables to
// check first, as they stood that day; most lists left out star ratings. So nothing here is a list:
//
//   * WHAT POINTS AT A ROW is asked of the database: every foreign key, plus every column NAMED like a
//     reference (route_id, trip_area_id, route_ids[] …), because climb_logs, objectives, crews, vouches and
//     user_lists point at climbs with no foreign key at all.
//   * WHICH COLUMNS TO CARRY OVER is asked too, so a column added tomorrow is carried tomorrow.
//
// Each step is ONE transaction. If any row still points at what would be deleted, the step raises SKIP and
// nothing of it is written: a climber's row is never cascaded away.
//
// Used by scripts/pipeline/merge-or-delete.mjs (the command) and proved by check:merge-or-delete.
//
// WHAT IT CANNOT SEE: an id inside a JSON value or a link in somebody's text.

export const KINDS = {
  route: {
    table: "routes", refName: "route", parent: "area_id",
    // never filled from the twin: identity, place, and the grade (kept by the higher-grade rule below)
    keep: ["id", "area_id", "name", "name_search", "sort_order", "grade", "grade_num", "grade_system"],
    groups: [], derived: [], soft: [], holds: [],
  },
  area: {
    table: "areas", refName: "area", parent: "parent_id",
    // identity and place, and what triggers work out from the climbs below
    keep: ["id", "parent_id", "name", "name_search", "path", "area_type", "region", "route_count", "dominant_discipline", "disciplines", "is_grouping"],
    // columns that are ONE fact between them travel together, led by the first
    groups: [["lat", "lng", "coords_approx"], ["parking_lat", "parking_lng", "parking_name"], ["rock", "rock_basis"], ["elevation_ft", "elevation"],
      ["walkin_gpx", "walkin_kind", "walkin_submission_id"]],
    // counts the triggers keep per area: they go with the area and are nobody's
    derived: ["area_route_rollup", "area_subtree_rollup"],
    // points at an area by id, but neither a foreign key nor its name says so (0003)
    soft: ["areas.parent_peak"],
    // what an area HOLDS, which a merge moves to the keeper: [plan field, table, column]
    holds: [["climbs", "routes", "area_id"], ["subAreas", "areas", "parent_id"]],
  },
};

const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const list = (a) => a.length ? a.map(q).join(", ") : "''";

/** Problems with one step of a plan, as sentences; [] when it may run. */
export function stepErrors(s) {
  const out = [];
  if (!s || typeof s !== "object") return ["not an object"];
  if (!KINDS[s.kind]) out.push(`kind must be route or area, not ${JSON.stringify(s.kind)}`);
  const need = s.op === "merge" ? ["keep", "keepName", "keepIn", "drop", "dropName", "dropIn"] : s.op === "delete" ? ["drop", "dropName", "dropIn"] : null;
  if (!need) return [...out, `op must be merge or delete, not ${JSON.stringify(s.op)}`];
  for (const k of need) if (typeof s[k] !== "string" || !s[k].trim()) out.push(`${k} is missing`);
  if (s.op === "merge" && s.keep === s.drop) out.push("keep and drop are the same row");
  if (typeof s.why !== "string" || s.why.trim().length < 10) out.push("why is missing: say what was read that settled it");
  if (s.op === "delete" && s.moveRefs) out.push("a delete has nowhere to move rows to");
  for (const k of ["climbs", "subAreas"]) if (s[k] != null && !(s.kind === "area" && s.op === "merge" && Number.isInteger(s[k]) && s[k] >= 0)) out.push(`${k} is a count, for an area merge only`);
  return out;
}

/** Problems with the plan as a whole: a row dropped twice, or kept after it was dropped. */
export function planErrors(plan) {
  if (!Array.isArray(plan) || !plan.length) return ["the plan is empty or not a list"];
  const out = [], gone = new Set();
  plan.forEach((s, i) => {
    for (const e of stepErrors(s)) out.push(`step ${i + 1} (${(s && s.drop) || "?"}): ${e}`);
    if (!s) return;
    for (const id of [s.keep, s.drop]) if (id && gone.has(`${s.kind} ${id}`)) out.push(`step ${i + 1}: ${id} is already gone by then`);
    gone.add(`${s.kind} ${s.drop}`);
  });
  return out;
}

/** SELECT listing every (tbl, col, is_array, pk) that can point at a row of this kind. `tbl` and `col` are quoted. */
export function refsSql(kind) {
  const K = KINDS[kind];
  return `select x.rel::regclass::text as tbl, quote_ident(x.col) as col, bool_or(x.arr) as is_array,
    (select coalesce(array_agg(quote_ident(pa.attname) order by pa.attnum), '{}') from pg_index i join pg_attribute pa on pa.attrelid = i.indrelid and pa.attnum = any(i.indkey) where i.indrelid = x.rel and i.indisprimary)::text[] as pk
  from (
    select c.conrelid as rel, a.attname::text as col, false as arr
      from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
     where c.contype = 'f' and c.confrelid = 'public.${K.table}'::regclass
    union
    select t.oid, a.attname::text, a.attndims > 0 or ty.typcategory = 'A'
      from pg_class t join pg_attribute a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
      join pg_type ty on ty.oid = a.atttypid
     where t.relnamespace = 'public'::regnamespace and t.relkind in ('r', 'p')
       and a.atttypid in ('text'::regtype, 'varchar'::regtype, 'text[]'::regtype, 'varchar[]'::regtype)
       and (a.attname ~ '(^|_)${K.refName}(_ids?|_[a-z])$' or t.relname || '.' || a.attname in (${list(K.soft)}))
  ) x
  where x.rel::regclass::text not in (${list(K.derived)})
  group by x.rel, x.col order by 1, 2`;
}

/** One read: which rows, by primary key only, point at any of `ids`. Never the row itself: undo files are public. */
export function pointingSql(refs, ids) {
  const arr = `array[${ids.map(q).join(", ")}]::text[]`;
  return refs.map((r) => {
    const pk = r.pk && r.pk.length ? `jsonb_build_object(${r.pk.map((c) => `${q(c)}, t.${c}`).join(", ")})` : "null::jsonb";
    return r.is_array
      ? `select ${q(r.tbl)} as tbl, ${q(r.col)} as col, v.id as id, ${pk} as pk from ${r.tbl} t cross join lateral unnest(t.${r.col}) as v(id) where t.${r.col} && ${arr} and v.id = any(${arr})`
      : `select ${q(r.tbl)} as tbl, ${q(r.col)} as col, t.${r.col}::text as id, ${pk} as pk from ${r.tbl} t where t.${r.col} = any(${arr})`;
  }).join("\nunion all\n");
}

/** One step as one DO block, so it lands whole or not at all. A refusal is always raised as "SKIP …". */
export function stepSql(s) {
  const bad = stepErrors(s);
  if (bad.length) throw new Error(`stepSql: ${bad.join("; ")}`);
  const K = KINDS[s.kind], merge = s.op === "merge", T = `public.${K.table}`;
  const held = merge ? K.holds : [];
  const here = (id, name, inside, what) => `
  perform 1 from ${T} where id = ${q(id)} and name = ${q(name)} and ${K.parent} = ${q(inside)} for update;
  if not found then raise exception 'SKIP ${what} % is not where the plan read it', ${q(id)}; end if;`;
  const lead = K.groups.flatMap((g) => g.map((c) => `(${q(c)}, ${q(g[0])})`));
  return `do $$ declare n bigint; refs text := ''; ref record; col_ record; setlist text := ''; kg numeric; dg numeric; ksys text; dsys text;
begin${merge ? here(s.keep, s.keepName, s.keepIn, "keeper") : ""}${here(s.drop, s.dropName, s.dropIn, merge ? "twin" : "row")}
${merge && s.kind === "area" ? `  if exists (select 1 from areas k, areas o where k.id = ${q(s.keep)} and o.id = ${q(s.drop)} and k.path <@ o.path) then raise exception 'SKIP the keeper sits inside the area being dropped'; end if;
` : ""}${held.map(([field, tbl, col]) => `  select count(*) into n from public.${tbl} where ${col} = ${q(s.drop)};
  if n <> ${s[field] || 0} then raise exception 'SKIP % holds % ${field}, the plan read ${s[field] || 0}', ${q(s.drop)}, n; end if;
  update public.${tbl} set ${col} = ${q(s.keep)} where ${col} = ${q(s.drop)};
`).join("")}  create temp table if not exists _refs (tbl text, col text, is_array boolean, pk text[]) on commit drop;
  truncate _refs;
  insert into _refs ${refsSql(s.kind)};
  if not exists (select 1 from _refs) then raise exception 'SKIP found no table that points at ${K.table}: the lookup broke'; end if;
${s.moveRefs ? `  -- asked for by the plan: every row pointing at the twin points at the keeper instead
  for ref in select * from _refs loop
    if ref.is_array then
      execute format('update %1$s set %2$s = case when $1 = any(%2$s) then array_remove(%2$s, $2) else array_replace(%2$s, $2, $1) end where $2 = any(%2$s)', ref.tbl, ref.col) using ${q(s.keep)}, ${q(s.drop)};
    else
      execute format('update %1$s set %2$s = $1 where %2$s = $2', ref.tbl, ref.col) using ${q(s.keep)}, ${q(s.drop)};
    end if;
  end loop;
` : ""}  for ref in select * from _refs loop
    execute format(case when ref.is_array then 'select count(*) from %s where $1 = any(%s)' else 'select count(*) from %s where %s = $1' end, ref.tbl, ref.col) using ${q(s.drop)} into n;
    if n > 0 then refs := refs || ref.tbl || '.' || ref.col || '=' || n || ' '; end if;
  end loop;
  if refs <> '' then raise exception 'SKIP % still has rows pointing at it: %', ${q(s.drop)}, refs; end if;
${merge ? `  -- fill every blank column of the keeper from the twin; a grouped column follows its group's first
  for col_ in select i.column_name::text as col, i.data_type::text as dt, g.lead from information_schema.columns i
      left join (values ${lead.length ? lead.join(", ") : "(null::text, null::text)"}) as g(col, lead) on g.col = i.column_name
     where i.table_schema = 'public' and i.table_name = ${q(K.table)} and i.is_generated = 'NEVER' and i.is_identity = 'NO'
       and i.column_name not in (${list(K.keep)}) and i.data_type not in ('tsvector', 'USER-DEFINED')
  loop
    setlist := setlist || format(', %1$I = case when %2$s then o.%1$I else k.%1$I end', col_.col,
      case when col_.lead is not null then format('k.%1$I is null and o.%1$I is not null', col_.lead)
           when col_.dt in ('text', 'character varying') then format('nullif(btrim(k.%I), '''') is null', col_.col)
           when col_.dt = 'jsonb' then format('(k.%1$I is null or k.%1$I in (''null''::jsonb, ''{}''::jsonb, ''[]''::jsonb))', col_.col)
           when col_.dt = 'ARRAY' then format('coalesce(cardinality(k.%I), 0) = 0', col_.col)
           when col_.dt = 'integer' and col_.col = 'pitches' then 'coalesce(k.pitches, 0) = 0'
           else format('k.%I is null', col_.col) end);
  end loop;
  execute 'update ${T} k set ' || substr(setlist, 3) || ' from ${T} o where k.id = $1 and o.id = $2' using ${q(s.keep)}, ${q(s.drop)};
` : ""}${merge && s.kind === "route" ? `  -- a grade is never lowered: keep the higher of the two, on the same grading system only
  select grade_num, grade_system into kg, ksys from routes where id = ${q(s.keep)};
  select grade_num, grade_system into dg, dsys from routes where id = ${q(s.drop)};
  if dg is not null and (kg is null or dg > kg) and coalesce(ksys, dsys) = dsys then
    update routes k set grade = o.grade, grade_num = o.grade_num, grade_system = o.grade_system from routes o where k.id = ${q(s.keep)} and o.id = ${q(s.drop)};
  end if;
` : ""}  delete from ${T} where id = ${q(s.drop)};
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'SKIP the delete of % matched % rows', ${q(s.drop)}, n; end if;
exception
  -- the database's own refusals (a second copy of a name, a climb beside sub-areas, a rating both rows
  -- have) undo the step like ours do; anything else is unexpected and is left to stop the run
  when raise_exception or unique_violation or foreign_key_violation or check_violation or restrict_violation then
    if sqlerrm like 'SKIP %' then raise; end if;
    raise exception 'SKIP the database refused: %', sqlerrm;
end $$;`;
}
