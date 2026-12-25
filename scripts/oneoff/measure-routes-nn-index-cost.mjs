// What do the 61 `routes_<col>_nn_idx` indexes (migration 0387) cost a write to `routes`?
//
// The production counters cannot say: they mix every write with every index. So this loads real climbs from
// the public nightly snapshot into local Postgres copies (PGlite), identical but for these indexes, and runs
// the SAME one-row updates in each: all 61, the ten 0678 keeps, and none. Touches no database but its own.
//
//   node scripts/oneoff/measure-routes-nn-index-cost.mjs --snap <folder of state *.json.gz files> [--updates 200] [--only all|ten|none]
//
// Measured 2026-12-24: see docs/guards/route-page.md, check:field-renders.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";

const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const SNAP = arg("snap"), N = Number(arg("updates", 200));
if (!SNAP) { console.error("usage: --snap <folder of *.json.gz>"); process.exit(2); }
const rows = fs.readdirSync(SNAP).filter((f) => f.endsWith(".json.gz")).flatMap((f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SNAP, f)))).routes);
const schema = fs.readFileSync("SUPABASE_SCHEMA.sql", "utf8");
const cols = schema.split("CREATE TABLE public.routes (\n")[1].split("\n);")[0].split("\n").filter((l) => !/^ {2}CONSTRAINT/.test(l)).map((l) => l.replace(/,$/, ""));
const nn = fs.readFileSync("supabase/migrations/0387_routes_sparse_column_partial_indexes.sql", "utf8").match(/^create index .*;$/gm);
// The indexes the table had before 0387 (catalog_key() stands in as lower()).
const OTHER = [
  "create unique index on routes (id)", "create index on routes (area_id)", "create index on routes (grade_num)",
  "create index on routes using gin (name gin_trgm_ops)", "create index on routes using gin (name_search gin_trgm_ops)",
  "create index on routes (lower(name))", "create index on routes using gin (lists)", "create index on routes using gin (approach_logistics)",
  "create index on routes (classic) where classic", "create index on routes (area_id) where classic",
];
// A fixed shuffle, so both copies update the same climbs in the same order.
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = rows.map((r) => [rnd(), r.id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

// Climbs that already carry detail are the ones a fill revisits; every other one is mostly empty.
const rich = new Set(rows.filter((r) => r.waypoints && r.approach).map((r) => r.id));
const CASES = [
  ["fill a column no index names (commitment), any climb", "commitment", "'III'", () => true],
  ["fill a column an nn index names (season), any climb", "season", "'June to September'", () => true],
  ["fill an unnamed column (commitment), a detailed climb", "commitment", "'IV'", (id) => rich.has(id)],
  ["fill a named column (season), a detailed climb", "season", "'July to September'", (id) => rich.has(id)],
];
const KEPT = /routes_(approach_logistics|approach_variants|bivy|gpx|itinerary|partner_requirements|rappel_count_note|rappel_detail|seasonal_guidance|waypoints)_nn_idx/;
const VARIANTS = { all: nn, ten: nn.filter((s) => KEPT.test(s)), none: [] };
async function copy(extra) {
  const db = new PGlite({ extensions: { pg_trgm } });
  await db.exec(`create extension pg_trgm; create table routes (${cols.join(",\n")});`);
  for (let i = 0; i < rows.length; i += 500) await db.query("insert into routes select * from jsonb_populate_recordset(null::routes, $1::jsonb)", [JSON.stringify(rows.slice(i, i + 500))]);
  for (const s of [...OTHER, ...extra]) await db.exec(s);
  // A live table has room in its pages from earlier updates; a fresh load has none and could never take the cheap path.
  await db.exec("update routes set stars = stars where abs(hashtext(id)) % 4 = 0"); await db.exec("vacuum analyze routes"); await db.exec("checkpoint");
  const out = [];
  for (const [label, col, val, ok] of CASES) {
    const ids = pick.filter(ok).slice(0, N);
    const t = { rec: 0, bytes: 0, fpi: 0, ms: 0, hot: 0, n: ids.length };
    const hot = async () => { await db.exec("select pg_stat_force_next_flush()"); return Number((await db.query("select n_tup_hot_upd h from pg_stat_user_tables where relname='routes'")).rows[0].h); };
    const h0 = await hot();
    for (const id of ids) {
      const p = (await db.query(`explain (analyze, wal, buffers, format json) update routes set ${col} = ${val} where id = '${id.replace(/'/g, "''")}'`)).rows[0]["QUERY PLAN"][0];
      t.rec += p.Plan["WAL Records"]; t.bytes += p.Plan["WAL Bytes"]; t.fpi += p.Plan["WAL FPI"] || 0; t.ms += p["Execution Time"];
    }
    t.hot = (await hot()) - h0; out.push([label, t]);
  }
  const size = (await db.query("select pg_indexes_size('routes') s")).rows[0].s;
  await db.close();
  return { out, size: Number(size) };
}
console.log(`${rows.length} climbs, ${rich.size} detailed, ${nn.length} nn indexes`);
const only = arg("only");
for (const [name, extra] of Object.entries(VARIANTS)) {
  if (only && only !== name) continue;
  const { out, size } = await copy(extra);
  for (const [label, t] of out) {
    const per = (x) => (x / t.n).toFixed(2);
    console.log(`${name.padEnd(5)} ${label.padEnd(56)} n=${t.n} cheap=${Math.round((t.hot / t.n) * 100)}% records=${per(t.rec)} WAL=${per(t.bytes / 1024)}kB pageImages=${per(t.fpi)} ms=${per(t.ms)}`);
  }
  console.log(`${name.padEnd(5)} ${extra.length} of these indexes; ${(size / 1e6).toFixed(1)} MB of indexes in all`);
}
