#!/usr/bin/env node
// check:merge-or-delete — merging or deleting a climb or an area never takes a climber's row with it.
//
// Runs the REAL SQL of scripts/lib/merge-or-delete.mjs in PGlite over a small made-up schema whose tables
// point at climbs and areas every way the live ones do: a cascading foreign key (ratings), no foreign key
// at all (logs, vouches.trip_route_id), an array (user_lists.route_ids), an id column with an odd name
// (areas.parent_peak). The point of the tool is that nothing is listed by hand, so the cases include a
// table the tool has never heard of.
//
// Then, statically: no NEW script deletes a climb or an area by hand (OLD below is the finished ones).
// Offline, a few seconds, no credential.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { ltree } from "@electric-sql/pglite/contrib/ltree";
import { planErrors, refsSql, pointingSql, stepSql } from "./lib/merge-or-delete.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0, ran = 0;
const is = (label, ok, got) => { ran++; if (ok) console.log("  ok    " + label); else { fail++; console.log(`  FAIL  ${label}${got === undefined ? "" : " — got " + JSON.stringify(got)}`); } };

const SCHEMA = `
  create table areas (id text primary key, name text not null, parent_id text references areas(id), path ltree, area_type text, region text,
    lat float8, lng float8, coords_approx boolean not null default false, blurb text, rock text, rock_basis text,
    parking_lat float8, parking_lng float8, parking_name text, parent_peak text, season_months smallint[], route_count int not null default 0);
  create table routes (id text primary key, area_id text not null references areas(id), name text not null, sort_order int, grade text, grade_num numeric,
    grade_system text, pitches int, overview text, pitch_detail jsonb, lists text[], length_m int);
  create table route_ratings (user_id int, route_id text references routes(id) on delete cascade, stars int, primary key (user_id, route_id));
  create table climb_logs (id int primary key, route_id text);
  create table vouches (id int primary key, trip_route_id text, trip_area_id text);
  create table user_lists (id int primary key, route_ids text[] not null default '{}');
  create table saved_areas (user_id int, area_id text references areas(id) on delete cascade, primary key (user_id, area_id));
  create table area_route_rollup (area_id text references areas(id) on delete cascade, n int);
  insert into areas (id, name, parent_id, path) values ('wa', 'Washington', null, 'wa'), ('a1', 'Index', 'wa', 'wa.a1'), ('a2', 'Index Town Wall', 'wa', 'wa.a2'), ('a3', 'Lower Wall', 'a2', 'wa.a2.a3');
  update areas set blurb = 'Granite.', lat = 47.8, lng = -121.5, coords_approx = true, rock = 'granite', rock_basis = 'mapped' where id = 'a2';
  update areas set rock = 'gneiss', rock_basis = 'stated', blurb = '  ' where id = 'a1';
  insert into area_route_rollup values ('a1', 2), ('a2', 0);
  insert into routes (id, area_id, name, grade, grade_num, grade_system, pitches, overview, pitch_detail, lists, length_m) values
    ('r1', 'a1', 'Godzilla', '5.9', 9, 'yds', 0, '', '[]', '{}', null),
    ('r2', 'a1', 'Godzila', '5.10a', 10, 'yds', 2, 'Hands.', '[{"n":1}]', '{fifty}', 40),
    ('r3', 'a1', 'Other', '5.8', 8, 'yds', 1, 'Mine.', null, null, 10);`;
const twins = { op: "merge", kind: "route", keep: "r1", keepName: "Godzilla", keepIn: "a1", drop: "r2", dropName: "Godzila", dropIn: "a1", why: "same line on both topos" };
const del = { op: "delete", kind: "route", drop: "r3", dropName: "Other", dropIn: "a1", why: "no such climb on this wall" };
const fold = { op: "merge", kind: "area", keep: "a1", keepName: "Index", keepIn: "wa", drop: "a2", dropName: "Index Town Wall", dropIn: "wa", why: "one cliff filed under two names" };

const db = await PGlite.create({ extensions: { ltree } });
await db.exec("create extension ltree;");
await db.exec(SCHEMA);
const rows = async (sql) => (await db.query(sql)).rows;
const all = async () => JSON.stringify(await rows(`select (select json_agg(r order by id) from routes r) r, (select json_agg(a order by id) from areas a) a, (select json_agg(x) from route_ratings x) rr, (select json_agg(x) from climb_logs x) l, (select json_agg(x) from vouches x) v, (select json_agg(x) from user_lists x) u, (select json_agg(x) from saved_areas x) s`));
/** Run `setup`, then the step, then look; everything is undone afterwards. */
async function scenario(setup, step, look) {
  await db.exec("begin");
  try {
    await db.exec(setup || "select 1");
    const was = await all();
    await db.exec("savepoint s");
    let error = null;
    try { await db.exec(stepSql(step)); } catch (e) { error = e.message; await db.exec("rollback to s"); }
    await look({ error, untouched: (await all()) === was });
  } finally { await db.exec("rollback"); }
}
const refuses = (label, setup, step, words) => scenario(setup, step, ({ error, untouched }) => is(label, !!error && error.startsWith("SKIP") && words.test(error) && untouched, { error, untouched }));

// ── 1. it finds what points at a row, without being told ──
const names = async (kind) => (await rows(refsSql(kind))).map((r) => `${r.tbl}.${r.col}`).join(" ");
is("a climb: every kind of reference is found", (await names("route")) === "climb_logs.route_id route_ratings.route_id user_lists.route_ids vouches.trip_route_id", await names("route"));
is("an area: the same, and its own counts are not a reference", (await names("area")) === "areas.parent_id areas.parent_peak routes.area_id saved_areas.area_id vouches.trip_area_id", await names("area"));
await db.exec("insert into user_lists values (1, '{r3,r2}'); insert into route_ratings values (7, 'r2', 4)");
const found = await rows(pointingSql(await rows(refsSql("route")), ["r2"]));
is("the preview lists them by key only", found.length === 2 && JSON.stringify(found.find((r) => r.tbl === "route_ratings").pk) === '{"user_id":7,"route_id":"r2"}' && !JSON.stringify(found).includes("stars"), found);
await db.exec("delete from user_lists; delete from route_ratings");

// ── 2. a climber's row stops the step, whole ──
await refuses("a star rating on the twin stops a merge", "insert into route_ratings values (1, 'r2', 4)", twins, /route_ratings\.route_id=1/);
await refuses("a logged climb (no foreign key) stops a delete", "insert into climb_logs values (1, 'r3')", del, /climb_logs\.route_id=1/);
await refuses("a vouch naming the climb stops a delete", "insert into vouches values (1, 'r3', null)", del, /vouches\.trip_route_id=1/);
await refuses("a climber's list stops a delete", "insert into user_lists values (1, '{r1,r3}')", del, /user_lists\.route_ids=1/);
await refuses("a table added tomorrow stops a delete", "create table brand_new (id int primary key, route_id text); insert into brand_new values (1, 'r3')", del, /brand_new\.route_id=1/);
await refuses("a saved area stops a fold", "insert into saved_areas values (1, 'a2')", { ...fold, subAreas: 1 }, /saved_areas\.area_id=1/);
await refuses("a subpeak naming the area stops a fold", "update areas set parent_peak = 'a2' where id = 'a3'", { ...fold, subAreas: 1 }, /areas\.parent_peak=1/);
await refuses("a renamed twin is not deleted", "update routes set name = 'Godzilla Left' where id = 'r2'", twins, /not where the plan read it/);
await refuses("a moved row is not deleted", "update routes set area_id = 'a3' where id = 'r3'", del, /not where the plan read it/);
await refuses("an area holding more than the plan read is not folded", "", fold, /holds 1 subAreas/);
await refuses("an area holding a climb is not deleted", "", { op: "delete", kind: "area", drop: "a1", dropName: "Index", dropIn: "wa", why: "checking the refusal" }, /routes\.area_id=3/);
await refuses("an area is not folded into its own sub-area", "", { ...fold, keep: "a3", keepName: "Lower Wall", keepIn: "a2", subAreas: 1 }, /sits inside/);
await refuses("two ratings by one climber are not squashed into one", "insert into route_ratings values (1, 'r1', 3), (1, 'r2', 4)", { ...twins, moveRefs: true }, /the database refused/);

// ── 3. what a clean step does ──
await scenario("", twins, async ({ error }) => {
  const [k] = await rows("select * from routes where id = 'r1'");
  is("a merge fills blanks, zero pitches and empty lists included", !error && k.pitches === 2 && k.overview === "Hands." && k.pitch_detail.length === 1 && k.lists[0] === "fifty" && k.length_m === 40, error || k);
  is("...keeps the name and the higher grade, and the twin is gone", k.name === "Godzilla" && k.grade === "5.10a" && !(await rows("select 1 from routes where id = 'r2'")).length, k);
});
await scenario("update routes set overview = 'Kept.', grade = '5.11a', grade_num = 11 where id = 'r1'", twins, async ({ error }) => {
  const [k] = await rows("select * from routes where id = 'r1'");
  is("a merge never overwrites, and never lowers a grade", !error && k.overview === "Kept." && k.grade === "5.11a", error || k);
});
await scenario("alter table routes add column brand_new_col text; update routes set brand_new_col = 'x' where id = 'r2'", twins, async ({ error }) => is("a column added tomorrow is carried over", !error && (await rows("select brand_new_col c from routes where id = 'r1'"))[0].c === "x", error));
await scenario("insert into route_ratings values (1, 'r2', 4); insert into climb_logs values (1, 'r2'); insert into user_lists values (1, '{r2,r3}'), (2, '{r1,r2}'); insert into vouches values (1, 'r2', null)", { ...twins, moveRefs: true }, async ({ error }) => {
  const [m] = await rows("select (select route_id from route_ratings) a, (select route_id from climb_logs) b, (select trip_route_id from vouches) c, (select route_ids::text from user_lists where id = 1) d, (select route_ids::text from user_lists where id = 2) e");
  is("moveRefs moves every climber's row to the keeper, once per list, in order", !error && [m.a, m.b, m.c, m.d, m.e].join(" ") === "r1 r1 r1 {r1,r3} {r1}", error || m);
});
await scenario("", { ...fold, subAreas: 1 }, async ({ error }) => {
  const [k] = await rows("select * from areas where id = 'a1'");
  is("a fold moves what the twin held and fills blanks", !error && k.blurb === "Granite." && k.lat === 47.8 && k.coords_approx === true && (await rows("select parent_id p from areas where id = 'a3'"))[0].p === "a1", error || k);
  is("...and never mixes two rock records", k.rock === "gneiss" && k.rock_basis === "stated", k);
});
await scenario("", del, async ({ error, untouched }) => is("a delete nothing points at goes through", !error && !untouched && !(await rows("select 1 from routes where id = 'r3'")).length, error));

// ── 4. a bad plan is refused before anything is read ──
is("a good plan passes", planErrors([twins, del]).length === 0, planErrors([twins, del]));
for (const [label, plan] of [["an empty plan", []], ["a delete with no reason", [{ ...del, why: "" }]], ["a row dropped twice", [del, del]], ["a keeper already dropped", [twins, { ...twins, keep: "r2", drop: "r3" }]], ["keep = drop", [{ ...twins, drop: "r1" }]], ["a merge without names", [{ ...twins, dropName: undefined }]]])
  is(`${label} is refused`, planErrors(plan).length > 0);
await db.close();

// ── 5. no new script deletes a climb or an area by hand ──
// Finished jobs, frozen: each is a record of a run and none is a tool. A new name here needs a reason.
const OLD = new Set(["apply-discipline-buckets", "apply-ice-leaf-placements", "apply-owner-qs", "delete-empty-traverse-area", "delete-fabricated-bonanza-west-ridge", "delete-non-climb-route-rows", "delete-route-dont-climb-that-she-said",
  "e2e-add-route-approval", "fix-wa-peak-hierarchy", "inject-strip-subquery-cases", "merge-own-inserts", "merge-sloan-r1-into-corkscrew", "plan-generic-area-fold",
  "route-identity-fold", "route-identity-merge", "route-tab-contradictions/apply-structural", "verify-0578-topo-line-place-pglite"].map((n) => `scripts/oneoff/${n}.mjs`));
const SQL_DELETE = /delete\s+from\s+(?:public\.)?"?(?:routes|areas)\b/i;
const REST_DELETE = /[\/"'`](?:routes|areas)\?[^\n]{0,200}["']DELETE["']|["']DELETE["'][^\n]{0,200}[\/"'`](?:routes|areas)\?|\bfrom\(["'](?:routes|areas)["']\)\s*\.delete\(/;
const byHand = (src) => { if (!/delete/i.test(src)) return false; const code = src.replace(/^\s*(\/\/|\*).*$/gm, ""); return SQL_DELETE.test(code) || REST_DELETE.test(code); };
is("the scan knows a delete by SQL and by REST", byHand("sql(`delete from routes where id = 1`)") && byHand('fetch(`${U}/rest/v1/areas?id=eq.${id}`, { method: "DELETE" })') && !byHand("// delete from routes") && !byHand('fetch(`${U}/rest/v1/topos?id=eq.1`, { method: "DELETE" })'));
// the tool, its proof, a parser of SQL text, and a test that deletes from its own throwaway database
const SKIP = new Set(["scripts/lib/merge-or-delete.mjs", "scripts/check-merge-or-delete.mjs", "scripts/check-sql-targets.mjs", "scripts/check-profile-privacy.mjs"]);
const hits = [];
let scanned = 0;
(function walk(dir) {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const f = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(f);
    else if (/\.(mjs|cjs|js)$/.test(e.name) && !SKIP.has(f)) { scanned++; if (byHand(fs.readFileSync(path.join(ROOT, f), "utf8"))) hits.push(f); }
  }
})("scripts");
is("the scan covered the scripts", scanned > 1000, scanned);
const fresh = hits.filter((f) => !OLD.has(f));
is("no new script deletes a climb or an area by hand", fresh.length === 0, fresh);
if (fresh.length) console.log("        Write a plan and run scripts/pipeline/merge-or-delete.mjs instead: it asks the database what points at the row.");
const stale = [...OLD].filter((f) => !hits.includes(f));
is("every frozen name still names a script that does", stale.length === 0, stale);

if (fail) { console.error(`\ncheck:merge-or-delete FAILED — ${fail} of ${ran}.`); process.exit(1); }
console.log(`\ncheck:merge-or-delete: ok — ${ran} checks.`);
