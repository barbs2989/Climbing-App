import { NPX, NPX_PRE } from "./lib/npx.mjs";
// Regenerates SUPABASE_SCHEMA.sql from the LIVE `public` schema: every table's CREATE TABLE
// (columns, types, NOT NULL, defaults, identity, primary/unique/check/foreign keys), its RLS
// flags and its CREATE POLICY statements. Read-only: one SELECT through the linked CLI.
//
// And SUPABASE_FUNCTIONS.sql (2026-12-24): one current copy of every live function, who may call
// it, and every trigger. A migration re-sends a whole function to change a line of it, so the
// migration's own diff is all new text; the diff of THIS file is only the lines that changed.
//
//   npm run gen:schema          rewrite both files from the live database
//   npm run gen:schema -- --check   exit 1 if either committed file no longer matches live
//
// Needs the link state (supabase/.temp) — see docs/codebase/supabase-scripts.md. Not run by
// `npm run build`: the build must never reach the live database.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "SUPABASE_SCHEMA.sql");
const FN_OUT = path.join(ROOT, "SUPABASE_FUNCTIONS.sql");
const CHECK = process.argv.includes("--check");

// quote_ident() quotes only what PostgreSQL would otherwise misread (keywords, capitals), so the
// generated names are the exact spelling the database uses.
const SQL = `
select json_build_object(
  'tables', (select coalesce(json_agg(json_build_object(
              'name', quote_ident(c.relname), 'rls', c.relrowsecurity, 'force', c.relforcerowsecurity)
              order by c.relname), '[]'::json)
            from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind in ('r', 'p')),
  'columns', (select coalesce(json_agg(json_build_object(
              'table', quote_ident(c.relname), 'pos', a.attnum, 'name', quote_ident(a.attname),
              'type', format_type(a.atttypid, a.atttypmod), 'not_null', a.attnotnull,
              'default', pg_get_expr(d.adbin, d.adrelid), 'identity', a.attidentity,
              'generated', a.attgenerated)
              order by c.relname, a.attnum), '[]'::json)
            from pg_attribute a
            join pg_class c on c.oid = a.attrelid
            join pg_namespace n on n.oid = c.relnamespace
            left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
            where n.nspname = 'public' and c.relkind in ('r', 'p')
              and a.attnum > 0 and not a.attisdropped),
  'constraints', (select coalesce(json_agg(json_build_object(
              'table', quote_ident(c.relname), 'name', quote_ident(k.conname),
              'type', k.contype, 'def', pg_get_constraintdef(k.oid))
              order by c.relname, k.contype, k.conname), '[]'::json)
            from pg_constraint k
            join pg_class c on c.oid = k.conrelid
            join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and k.contype in ('p', 'u', 'c', 'f')),
  'policies', (select coalesce(json_agg(json_build_object(
              'table', quote_ident(p.tablename), 'name', quote_ident(p.policyname),
              'permissive', p.permissive, 'roles', p.roles, 'cmd', p.cmd,
              'qual', p.qual, 'with_check', p.with_check)
              order by p.tablename, p.policyname), '[]'::json)
            from pg_policies p where p.schemaname = 'public'),
  /* Ours only: a function an extension brought in (pg_trgm, unaccent) is not this repo's to review.
     prokind 'a' (aggregate) has no pg_get_functiondef, which would fail the whole read. */
  'functions', (select coalesce(json_agg(json_build_object(
              'name', p.proname, 'args', pg_get_function_identity_arguments(p.oid),
              'def', pg_get_functiondef(p.oid),
              'callers', (select coalesce(json_agg(r.who order by r.who), '[]'::json) from (
                            select case when x.grantee = 0 then 'public' else pg_get_userbyid(x.grantee)::text end as who
                            from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x
                            where x.privilege_type = 'EXECUTE' and x.grantee <> p.proowner) r))
              order by p.proname, pg_get_function_identity_arguments(p.oid)), '[]'::json)
            from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.prokind in ('f', 'p', 'w')
              and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')),
  /* Also a trigger on another schema's table that runs one of our functions (auth.users -> handle_new_user). */
  'triggers', (select coalesce(json_agg(json_build_object(
              'schema', tn.nspname, 'table', c.relname, 'name', t.tgname, 'enabled', t.tgenabled,
              'def', pg_get_triggerdef(t.oid)) order by tn.nspname, c.relname, t.tgname), '[]'::json)
            from pg_trigger t
            join pg_class c on c.oid = t.tgrelid join pg_namespace tn on tn.oid = c.relnamespace
            join pg_proc p on p.oid = t.tgfoid join pg_namespace pn on pn.oid = p.pronamespace
            where not t.tgisinternal and (tn.nspname = 'public' or pn.nspname = 'public'))
) as schema;`;

/* SUPABASE_WORKDIR (2026-11-18): a fresh worktree has no supabase/.temp link; the CLI's --workdir points at a checkout that has one.
   supabase@3 (2026-12-02): `--read-only` exists only in CLI 3. A bare `npx supabase` runs whatever is installed GLOBALLY first,
   and this Mac has a 2.110 global from July, which rejects the flag ("Unrecognized flag: --read-only") — so gen:schema failed
   locally with a message blaming the worktree link. Naming the major version makes npx fetch/reuse CLI 3 whatever is global. */
const tmp = path.join(process.env.CLAUDE_JOB_DIR || os.tmpdir(), "gen-supabase-schema.sql");
fs.writeFileSync(tmp, SQL);
let raw;
try {
  raw = execFileSync(NPX, [...NPX_PRE, "--yes", "supabase@3", "db", "query", "--linked", "--read-only", "-o", "json", "-f", tmp, ...(process.env.SUPABASE_WORKDIR ? ["--workdir", process.env.SUPABASE_WORKDIR] : [])],
    { encoding: "utf8", timeout: 180000, maxBuffer: 64 * 1024 * 1024, cwd: ROOT });
} catch (e) {
  console.error("FAIL: could not read the live catalog —", String(e.message).split("\n")[0].slice(0, 200));
  console.error("      ETIMEDOUT = the database is slow: back off (dbslot check), do not retry fast.");
  console.error("      \"not linked\" / no project ref = a fresh worktree: SUPABASE_WORKDIR=<main checkout> npm run gen:schema");
  process.exit(1);
}
const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
let schema;
try {
  const outer = JSON.parse(raw.slice(start, end + 1));
  const rows = outer.rows || outer.result || outer;
  schema = (Array.isArray(rows) ? rows[0] : rows).schema;
} catch (e) { console.error("FAIL: could not parse the catalog —", e.message); process.exit(1); }
if (!schema || !schema.tables?.length) {
  console.error("FAIL: the live catalog came back empty. An empty read means the scan broke,");
  console.error("      never that the database has no tables. Not writing the file.");
  process.exit(1);
}
if (!schema.functions?.length || !schema.triggers?.length) {
  console.error("FAIL: the live catalog answered with no functions or no triggers. That is a broken read,");
  console.error("      never an empty database. Not writing either file.");
  process.exit(1);
}

// ── build the document ───────────────────────────────────────────────────────
const byTable = (rows) => {
  const m = new Map();
  for (const r of rows) { if (!m.has(r.table)) m.set(r.table, []); m.get(r.table).push(r); }
  return m;
};
const cols = byTable(schema.columns), cons = byTable(schema.constraints), pols = byTable(schema.policies);
const CON_ORDER = { p: 0, u: 1, c: 2, f: 3 };
const identity = (i) => (i === "a" ? " GENERATED ALWAYS AS IDENTITY" : i === "d" ? " GENERATED BY DEFAULT AS IDENTITY" : "");

function columnLine(c) {
  let s = `  ${c.name} ${c.type}`;
  if (c.not_null) s += " NOT NULL";
  if (c.generated === "s") s += ` GENERATED ALWAYS AS (${c.default}) STORED`;
  else if (c.default != null) s += ` DEFAULT ${c.default}`;
  return s + identity(c.identity);
}

const tables = schema.tables;
const fkRows = schema.constraints.filter((k) => k.type === "f");
const out = [];
out.push("-- SUPABASE_SCHEMA.sql");
out.push("--");
out.push("-- The live `public` schema of the ClimbMatch Supabase project: every table's CREATE TABLE,");
out.push("-- its foreign keys, data types, row-level security and RLS policies.");
out.push("--");
out.push("-- GENERATED from the live database by scripts/gen-supabase-schema.mjs. Do not hand-edit.");
out.push("-- After ANY change to the database structure (a migration, a dashboard edit, a DDL run):");
out.push("--     npm run gen:schema");
out.push("-- and commit the result in the same PR. `npm run gen:schema -- --check` exits 1 when this");
out.push("-- file has drifted from the live database.");
out.push("--");
out.push(`-- Counts: ${tables.length} tables, ${schema.columns.length} columns, ${schema.constraints.length} keyed/checked constraints (${fkRows.length} foreign keys), ${schema.policies.length} RLS policies.`);
out.push("-- Functions and triggers are in SUPABASE_FUNCTIONS.sql, written by the same command.");
out.push("-- Not covered: views, standalone indexes (see supabase/migrations/).");
out.push("");
out.push("-- ── Foreign keys ───────────────────────────────────────────────────────────────");
for (const k of fkRows) out.push(`-- ${k.table} (${k.name}): ${k.def}`);
out.push("");
out.push("-- ── Tables, RLS and policies ───────────────────────────────────────────────────");
for (const t of tables) {
  out.push("");
  const items = [
    ...(cols.get(t.name) || []).map(columnLine),
    ...(cons.get(t.name) || [])
      .slice().sort((a, b) => CON_ORDER[a.type] - CON_ORDER[b.type])
      .map((k) => `  CONSTRAINT ${k.name} ${k.def}`),
  ];
  out.push(`CREATE TABLE public.${t.name} (`);
  out.push(items.join(",\n"));
  out.push(");");
  out.push(`ALTER TABLE public.${t.name} ${t.rls ? "ENABLE" : "DISABLE"} ROW LEVEL SECURITY;`);
  if (t.force) out.push(`ALTER TABLE public.${t.name} FORCE ROW LEVEL SECURITY;`);
  for (const p of pols.get(t.name) || []) {
    let s = `CREATE POLICY ${p.name} ON public.${t.name} AS ${p.permissive} FOR ${p.cmd} TO ${p.roles.join(", ")}`;
    if (p.qual != null) s += ` USING (${p.qual})`;
    if (p.with_check != null) s += ` WITH CHECK (${p.with_check})`;
    out.push(s + ";");
  }
}
const doc = out.join("\n") + "\n";

// ── the functions file ───────────────────────────────────────────────────────
// Sorted by plain code-unit order here, not by the database's collation, so the order can never shift under a diff.
const { functions, triggers } = schema;
const by = (key) => (a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
functions.sort(by((f) => `${f.name}(${f.args})`));
triggers.sort(by((t) => `${t.schema}.${t.table}.${t.name}`));
const TG_STATE = { D: "DISABLED", R: "fires on a replica only", A: "fires always, replica included" };
const fnDoc = [
  "-- SUPABASE_FUNCTIONS.sql",
  "--",
  "-- Every function and trigger live in the ClimbMatch Supabase project, one current copy each.",
  "-- READ THIS to see what a function does today; supabase/migrations/ holds every past version.",
  "--",
  "-- GENERATED from the live database by scripts/gen-supabase-schema.mjs. Do not hand-edit, and do",
  "-- not run it: to change a function write a migration, apply it, then `npm run gen:schema` and",
  "-- commit the result in the same PR. The diff here is the lines that really changed.",
  "--",
  "-- \"may call\" lists every role holding EXECUTE besides the owner; `public` means everyone.",
  "-- Functions that belong to an extension are left out.",
  "--",
  `-- Counts: ${functions.length} functions, ${triggers.length} triggers.`,
  "",
  "-- ── Triggers ───────────────────────────────────────────────────────────────────",
  ...triggers.map((t) => `${t.def};${t.enabled === "O" ? "" : ` -- ${TG_STATE[t.enabled] || t.enabled}`}`),
  "",
  "-- ── Functions ──────────────────────────────────────────────────────────────────",
  ...functions.flatMap((f) => [
    "",
    `-- ${f.name}(${f.args}) · may call: ${f.callers.join(", ") || "the owner only"}`,
    // Trailing spaces and CRs carry no meaning and would trip `git diff --check`.
    f.def.replace(/[ \t\r]+$/gm, "").trimEnd() + ";",
  ]),
].join("\n") + "\n";

const files = [[OUT, doc], [FN_OUT, fnDoc]];
if (CHECK) {
  const stale = files.filter(([file, text]) => !fs.existsSync(file) || fs.readFileSync(file, "utf8") !== text);
  if (stale.length) {
    for (const [file] of stale) console.error(`FAIL: ${path.basename(file)} no longer matches the live database.`);
    console.error("      Run: npm run gen:schema   (then commit the result)");
    process.exit(1);
  }
  console.log(`OK: both files match the live database (${tables.length} tables, ${schema.policies.length} policies, ${functions.length} functions, ${triggers.length} triggers).`);
  process.exit(0);
}
for (const [file, text] of files) fs.writeFileSync(file, text);
console.log(`Wrote SUPABASE_SCHEMA.sql: ${tables.length} tables, ${schema.columns.length} columns, ${fkRows.length} foreign keys, ${schema.policies.length} policies.`);
console.log(`Wrote SUPABASE_FUNCTIONS.sql: ${functions.length} functions, ${triggers.length} triggers.`);
