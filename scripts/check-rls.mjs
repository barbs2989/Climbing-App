#!/usr/bin/env node
// check:rls — the three database-security invariants that were each broken in production, and
// which nothing in this repo could see.
//
// 58 guards existed before this one and not a single one was about RLS. On 2026-08-19/20 an audit
// of the live catalog found six defects, all on tables holding ZERO rows — a policy that has never
// been asked to refuse anything has never been tested, and 21 of the 32 tables lib/db.js writes
// were in that state. Every fix is a structural property that can silently regress, and a seventh
// instance would ship exactly the way the first six did. That is the argument this file exists to
// answer: an invariant kept only in a migration header rots (see [[semantic-invariants-need-a-script]]).
//
// THE THREE RULES, each a real defect:
//
//   1. A SELF-COMPARISON INSIDE A POLICY (0163). 0042 wrote
//        exists (select 1 from crew_members m where m.crew_id = crew_id and ...)
//      meaning crews_messages.crew_id. But the subquery selects FROM crew_members, so the bare
//      name binds to the INNER table and Postgres stored `m.crew_id = m.crew_id` — true for every
//      row. The membership test collapsed from "a member of THIS crew" to "a member of ANY crew",
//      and any confirmed member could post into any crew's chat. The SELECT policy two lines above
//      qualified its column and was correct, so reads were scoped and writes were not.
//
//   2. A SECURITY DEFINER FUNCTION THAT DOES NOT PIN pg_temp (0171). A definer function runs with
//      the definer's privileges, so which schema an unqualified name resolves to is a security
//      decision. 14 functions were wrong — and SEVEN of those said `set search_path = public`,
//      which READS AS PINNED AND IS NOT: Postgres searches the temporary schema FIRST, ahead of
//      everything in search_path, whenever pg_temp is not itself listed. Naming it is what demotes
//      it to last. handle_new_user was in that false-comfort group.
//
//   3. A TABLE THAT NEVER ENABLES RLS. Not a defect found here — all 39 were enabled — but it is
//      the one whose absence is unrecoverable: a table with RLS off is readable and writable by
//      anyone holding the anon key, which ships in the bundle. Cheap to assert, catastrophic to
//      miss, and the natural place to assert it is beside the other two.
//
// WHY END-STATE REPLAY, NOT A SYNTAX LINT. Most `create function ... security definer` in these
// files set no search_path, because 0171 pinned them with ALTER afterwards. A rule that demanded
// the setting inside each CREATE would fail ~17 historical migrations that are perfectly correct
// today — the "a new gate breaks work already in flight" trap. So every rule replays the whole
// migration set in file order and judges the FINAL state of each object, the same technique
// check:approve-route-columns uses for its monotonic-columns rule. A file is never judged alone.
//
// Static: no database, no network, no browser. Sits in `npm run build` with the other gates, which
// is deliberate — the live-catalog version of this check CANNOT run in CI (PostgREST does not
// expose pg_catalog, and this repo's rule is that CI never holds privileged credentials), and a
// guard that only runs on one person's laptop is a guard you do not have. Catching the shape where
// it is WRITTEN is also strictly better than catching it in the database a day later.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIGRATIONS = path.join(ROOT, "supabase", "migrations");

let failures = 0;
const fail = (m) => { console.log("  FAIL  " + m); failures++; };
const ok = (m) => console.log("  ok    " + m);
const dead = (what) => {
  console.error(`\ncheck:rls FAILED — ${what}.`);
  console.error("  Nothing below was actually checked, so this is a broken scan, not a clean tree.");
  process.exit(1);
};

// Tables deliberately without RLS, each with a reason. A name here that no longer exists, or that
// has since gained RLS, FAILS as stale bookkeeping — the same rule as check:field-renders' KNOWN
// map. An exemption is a claim about the schema, and a claim nobody re-checks is how a list rots
// into one that silently permits everything.
const RLS_EXEMPT = {};

let files;
try {
  files = fs.readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort();
} catch (e) {
  dead(`cannot read ${MIGRATIONS}: ${e.message}`);
}
if (files.length < 20) dead(`only ${files.length} migration file(s) found — the walk broke`);

// `--` line comments only, deliberately NOT the comment/string blanker the .jsx guards use. These
// files are prose-heavy and several headers QUOTE the very defects below (this one included), so a
// scan that read comments would report phantoms. A blanker that also wipes string contents is
// wrong here for the opposite reason: a policy body is full of quoted literals ('confirmed',
// 'open') that the rules must still see.
const strip = (s) => s.replace(/--[^\n]*/g, "");

const sqlOf = new Map();
for (const f of files) {
  try { sqlOf.set(f, strip(fs.readFileSync(path.join(MIGRATIONS, f), "utf8"))); }
  catch (e) { dead(`cannot read ${f}: ${e.message}`); }
}

// ── replay ───────────────────────────────────────────────────────────────────
// tables:    name -> { created: file, rlsOn: file|null }
// functions: name -> { definer: bool, searchPath: string|null, file, dropped: bool }
// policies:  "table\0name" -> { body, file }
const tables = new Map();
const functions = new Map();
const policies = new Map();
// views:     name -> { created: file, readOnly: file|null } — rule 5
const views = new Map();
// execGrants: function name -> Set of roles holding EXECUTE ("public" covers every role) — rule 6
const execGrants = new Map();

// Matches `create policy "x" on t for insert with check ( ... );` — balanced to the final
// semicolon at depth 0, because a policy body is full of parenthesised subqueries and a
// non-greedy match to the first `;` truncates mid-EXISTS.
function policyBodies(sql) {
  const out = [];
  const re = /create\s+policy\s+("([^"]+)"|[a-z_0-9]+)\s+on\s+([a-z_0-9.]+)/gi;
  let m;
  while ((m = re.exec(sql))) {
    const name = m[2] || m[1];
    const table = m[3].replace(/^public\./, "");
    let i = re.lastIndex, depth = 0;
    for (; i < sql.length; i++) {
      const c = sql[i];
      if (c === "(") depth++;
      else if (c === ")") depth--;
      else if (c === ";" && depth === 0) break;
    }
    out.push({ name, table, body: sql.slice(re.lastIndex, i), at: m.index });
  }
  return out;
}

for (const f of files) {
  const sql = sqlOf.get(f);

  for (const m of sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?([a-z_0-9.]+)/gi)) {
    const t = m[1].replace(/^public\./, "");
    if (!tables.has(t)) tables.set(t, { created: f, rlsOn: null });
  }
  for (const m of sql.matchAll(/alter\s+table\s+(?:if\s+exists\s+)?([a-z_0-9.]+)\s+enable\s+row\s+level\s+security/gi)) {
    const t = m[1].replace(/^public\./, "");
    if (!tables.has(t)) tables.set(t, { created: f, rlsOn: null });
    tables.get(t).rlsOn = f;
  }
  for (const m of sql.matchAll(/drop\s+table\s+(?:if\s+exists\s+)?([a-z_0-9.]+)/gi)) {
    const t = m[1].replace(/^public\./, "");
    tables.delete(t);
    // A dropped table takes its policies with it. Without this the guard keeps checking policies
    // on tables that no longer exist — measured: `account_links` kept two after #1141 removed the
    // account-linking feature. That direction can only produce a FALSE FAILURE on a table nobody
    // can fix, which is the kind of noise that teaches people to ignore a guard.
    for (const k of [...policies.keys()]) if (k.startsWith(t + "\0")) policies.delete(k);
  }

  // create [or replace] function name(...) ... [security definer] ... [set search_path = ...]
  for (const m of sql.matchAll(/create\s+(?:or\s+replace\s+)?function\s+([a-z_0-9.]+)\s*\(/gi)) {
    const name = m[1].replace(/^public\./, "");
    // the header is everything up to the body delimiter ($$ or $tag$); settings live there
    const after = sql.slice(m.index, m.index + 4000);
    const head = after.split(/\$[a-z_]*\$/i)[0] || after;
    const definer = /security\s+definer/i.test(head);
    const sp = head.match(/set\s+search_path\s*(?:=|to)\s*([^\n;]+)/i);
    const prev = functions.get(name);
    // The body, between the first pair of matching dollar-quote tags, for rule 4: a helper a policy
    // calls only stands in for an identity test if its LATEST definition actually reads one.
    const tag = after.match(/\$[a-z_]*\$/i);
    let body = "";
    if (tag) {
      const start = sql.indexOf(tag[0], m.index) + tag[0].length;
      const end = sql.indexOf(tag[0], start);
      body = end > start ? sql.slice(start, end) : "";
    }
    functions.set(name, {
      body,
      trigger: /returns\s+(event_)?trigger\b/i.test(head),
      // An explicit `security invoker` on a later CREATE OR REPLACE turns definer OFF (0468 partner_counts);
      // without either clause the earlier setting is kept, as this guard has always assumed.
      definer: definer || (/security\s+invoker/i.test(head) ? false : (prev ? prev.definer : false)),
      // `create or replace` RESETS function settings, so a later CREATE without one un-pins it.
      searchPath: sp ? sp[1].trim() : null,
      file: f, dropped: false,
    });
  }
  for (const m of sql.matchAll(/alter\s+function\s+([a-z_0-9.]+)\s*\([^)]*\)\s*set\s+search_path\s*(?:=|to)\s*([^\n;]+)/gi)) {
    const name = m[1].replace(/^public\./, "");
    const e = functions.get(name);
    if (e) e.searchPath = m[2].trim();
  }
  for (const m of sql.matchAll(/drop\s+function\s+(?:if\s+exists\s+)?([a-z_0-9.]+)/gi)) {
    const name = m[1].replace(/^public\./, "");
    // A migration that changes a function's ARGUMENT LIST must drop the old signature and create the
    // new one in the same file (0478 area_latest_reports). The creates above were all read first, so
    // only a drop with no CREATE of that name AFTER it in this file leaves the function gone.
    const recreated = new RegExp("create\\s+(?:or\\s+replace\\s+)?function\\s+(?:public\\.)?" + name + "\\s*\\(", "i").test(sql.slice(m.index));
    if (functions.has(name) && !recreated) functions.get(name).dropped = true;
  }

  // EXECUTE grants, in statement order — rule 6. No migration alters default privileges, so a NEW
  // function is executable by public, anon and authenticated (Supabase's defaults); `create or
  // replace` keeps whatever grants the function already had; a DROP forgets them. `revoke all` and
  // `revoke execute` remove roles, `grant execute`/`grant all` add them.
  const fEvents = [];
  for (const m of sql.matchAll(/create\s+(?:or\s+replace\s+)?function\s+([a-z_0-9.]+)\s*\(/gi)) fEvents.push({ at: m.index, kind: "create", name: m[1] });
  for (const m of sql.matchAll(/drop\s+function\s+(?:if\s+exists\s+)?([a-z_0-9.]+)/gi)) fEvents.push({ at: m.index, kind: "drop", name: m[1] });
  for (const m of sql.matchAll(/\b(grant|revoke)\s+(all(?:\s+privileges)?|execute)\s+on\s+function\s+([a-z_0-9.]+)\s*(?:\([^;]*?\))?\s+(?:to|from)\s+([a-z_,\s]+?)\s*(?:cascade|restrict)?\s*;/gi)) {
    const roles = m[4].toLowerCase().split(",").map((r) => r.trim()).filter(Boolean);
    fEvents.push({ at: m.index, kind: m[1].toLowerCase(), name: m[3], roles });
  }
  fEvents.sort((a, b) => a.at - b.at);
  for (const e of fEvents) {
    const n = e.name.replace(/^public\./, "");
    if (e.kind === "drop") execGrants.delete(n);
    else if (e.kind === "create") { if (!execGrants.has(n)) execGrants.set(n, new Set(["public", "anon", "authenticated"])); }
    else {
      if (!execGrants.has(n)) execGrants.set(n, new Set(["public", "anon", "authenticated"]));
      const s = execGrants.get(n);
      for (const r of e.roles) e.kind === "grant" ? s.add(r) : s.delete(r);
    }
  }

  // Views, in statement order: a DROP then CREATE starts a fresh object, which Supabase's default
  // privileges grant EVERYTHING to anon and authenticated; `create or replace` keeps the grants.
  const vEvents = [];
  for (const m of sql.matchAll(/create\s+(or\s+replace\s+)?view\s+([a-z_0-9.]+)/gi)) vEvents.push({ at: m.index, kind: m[1] ? "replace" : "create", name: m[2] });
  for (const m of sql.matchAll(/drop\s+view\s+(?:if\s+exists\s+)?([a-z_0-9.]+)/gi)) vEvents.push({ at: m.index, kind: "drop", name: m[1] });
  for (const m of sql.matchAll(/revoke\s+([a-z_,\s]+?)\s+on\s+(?:table\s+)?([a-z_0-9.,\s]+?)\s+from\s+([a-z_,\s]+?)\s*;/gi)) {
    const privs = m[1].toLowerCase(), roles = m[3].toLowerCase();
    if (!(/\ball\b/.test(privs) || ["insert", "update", "delete"].every((x) => privs.includes(x)))) continue;
    if (!(/\banon\b/.test(roles) && /\bauthenticated\b/.test(roles))) continue;
    for (const n of m[2].split(",")) vEvents.push({ at: m.index, kind: "revoke", name: n.trim() });
  }
  vEvents.sort((a, b) => a.at - b.at);
  for (const e of vEvents) {
    const n = e.name.replace(/^public\./, "");
    if (e.kind === "drop") views.delete(n);
    else if (e.kind === "revoke") { if (views.has(n)) views.get(n).readOnly = f; }
    else if (e.kind === "create" || !views.has(n)) views.set(n, { created: f, readOnly: null });
  }

  // IN STATEMENT ORDER, not two passes. Migrations routinely read
  //   drop policy if exists "x" on t;  create policy "x" on t ...
  // so collecting every CREATE and then applying every DROP deletes the policy the file just
  // rewrote. The first draft did exactly that and went BLIND to 35 policies — including the two
  // this guard exists to protect: `crews_messages | crew members can send messages` (0163) and
  // `contributions | authed can contribute` (0165). It still printed ok. Caught only by diffing
  // the parsed set against pg_policy on the live database; nothing about the run looked wrong.
  const events = [];
  for (const p of policyBodies(sql)) events.push({ at: p.at, kind: "create", p });
  for (const m of sql.matchAll(/drop\s+policy\s+(?:if\s+exists\s+)?("([^"]+)"|[a-z_0-9]+)\s+on\s+([a-z_0-9.]+)/gi)) {
    events.push({ at: m.index, kind: "drop", key: `${m[3].replace(/^public\./, "")}\0${m[2] || m[1]}` });
  }
  events.sort((a, b) => a.at - b.at);
  for (const e of events) {
    if (e.kind === "create") policies.set(`${e.p.table}\0${e.p.name}`, { body: e.p.body, file: f, table: e.p.table, name: e.p.name });
    else policies.delete(e.key);
  }
}

if (!tables.size) dead("parsed ZERO tables — the create-table pattern broke");
if (!policies.size) dead("parsed ZERO policies — the create-policy pattern broke");
if (!functions.size) dead("parsed ZERO functions — the create-function pattern broke");

console.log(`\ncheck:rls — replayed ${files.length} migration(s): ${tables.size} table(s), ${policies.size} live policy(ies), ${functions.size} function(s)\n`);

// ── rule 1: no self-comparison inside a policy (the 0163 class) ───────────────
// `m.crew_id = crew_id` — alias-qualified on one side, BARE on the other, SAME column name. Inside
// a subquery the bare name binds to the inner table, so this is `m.crew_id = m.crew_id`: true for
// every row. There is no legitimate reason to write it, which is what makes this rule precise
// rather than a heuristic — it is not "looks suspicious", it is "always means nothing".
let selfCmp = 0;
for (const p of policies.values()) {
  const flat = p.body.replace(/\s+/g, " ");
  for (const m of flat.matchAll(/\b([a-z_][a-z_0-9]*)\.([a-z_][a-z_0-9]*)\s*=\s*([a-z_][a-z_0-9]*)\b(?!\s*\.)/gi)) {
    if (m[2].toLowerCase() !== m[3].toLowerCase()) continue;
    selfCmp++;
    fail(`${p.file}: policy "${p.name}" on ${p.table} compares ${m[1]}.${m[2]} to a BARE ${m[3]}.`);
    fail(`        Inside the subquery that binds to ${m[1]}.${m[2]} — a self-comparison, true for every row.`);
    fail(`        Qualify it: ${p.table}.${m[3]}`);
  }
  // the already-bound form, in case someone pastes it back out of pg_policy
  for (const m of flat.matchAll(/\b([a-z_][a-z_0-9]*)\.([a-z_][a-z_0-9]*)\s*=\s*\1\.\2\b/gi)) {
    selfCmp++;
    fail(`${p.file}: policy "${p.name}" on ${p.table} contains ${m[0]} — a literal self-comparison.`);
  }
}
if (!selfCmp) ok(`no policy compares a column to itself (${policies.size} checked)`);

// ── rule 2: every SECURITY DEFINER function pins search_path INCLUDING pg_temp ─
let unpinned = 0;
for (const [name, f] of functions) {
  if (!f.definer || f.dropped) continue;
  if (!f.searchPath) {
    unpinned++;
    fail(`${f.file}: ${name}() is SECURITY DEFINER and pins no search_path.`);
    fail(`        Add: alter function public.${name}(...) set search_path = public, pg_temp;`);
  } else if (!/\bpg_temp\b/i.test(f.searchPath)) {
    unpinned++;
    fail(`${f.file}: ${name}() sets search_path = ${f.searchPath} — pg_temp is NOT listed.`);
    fail(`        Postgres searches the temp schema FIRST unless it is named. This READS as pinned`);
    fail(`        and is not. Use: set search_path = public, pg_temp`);
  }
}
const definerCount = [...functions.values()].filter((f) => f.definer && !f.dropped).length;
if (!definerCount) dead("found NO security-definer functions at all — the parse broke");
if (!unpinned) ok(`all ${definerCount} SECURITY DEFINER function(s) pin search_path with pg_temp listed`);

// ── rule 3: every surviving table enables RLS ─────────────────────────────────
let noRls = 0;
for (const [t, e] of tables) {
  if (e.rlsOn) continue;
  if (t in RLS_EXEMPT) continue;
  noRls++;
  fail(`${e.created}: table ${t} never enables row level security.`);
  fail(`        The anon key ships in the bundle, so a table without RLS is world-readable.`);
}
for (const t of Object.keys(RLS_EXEMPT)) {
  if (!tables.has(t)) fail(`RLS_EXEMPT names ${t}, which no migration creates — stale bookkeeping.`);
  else if (tables.get(t).rlsOn) fail(`RLS_EXEMPT names ${t}, but it DOES enable RLS — stale bookkeeping.`);
}
if (!noRls) ok(`all ${tables.size} table(s) enable row level security`);

// ── rule 4: every permissive WRITE policy binds the caller's identity ─────────
// The owner's requirement (2026-10-15): a signed-in climber may insert, update or delete only rows
// that are THEIRS. "Theirs" is not always a `user_id` column — a crew's organizer edits its member
// list, a group's managers approve a join — but every write policy must at least ASK WHO IS
// CALLING: auth.uid() / auth.jwt() / auth.role() directly, or through a helper whose own latest
// definition reads auth.uid() (is_group_manager, is_admin, ...). A permissive write policy that
// asks no such question (`with check (true)`, or `status = 'open'` alone) lets ANY holder of the
// anon key write the row, and permissive policies OR together, so one such policy defeats every
// careful one beside it. RESTRICTIVE policies are skipped: they can only narrow. SELECT is not
// judged here — public reads (routes, areas, reviews) are deliberate and listed in the docs.
const IDENTITY = /\bauth\.(uid|jwt|role)\s*\(\s*\)/i;
const identityHelpers = new Set(
  [...functions].filter(([, f]) => !f.dropped && IDENTITY.test(f.body || "")).map(([n]) => n),
);
let unbound = 0, writes = 0;
for (const p of policies.values()) {
  const flat = p.body.replace(/\s+/g, " ");
  if (/\bas\s+restrictive\b/i.test(flat)) continue;
  const cmd = (flat.match(/\bfor\s+(select|insert|update|delete|all)\b/i) || [, "all"])[1].toLowerCase();
  if (cmd === "select") continue;
  if (/\bto\s+service_role\b/i.test(flat)) continue;
  writes++;
  if (IDENTITY.test(flat)) continue;
  const calls = [...flat.matchAll(/\b([a-z_][a-z_0-9]*)\s*\(/gi)].map((m) => m[1].replace(/^public\./, ""));
  if (calls.some((c) => identityHelpers.has(c))) continue;
  unbound++;
  fail(`${p.file}: policy "${p.name}" on ${p.table} (for ${cmd}) never asks who is calling.`);
  fail(`        No auth.uid()/auth.jwt()/auth.role(), and no helper that reads one — anyone with the`);
  fail(`        anon key can ${cmd} these rows. Bind it: using/with check (user_id = auth.uid()).`);
}
if (writes < 50) dead(`only ${writes} write policies parsed — the command parse broke`);
if (!unbound) ok(`all ${writes} permissive write policy(ies) bind the caller's identity`);

// ── rule 5: every view is READ-ONLY to the client roles ───────────────────────
// A view runs as its owner (postgres, which RLS does not hold) unless it is security_invoker, and
// Supabase's default privileges grant anon and authenticated insert/update/delete on every new
// view. A simple view (one table, no join) is writable THROUGH, so a `grant select` alone left
// crew_listings and catalog_directory open to an anon-key DELETE of any crew or area past every
// policy (found live 2026-10-28, closed by 0376). Each view must be followed by a
// `revoke insert, update, delete ... from anon, authenticated`.
let writableViews = 0;
for (const [v, e] of views) {
  if (e.readOnly) continue;
  writableViews++;
  fail(`${e.created}: view ${v} is never made read-only to anon/authenticated.`);
  fail(`        Supabase grants them every privilege on a new view, and a view bypasses RLS. Add:`);
  fail(`        revoke insert, update, delete, truncate, references, trigger on public.${v} from anon, authenticated;`);
}
if (views.size < 3) dead(`only ${views.size} view(s) parsed — the create-view parse broke`);
if (!writableViews) ok(`all ${views.size} view(s) are read-only to anon and authenticated`);

// ── rule 6: a definer function a CLIENT can call must ask who is calling ──────
// A SECURITY DEFINER function runs as its owner, which RLS does not hold, so every row it reads or
// writes is outside RLS. Pinning search_path (rule 2) stops it being hijacked; it does nothing about
// WHO may call it. Supabase exposes every function to /rest/v1/rpc, and a new function is executable
// by anon and authenticated until a migration revokes it. So a definer function the client roles can
// still call must either read the caller's identity (auth.uid()/jwt()/role(), or a helper whose latest
// body does — the same test rule 4 uses) or be listed below as deliberately public, with the reason.
// Triggers are skipped: PostgREST cannot invoke them. Fix a failure by revoking:
//   revoke all on function public.f(...) from public, anon, authenticated;   -- internal helper
//   revoke all on function public.f(...) from public, anon;                  -- signed-in only
//   grant execute on function public.f(...) to authenticated;                   (and check auth.uid())
// A name here that no longer exists, is no longer definer, is no longer client-callable, or now reads
// an identity FAILS as stale bookkeeping, like RLS_EXEMPT: an exemption nobody re-checks rots.
// Each entry was read in full on 2026-11-14 (latest body in the migration named by the FAIL line).
const PUBLIC_DEFINER = {
  // ── public route / area reads: aggregates or ids, no identities ──
  // area_top_contributors and user_top_contributor_areas left this list in 0486: the board now reads
  // auth.uid() to leave out climbers in a block with the reader, and the badge ranks through the board.
  objective_counts: "how many climbers saved each route as an objective: a number per route id, never who (0615 closed the table itself)",
  route_star_summary: "average stars + rater count; per-log stars only from trip_report_visibility = 'public'",
  route_field_level: "confidence level of one public route field; reads routes + contribution metadata only",
  route_field_confidence_map: "per-field confidence for a public route plus the moderator's public reason text",
  route_field_is_empty: "whether a public route field is blank; boolean over routes/contributions",
  // Counts include private logs (unattributed). last_climbed reads public logs only since 0424 — it
  // was a single climber's private log date on a one-climber route.
  route_stats: "route counts (climbs, senders, views, stars by month) — aggregates only; last_climbed public-only",
  area_logged_months: "12 monthly log counts under an area — aggregates only",
  // 0662: a warning PUBLISHES AT ONCE (owner, 2026-12-09), so a guest reads it too. The restrictive policy keeps the
  // rows themselves from the client; this returns kind, text, dates and the area's name, never the contributor.
  area_warnings_at: "active climber-raised access/hazard warnings on an area and its ancestors: kind, text, dates, area name — never who raised it (0662)",
  // recent_tags pools cond_tags from private logs too, unattributed and undated across the whole
  // subtree — kept deliberately: conditions are a safety signal and public-only would gut them.
  area_latest_reports: "returns ids of PUBLIC trip reports only (rows then read under RLS) + unattributed cond tags",
  // First SEEN by this guard on 2026-11-19: 0335 drops and re-creates it in one file, which the guard
  // read as dropped until the drop loop learned statement order. Signed-in only (anon revoked), and it
  // returns the two fields a partner row prints for any climber: level and climbing-since year.
  partner_signals: "level + climbing-since year for the given climber ids, signed-in only — what every partner row shows (0295, 0299, 0335)",
  crew_share_preview: "gated by the crew's unguessable share_token AND share_on; returns first names only where show_name",
  // ── policy helpers: a policy calls these AS the caller, so the caller needs EXECUTE ──
  // 0441: the four standing helpers (is_active_user, can_flag, can_contribute_fields, group_user_banned)
  // now answer only about the caller, so they left this list. Their real logic lives in private.*.
  "private.group_user_banned": "the group_members invite policy asks it about the INVITEE as the caller, so authenticated needs EXECUTE; the API serves only public + graphql_public (PGRST106 for private), so no client can call it",
  group_has_rules: "group_members policy helper; yes/no whether a group has rules",
  group_invite_policy: "group_members invite policy helper; returns the group's invite_policy text",
  crew_is_private: "crew_members 'join or invite' policy helper; yes/no whether a crew is private (anon revoked in 0431)",
  verified_user_ids: "the public verified tick: which of the given ids have a verified email; authenticated only",
  // 0519 (owner 2026-11-23: reliability). Definer because crew_trip_reports has no client grant at all: a report must
  // never be readable row by row, or the reveal rule is decoration. Returns COUNTS per climber, never a reporter.
  reliability_of_users: "crew-trip outcome counts (revealed, undisputed) + vouch Reliability star average for the given ids; no reporter named; authenticated only (0519)",
};
const clientCallable = (n) => {
  const s = execGrants.get(n);
  if (!s) return []; // never seen a create — cannot judge; counted below
  return ["anon", "authenticated"].filter((r) => s.has(r) || s.has("public"));
};
const readsIdentity = (f) => {
  const b = f.body || "";
  if (IDENTITY.test(b)) return true;
  const calls = [...b.matchAll(/\b([a-z_][a-z_0-9]*)\s*\(/gi)].map((m) => m[1]);
  return calls.some((c) => identityHelpers.has(c));
};
let openDefiner = 0, callableDefiner = 0;
for (const [name, f] of functions) {
  if (!f.definer || f.dropped || f.trigger) continue;
  const who = clientCallable(name);
  if (!who.length) continue;
  callableDefiner++;
  if (readsIdentity(f)) continue;
  if (name in PUBLIC_DEFINER) continue;
  openDefiner++;
  fail(`${f.file}: ${name}() is SECURITY DEFINER, callable by ${who.join(" + ")}, and never asks who is calling.`);
  fail(`        It reads past RLS for ${who.includes("anon") ? "anyone with the anon key" : "every signed-in user"}. Revoke execute from the client roles,`);
  fail(`        check auth.uid() in the body, or list it in PUBLIC_DEFINER with the reason it is safe.`);
}
for (const [n, why] of Object.entries(PUBLIC_DEFINER)) {
  const f = functions.get(n);
  if (!why || why.length < 20) fail(`PUBLIC_DEFINER.${n} has no real reason — say why exposing it is safe.`);
  if (!f || f.dropped) fail(`PUBLIC_DEFINER names ${n}, which no live migration defines — stale bookkeeping.`);
  else if (!f.definer) fail(`PUBLIC_DEFINER names ${n}, which is not SECURITY DEFINER — stale bookkeeping.`);
  else if (!clientCallable(n).length) fail(`PUBLIC_DEFINER names ${n}, which the client roles can no longer call — stale bookkeeping.`);
  else if (readsIdentity(f)) fail(`PUBLIC_DEFINER names ${n}, which now reads the caller's identity — stale bookkeeping.`);
}
if (execGrants.size < 50) dead(`only ${execGrants.size} function grant state(s) tracked — the grant replay broke`);
if (!openDefiner) ok(`all ${callableDefiner} client-callable SECURITY DEFINER function(s) ask who is calling or are listed as public`);

// ── rule 7: a RESTRICTED account can write nothing another climber sees ───────
// A suspended or banned account may read, and may take its own things down; it may not post or edit
// (0264, extended to edits and to every table others see by 0675). Permissive policies OR together, so
// the rule is a RESTRICTIVE policy on is_active_user() per command. Every table a climber can insert
// into or update therefore carries it for THAT command, or is listed here with the reason it does not.
// DELETE is not judged: it only takes away. Admin-only and service-role policies are not a climber's.
// A name here that no climber can write any more, or that now carries the rule, FAILS as stale.
// This judges RLS policies; functions are rule 8's subject.
const RESTRICTED_EXEMPT = {
  // a key is a table (both commands) or "table.update" / "table.insert" (that one only)
  // ── how a restricted climber gets help, or tells us something is wrong ──
  user_reports: "reporting somebody else must stay open to everyone, a restricted account included",
  content_reports: "reporting content must stay open to everyone, a restricted account included",
  group_reports: "reporting inside a group must stay open; only the group's managers and the reporter read it",
  data_requests: "a request to export or delete their own data is a legal right, not a post",
  // ── their own safety and the lists that protect them ──
  blocked_users: "who they block: private, and it protects them",
  restricted_users: "whose messages they mute: private, nobody else can tell",
  profile_emergency_contacts: "their own emergency contact, read by them alone",
  crew_safety_answers: "their own answers to a trip's safety questions, owner-only to read: safety information is never refused",
  // ── private settings, notes and read marks: owner-only to read, never in front of anyone else ──
  climb_log_partner_names: "names typed on their own log, owner-only to read; the log itself carries the rule",
  conversation_state: "their own archive and read marks on a chat",
  crew_past_state: "how they filed a finished trip in their own list",
  crew_reads: "their own read marks in a crew chat",
  group_member_prefs: "their own mute and favourite settings for a group",
  group_post_saves: "posts they saved for themselves",
  notification_state: "their own read and dismissed notifications",
  objective_target_days: "their own target day for a climb, owner-only to read",
  profile_condition_prefs: "what they count as good climbing weather",
  profile_tracked_lists: "which tick lists they follow on their own Home",
  profile_zips: "their own zip code, owner-only to read",
  saved_areas: "areas they saved for themselves",
  user_itineraries: "their own trip plan for a climb, owner-only to read; sharing it with a crew writes elsewhere",
  user_notices: "marking a notice from us as read, which is how they are told why they are restricted",
  // ── one command only ──
  "messages.update": "only a received message's read mark can change (the update policy is the recipient's); new messages carry the rule",
};
const CLIENT_CMDS = ["insert", "update"];
const ADMIN_ONLY = /^[\s()]*(?:select\s+)?(?:public\.)?is_(?:admin|owner)\s*\([\s()]*\)(?:\s+as\s+\w+)?[\s()]*$/i;
const clausesOf = (flat) => flat.split(/\b(?:using|with\s+check)\b/i).slice(1)
  .map((c) => c.replace(/\(?\s*select\s+auth\.uid\(\)(?:\s+as\s+\w+)?\s*\)?|auth\.uid\(\)/gi, "").trim());
const canWrite = new Map(), hasRule = new Map(); // "table.cmd" -> policy file
for (const p of policies.values()) {
  const flat = p.body.replace(/\s+/g, " ");
  const cmd = (flat.match(/\bfor\s+(select|insert|update|delete|all)\b/i) || [, "all"])[1].toLowerCase();
  const cmds = cmd === "all" ? CLIENT_CMDS : CLIENT_CMDS.filter((c) => c === cmd);
  if (!cmds.length || /\bto\s+service_role\b/i.test(flat)) continue;
  if (/\bas\s+restrictive\b/i.test(flat)) {
    if (/\bis_active_user\s*\(/i.test(flat)) for (const c of cmds) hasRule.set(`${p.table}.${c}`, p.file);
    continue;
  }
  const clauses = clausesOf(flat);
  if (clauses.length && clauses.every((c) => ADMIN_ONLY.test(c) || /^[\s()]*false[\s()]*$/i.test(c))) continue;
  if (/service_role/.test(flat)) continue;
  for (const c of cmds) canWrite.set(`${p.table}.${c}`, p.file);
}
let unruled = 0;
for (const [k, file] of canWrite) {
  const dot = k.lastIndexOf("."), t = k.slice(0, dot), cmd = k.slice(dot + 1); // a table can be "storage.objects"
  if (hasRule.has(k) || t in RESTRICTED_EXEMPT || k in RESTRICTED_EXEMPT) continue;
  unruled++;
  fail(`${file}: a restricted account can still ${cmd} ${t}.`);
  fail(`        Add a restrictive policy on is_active_user(auth.uid()) as 0675 does, or list it in RESTRICTED_EXEMPT with the reason.`);
}
for (const [n, why] of Object.entries(RESTRICTED_EXEMPT)) {
  const keys = /\.(insert|update)$/.test(n) ? [n] : CLIENT_CMDS.map((c) => `${n}.${c}`);
  if (!why || why.length < 20) fail(`RESTRICTED_EXEMPT.${n} has no real reason — say why a restricted account may write it.`);
  if (!keys.some((k) => canWrite.has(k))) fail(`RESTRICTED_EXEMPT names ${n}, which no climber can write — stale bookkeeping.`);
  else if (keys.some((k) => hasRule.has(k))) fail(`RESTRICTED_EXEMPT names ${n}, which now carries the rule — stale bookkeeping.`);
}
if (canWrite.size < 60) dead(`only ${canWrite.size} client-writable table command(s) found — the policy parse broke`);
if (!unruled) ok(`all ${canWrite.size} insert/update grants to climbers refuse a restricted account (${hasRule.size} by rule) or say why not`);

// ── rule 8: a definer FUNCTION a climber can call holds to rule 7 too ─────────
// A SECURITY DEFINER function writes past the policies rule 7 judges, so one that inserts or updates must ask for
// itself (0676): is_active_user() about the CALLER, can_review() (which includes it), or a refusal of non-admins.
// Asking about somebody ELSE does not count: that is how crew_hand_over looked covered. Otherwise it is listed here.
// A function that only deletes is not judged. Bodies are read as text: a write inside a helper it calls is not seen.
const RESTRICTED_FN_EXEMPT = {
  report_content: "reporting somebody else must stay open to everyone, a restricted account included",
  file_accessibility_report: "telling us the app cannot be used is open to anyone, signed in or not",
  file_app_error: "a crash report from the app itself, read by the team only",
  file_app_feedback: "feedback to the team, never in front of another climber",
  record_route_view: "an anonymous view count",
  push_subscribe: "their own phone's notifications, which is also how a notice about their account reaches them",
  verify_my_email: "proving their own email address: account security, not a post",
  crew_hand_over: "how a crew gets an organizer who can act; the RECEIVER must be in good standing",
  transfer_group_ownership: "how a group gets an owner who can act; the RECEIVER must be in good standing",
  crew_unpropose_day: "taking a proposed day back only takes away",
  remove_crew_gear_item: "taking back an item they added only takes away",
  remove_group_comment: "takes a comment down; adds nothing",
};
const CALLER_CHECK = /\bis_active_user\s*\(\s*(?:\(\s*select\s+)?(?:auth\.uid\(\)|v_uid|uid|me)\s*\)|\bcan_review\s*\(|\bif\s+(?:(?:auth\.uid\(\)|uid)\s+is\s+null\s+or\s+)?not\s+(?:coalesce\s*\(\s*)?(?:public\.)?is_(?:admin|owner)\s*\(/i;
const asksStanding = (f) => CALLER_CHECK.test(f.body.replace(/--[^\n]*/g, ""));
const writesRows = (f) => /\binsert\s+into\b|\bupdate\s+(?:public\.)?[a-z_]+(?:\s+(?:as\s+)?[a-z_]+)?\s+set\b/i.test(f.body.replace(/--[^\n]*/g, ""));
let fnWriters = 0, fnOpen = 0;
for (const [name, f] of functions) {
  if (!f.definer || f.dropped || f.trigger || !clientCallable(name).includes("authenticated") || !writesRows(f)) continue;
  fnWriters++;
  if (asksStanding(f) || name in RESTRICTED_FN_EXEMPT) continue;
  fnOpen++;
  fail(`${f.file}: ${name}() writes past RLS and a restricted account can still call it.`);
  fail(`        Refuse when not is_active_user(auth.uid()), as 0676 does, or list it in RESTRICTED_FN_EXEMPT with the reason.`);
}
for (const [n, why] of Object.entries(RESTRICTED_FN_EXEMPT)) {
  const f = functions.get(n);
  if (!why || why.length < 20) fail(`RESTRICTED_FN_EXEMPT.${n} has no real reason.`);
  if (!f || f.dropped || !f.definer || !clientCallable(n).includes("authenticated") || !writesRows(f)) fail(`RESTRICTED_FN_EXEMPT names ${n}, which is not a function a climber can write through — stale bookkeeping.`);
  else if (asksStanding(f)) fail(`RESTRICTED_FN_EXEMPT names ${n}, which now asks for itself — stale bookkeeping.`);
}
if (fnWriters < 30) dead(`only ${fnWriters} writing function(s) found — the body parse broke`);
if (!fnOpen) ok(`all ${fnWriters} writing functions climbers can call refuse a restricted account or say why not`);

if (failures) {
  console.error(`\ncheck:rls FAILED — ${failures} problem(s).`);
  process.exit(1);
}
console.log("\ncheck:rls: ok — policies bind the right column, definer functions pin pg_temp, every table has RLS, every write asks who is calling, every view is read-only, every callable definer function asks who is calling or is listed public, a restricted account can write nothing others see.\n");

// Injection tests (run by hand after any change to the parsing; each must FAIL the run):
//   1. Reinstate 0042's `m.crew_id = crew_id` by deleting 0163  -> rule 1 names the policy.
//   2. Delete 0171                                              -> rule 2 names 14 functions.
//   3. Change 0171 to `set search_path = public`                -> rule 2 fires on the pg_temp half,
//      which is the one a first draft misses because it LOOKS pinned.
//   4. Delete an `enable row level security` line               -> rule 3 names the table.
//   5. Break the create-policy regex                            -> "parsed ZERO policies", exit 1,
//      NOT a clean run. The realistic failure of this guard is a false pass.
//   6. Add a name to RLS_EXEMPT that does enable RLS            -> stale-bookkeeping failure.
//   7. Add `create policy "x" on kudos for insert with check (true);` in a new migration
//                                                               -> rule 4 names it.
//   8. Strip auth.uid() from is_group_manager's latest body     -> rule 4 names the group policies
//      that lean on it (a helper vouches only while it reads an identity itself).
//   9. Delete 0376's revoke                                     -> rule 5 names the three views.
//  10. New migration: a definer `leak_logs(u uuid)` selecting climb_logs, no revoke
//                                                               -> rule 6 names it (anon + authenticated).
//  11. Same file plus `revoke all on function leak_logs(uuid) from public, anon, authenticated;`
//                                                               -> rule 6 passes again.
//  12. Drop route_stats in a new migration                      -> PUBLIC_DEFINER stale-bookkeeping failure.
//  13. Delete 0675                                             -> rule 7 names the edits and the tables it added.
//  14. New migration: a table with RLS and an own-row insert policy, no rule
//                                                               -> rule 7 names it; the rule or an exemption clears it.
//  15. Give an exempt table the rule                           -> RESTRICTED_EXEMPT stale-bookkeeping failure.
//  16. Delete 0676                                             -> rule 8 names the eighteen that insert or update.
