#!/usr/bin/env node
// check:partner-areas — crag partners are found by AREA, and a crag-route objective is a tick list,
// not a match signal. Both are DECISIONS (owner, 2026-10-15) that live in SQL bodies and one JS
// list, and nothing else in the repo can see them rot.
//
// What broke conceptually, so the rules read as more than style:
//   * Partner finding keyed on individual saved routes. For sport, trad, top-rope and bouldering that
//     is far too granular — two climbers who both climb at Hellgate every weekend never matched unless
//     they had saved the SAME route. 0300 adds partner_areas: a climber lists themselves at an area at
//     any depth, and REACHABILITY IS TWO-WAY on the ltree path. A function that kept only `<@` (inside)
//     would hide "listed at Wasatch" from a Hellgate search; one that kept only `@>` (above) would hide
//     "listed at Hellgate" from a Wasatch search. Each reads as a sensible single direction. Rule 1
//     demands both in every reader.
//   * A crag objective that still moved the match: the objectives term would keep rewarding two
//     climbers for saving the same sport route while the screen says crag partners are found by area.
//     Rule 2 pins the one SQL rule (not crag-family, OR filed on a peak — trad that climbs a peak is
//     alpine, the catOf rule) in every function that answers "which objectives count".
//   * The crag list exists in THREE places: the table CHECK, the match rule and the app's CRAG_CATS.
//     Rule 3 demands they are one set, so nobody adds `aid` to one and not the others.
//   * partner_areas is OWNER-ONLY on purpose: objectives is public-read and partners_by_objective had
//     to re-apply the discoverable opt-out and the block list on top. Rule 4 refuses a public read
//     policy on the table and demands every reader is a definer that pins pg_temp (check:rls proves
//     the pin; this proves the reader IS a definer).
//
// END-STATE REPLAY, like check:rls — the LAST create of each function wins, so a later migration
// that re-creates one is judged, not the first.
//
// Static: no database, no browser. In `npm run build`.
//
//   node scripts/check-partner-areas.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readAppFile, readDbSource } from "./lib/guard-sources.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIG = path.join(ROOT, "supabase", "migrations");

let bad = 0, ran = 0;
const ok = (m) => { ran++; console.log("  ok    " + m); };
const fail = (m) => { ran++; bad++; console.log("  FAIL  " + m); };
const dead = (m) => { console.log("  FAIL  " + m); console.log("\ncheck:partner-areas proved nothing."); process.exit(1); };

const files = fs.readdirSync(MIG).filter((f) => /^\d+_.*\.sql$/.test(f)).sort();
if (files.length < 250) dead(`only ${files.length} migrations found — the walk is broken`);

// name -> { body, file } for the LAST create of each function; plus the partner_areas table DDL.
const fns = new Map();
let tableDdl = null, tablePolicies = [];
for (const f of files) {
  const sql = fs.readFileSync(path.join(MIG, f), "utf8");
  const re = /create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([a-z_0-9]+)\s*\(([\s\S]*?)\$(\w*)\$([\s\S]*?)\$\3\$/gi;
  let m;
  while ((m = re.exec(sql))) fns.set(m[1], { head: m[2], body: m[4], file: f });
  const t = sql.match(/create\s+table\s+(?:public\.)?partner_areas\s*\(([\s\S]*?)\);/i);
  if (t) tableDdl = { ddl: t[1], file: f };
  for (const p of sql.matchAll(/create\s+policy\s+"[^"]+"\s+on\s+(?:public\.)?partner_areas\s+for\s+(\w+)[\s\S]*?;/gi)) tablePolicies.push({ kind: p[1].toLowerCase(), text: p[0], file: f });
}
if (!tableDdl) dead("partner_areas is never created (0300) — the table DDL pattern broke");
if (fns.size < 50) dead(`parsed only ${fns.size} functions — the function pattern broke`);

console.log(`\ncheck:partner-areas — replayed ${files.length} migration(s): ${fns.size} function(s), partner_areas from ${tableDdl.file}\n`);

const need = (name) => { const f = fns.get(name); if (!f) fail(`${name} is never created`); return f; };

// ── rule 1: every reader of partner_areas reaches a listing BOTH ways on the area tree ──
for (const name of ["partners_in_area", "partners_for_my_areas", "partner_area_counts"]) {
  const f = need(name); if (!f) continue;
  // The REACHABILITY PREDICATE itself: `(x.path <@ T or (x.path @> T and x.area_type <> 'state'))`
  // (0311: the ancestor half stops at the state, so "listed at Utah" does not flood every Utah crag).
  // Not "both operators appear somewhere" — `@>` also computes listed_above, so a reader that dropped
  // the ancestor direction from its WHERE would still contain it.
  const both = /\(\s*\w+\.path\s*<@\s*[\w.]+\s+or\s+\(\s*\w+\.path\s*@>\s*[\w.]+\s+and\s+\w+\.area_type\s*<>\s*'state'\s*\)\s*\)/.test(f.body);
  if (both) ok(`${name} (${f.file}) matches a listing inside the area (<@) OR across an area below the state that contains it (@>) in one predicate`);
  else fail(`${name} (${f.file}) does not carry the reach predicate "(x.path <@ T or (x.path @> T and x.area_type <> 'state'))" — "listed at Wasatch" must surface at Hellgate, "listed at Hellgate" at Wasatch, and "listed at Utah" at Utah only.`);
}
{
  const f = need("partners_in_area");
  if (f) (/listed_above/.test(f.head) ? ok : fail)("partners_in_area returns listed_above, so a card can say \"listed across Utah\" rather than \"listed here\"");
}

// ── rule 2: which objectives still COUNT — not crag-family, or filed on a peak ──
// Both the per-row read (0300) and the SEARCH itself (0303): a search that kept matching crag objectives
// while the rows said otherwise would return a climber the row then scored as sharing nothing.
const CRAG_SQL = /\(\s*'trad'\s*,\s*'sport'\s*,\s*'toprope'\s*,\s*'aid'\s*,\s*'bouldering'\s*\)/;
for (const name of ["match_objectives_of_users", "partners_by_objective"]) {
  const f = need(name); if (!f) continue;
  const joins = /join\s+routes\b/i.test(f.body) && /join\s+areas\b/i.test(f.body);
  const rule = /discipline\s+not\s+in\s*\(/.test(f.body) && CRAG_SQL.test(f.body) && /area_type\s*=\s*'peak'/.test(f.body);
  if (joins && rule) ok(`${name} (${f.file}) keeps an objective only when its route is not crag-family or sits on a PEAK`);
  else fail(`${name} (${f.file}) does not apply the match rule — joins routes+areas:${joins} rule:${rule}`);
}

// ── rule 3: ONE crag list — the table CHECK, the match rule and the app's CRAG_CATS agree ──
{
  const ck = tableDdl.ddl.match(/disciplines\s*<@\s*array\[([^\]]+)\]/i);
  const sqlList = ck ? ck[1].split(",").map((s) => s.trim().replace(/^'|'$/g, "")).sort() : null;
  if (!sqlList) fail(`partner_areas has no disciplines CHECK (${tableDdl.file})`);
  const mo = fns.get("match_objectives_of_users");
  const ruleList = mo && mo.body.match(/discipline\s+not\s+in\s*\(([^)]+)\)/);
  const ruleArr = ruleList ? ruleList[1].split(",").map((s) => s.trim().replace(/^'|'$/g, "")).sort() : null;
  const appFiles = ["ClimbMatchCore.jsx", "RouteDetail.jsx"].map((f) => path.join(ROOT, f)).filter((p) => fs.existsSync(p));
  let appList = null, appWhere = null;
  for (const p of appFiles) {
    const m = fs.readFileSync(p, "utf8").match(/\bCRAG_CATS\s*=\s*\[([^\]]+)\]/);
    if (m) { appList = m[1].split(",").map((s) => s.trim().replace(/^["']|["']$/g, "")).sort(); appWhere = path.basename(p); break; }
  }
  if (!appList) fail("the app declares no CRAG_CATS=[...] in ClimbMatchCore.jsx or RouteDetail.jsx — the crag list is gone");
  const same = (a, b) => a && b && a.length === b.length && a.every((x, i) => x === b[i]);
  if (sqlList && ruleArr && appList && same(sqlList, ruleArr) && same(sqlList, appList)) ok(`one crag list — table CHECK, match rule and ${appWhere} CRAG_CATS all say [${sqlList.join(", ")}]`);
  else fail(`the crag list has forked — CHECK:[${sqlList}] rule:[${ruleArr}] app:[${appList}]`);
}

// ── rule 4: the table is owner-only; every cross-climber read is a SECURITY DEFINER ──
{
  const sel = tablePolicies.filter((p) => p.kind === "select" || p.kind === "all");
  const pub = sel.filter((p) => /using\s*\(\s*true\s*\)/i.test(p.text));
  if (!sel.length) fail("partner_areas has no select policy — nobody, not even the owner, can read their listings");
  else if (pub.length) fail(`partner_areas has a PUBLIC read policy (${pub[0].file}) — the opt-out and the block list would be walked around. Read it through the definer functions.`);
  else if (sel.every((p) => /auth\.uid\(\)\s*=\s*user_id/.test(p.text))) ok(`partner_areas is owner-only (${sel.length} select/all policy(ies) bind auth.uid() = user_id)`);
  else fail("partner_areas select policy does not bind auth.uid() = user_id");
  for (const name of ["partners_in_area", "partners_for_my_areas", "partner_area_counts", "partner_areas_of_users", "match_objectives_of_users"]) {
    const f = fns.get(name); if (!f) continue;
    const definer = /security\s+definer/i.test(f.head);
    const gate = /p\.discoverable\s*=\s*true/.test(f.body) && /profile_owner_blocked_me\(/.test(f.body);
    const signedIn = /auth\.uid\(\)\s+is\s+null\s+then\s+raise/i.test(f.body);
    if (definer && gate && signedIn) ok(`${name} is a definer that refuses a signed-out caller and applies discoverable + the block list`);
    else fail(`${name}: definer:${definer} discoverable+blocks:${gate} signed-in gate:${signedIn}`);
  }
}

// ── rule 5: a listing cannot sit on the world, a country or a STATE/PROVINCE (too broad; the state since 0542, owner
//    2026-11-25); a PEAK is a place since 0456. The app's List-me controls read ONE set, lib/db.js UNLISTABLE_AREA_TYPES ──
{
  const f = need("partner_areas_validate");
  if (f) {
    const refusal = (f.body.match(/if\s+t\s+in\s*\(([^)]*)\)/i) || [])[1] || "";
    ((/'world'/.test(refusal) && /'country'/.test(refusal) && /raise\s+exception/i.test(f.body)) ? ok : fail)(`partner_areas_validate refuses a listing at the world or a country`);
    (/'state'/.test(refusal) ? ok : fail)(`partner_areas_validate refuses a listing at a STATE or province (0542 — owner 2026-11-25: "too broad")`);
    (!/'peak'/.test(refusal) ? ok : fail)(`partner_areas_validate accepts a listing at a PEAK (owner 2026-11-18, 0456) — Partners › A peak reads them`);
  }
}

// ── rule 5b: every List-me control refuses what the trigger refuses — one set, no local copies ──
{
  const db = readDbSource(ROOT);
  const m = db.match(/export const UNLISTABLE_AREA_TYPES = new Set\(\[([^\]]*)\]\)/);
  const set = m ? m[1] : "";
  ((m && /"world"/.test(set) && /"country"/.test(set) && /"state"/.test(set) && !/"peak"/.test(set)) ? ok : fail)(`lib/db.js UNLISTABLE_AREA_TYPES is world, country and state (not peak) — the trigger's refusal, client side`);
  for (const rel of ["lib/MyPartnerAreas.jsx", "src/components/ListMeInAreaBox.tsx", "src/components/LogbookTab.tsx"]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const reads = /UNLISTABLE_AREA_TYPES/.test(src);
    const ownCopy = /new Set\(\[\s*"world",\s*"country"\s*\]\)|!==\s*"world"\s*&&\s*\w+\.type\s*!==\s*"country"/.test(src);
    ((reads && !ownCopy) ? ok : fail)(`${rel} reads UNLISTABLE_AREA_TYPES and keeps no world/country-only copy (a copy is how a state stayed listable)`);
  }
}

// ── rule 6: the app reads listings through lib/db.js hooks named here, and objective writes refresh the match reader ──
{
  const db = readDbSource(ROOT);
  for (const h of ["useMyPartnerAreas", "savePartnerArea", "removePartnerArea", "usePartnersInArea", "usePartnersForMyAreas", "usePartnerAreaCounts", "usePartnerAreasOfUsers", "useMatchObjectivesOfUsers"]) {
    (new RegExp(`export (?:async )?function ${h}\\b`).test(db) ? ok : fail)(`lib/db.js exports ${h}`);
  }
  (/objectiveReaders\s*=[^\n]*"match-objectives-of-users"/.test(db) ? ok : fail)("saving or removing an objective refreshes match-objectives-of-users, so a match % cannot read a stale list");
  // The SOURCE half (0303): the viewer's side of every score is the match list, and no screen can feed
  // compat() the raw objectives — the raw per-user read no longer exists.
  const app = fs.readFileSync(path.join(ROOT, "ClimbMatch.jsx"), "utf8");
  // liveWishlist since 0644: the wishlist less the objectives the server says are done (climbed), so the
  // viewer is not matched on a route they finished. Both halves are pinned: the filter and what it filters.
  (/ME\.matchObjectiveIds=liveWishlist\.filter\(/.test(app) && /const liveWishlist=wishlist\.filter\(function\(id\)\{return !doneObjIds\.includes\(id\)&&/.test(app) ? ok : fail)("App derives ME.matchObjectiveIds from the wishlist less the done objectives (the viewer's side of every match)");
  (/\bCRAG_CATS\.includes\(catOf\(r\)\)/.test(app) ? ok : fail)("...and excludes crag-family routes with the imported CRAG_CATS + catOf, the same rule as the SQL");
  const raw = /export (?:async )?function useObjectivesOfUsers\b/.test(db);
  (!raw ? ok : fail)("lib/db.js no longer exports useObjectivesOfUsers — a raw objectives list cannot reach compat() by any path");
  // Stitched: the Partners tab, where <RealClimberRow> renders, is RoutePartnersTab.tsx since PR60.
  const feeders = ["lib/PartnerSearch.jsx", "RouteDetail.jsx"].map((f) => [f, readAppFile(path.join(ROOT, f))]);
  for (const [f, src] of feeders) {
    ((/\bcompat\(|<RealClimberRow\b/.test(src) && /\buseMatchObjectivesOfUsers\b/.test(src) && !/\buseObjectivesOfUsers\b/.test(src)) ? ok : fail)(`${f} scores real rows from useMatchObjectivesOfUsers`);
  }
}

// ── rule 7: a ROUTE listing (0489) is owner-only too, never on a crag route, and has ONE gated reader ──
// route_partner_listings is the route-level half of partner_areas: "list me for this route" on every route
// that is not a crag route. It must not become a second `objectives` (public-read), a crag route must stay
// area-based, and the one function that reads it across climbers must apply the same gate as the rest.
{
  let ddl = null; const pols = [];
  for (const f of files) {
    const sql = fs.readFileSync(path.join(MIG, f), "utf8");
    if (/create\s+table\s+(?:public\.)?route_partner_listings\s*\(/i.test(sql)) ddl = f;
    for (const p of sql.matchAll(/create\s+policy\s+"[^"]+"\s+on\s+(?:public\.)?route_partner_listings\s+for\s+(\w+)[\s\S]*?;/gi)) pols.push({ kind: p[1].toLowerCase(), text: p[0], file: f });
  }
  if (!ddl) fail("route_partner_listings is never created (0489) — the route page's List me box writes to nothing");
  else {
    const sel = pols.filter((p) => p.kind === "select" || p.kind === "all");
    const pub = pols.filter((p) => /using\s*\(\s*true\s*\)/i.test(p.text));
    if (!sel.length) fail("route_partner_listings has no select policy — the owner cannot read their own listings");
    else if (pub.length) fail(`route_partner_listings has a PUBLIC policy (${pub[0].file}) — the opt-out and the block list would be walked around`);
    else if (pols.every((p) => /auth\.uid\(\)\s*=\s*user_id/.test(p.text))) ok(`route_partner_listings (${ddl}) is owner-only (${pols.length} policy(ies), each binds auth.uid() = user_id)`);
    else fail("a route_partner_listings policy does not bind auth.uid() = user_id");
    const v = need("route_partner_listings_validate");
    if (v) ((CRAG_SQL.test(v.body) && /<>\s*'peak'/.test(v.body) && /raise\s+exception/i.test(v.body)) ? ok : fail)("route_partner_listings_validate refuses a crag-family route that is not on a peak — crag partners stay area-based");
    if (v) (/route_id\s*<>\s*new\.route_id/.test(v.body) && !/tg_op\s*=\s*'INSERT'/.test(v.body) ? ok : fail)("the 30-listing cap leaves out the row being written, on every operation — an upsert fires BEFORE INSERT on an existing row, and counting it refused an EDIT at 30");
    for (const name of ["route_partner_listings_validate", "partner_areas_validate"]) { const g = fns.get(name); if (g) (/screening_match\(\s*new\.note\s*\)/.test(g.body) && /raise\s+exception/i.test(g.body) ? ok : fail)(`${name} refuses a note that matches the screening floor — every signed-in climber who finds the listing reads it`); }
    const readers = [...fns].filter(([name, f]) => /\broute_partner_listings\b/.test(f.body) && name !== "route_partner_listings_validate").map(([name]) => name);
    (readers.length === 1 && readers[0] === "partners_by_objective" ? ok : fail)(`the only function that reads route_partner_listings across climbers is partners_by_objective (found: ${readers.join(", ") || "none"})`);
    const f = fns.get("partners_by_objective");
    if (f) {
      const definer = /security\s+definer/i.test(f.head);
      const gate = /p\.discoverable\s*=\s*true/.test(f.body) && /profile_owner_blocked_me\(/.test(f.body);
      const signedIn = /auth\.uid\(\)\s+is\s+null\s+then\s+raise/i.test(f.body);
      const notSelf = /user_id\s*<>\s*auth\.uid\(\)/.test(f.body);
      (definer && gate && signedIn && notSelf ? ok : fail)(`partners_by_objective is a definer that refuses a signed-out caller, leaves the caller out, and applies discoverable + the block list to listed climbers (definer:${definer} gate:${gate} signed-in:${signedIn} not-self:${notSelf})`);
      (/\blisted\s+boolean\b/.test(f.head) && /\blisting_note\s+text\b/.test(f.head) ? ok : fail)("partners_by_objective returns listed + listing_note, so a row can say the climber LISTED themselves rather than only saved the route");
    }
  }
  const db = readDbSource(ROOT);
  for (const h of ["useMyRouteListings", "addRouteListing", "saveRouteListing", "removeRouteListing"]) {
    (new RegExp(`export (?:async )?function ${h}\\b`).test(db) ? ok : fail)(`lib/db.js exports ${h}`);
  }
  (/routeListingReaders\s*=[^\n]*"partners-by-objective"/.test(db) ? ok : fail)("listing or unlisting on a route refreshes partners-by-objective, so the route page and the finder do not show a stale list");
  const tab = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
  (/<ListMeOnRouteBox\b/.test(tab) ? ok : fail)("the route page's Find tab mounts ListMeOnRouteBox — a route that is not a crag route can be listed on");
}

// ── rule 6: what a LISTING says reaches the climber searching for it (owner note 2026-11-26) ──
// "Listing yourself and then selecting the dates and discipline -- does that last part actually work for when people are
// searching for you?" It did not: the search's type filter read the PROFILE, nothing on the searching side asked about
// dates, the card gathered the listed types and never printed them, and the note reached no read at all. Each rule
// below is one of those, pinned where it was fixed.
{
  const g = need("partner_areas_of_users");
  if (g) (/\bnote\s+text\b/.test(g.head) && /\bpa\.note\b/.test(g.body) ? ok : fail)(`partner_areas_of_users (${g.file}) returns the listing's note — the editor's "line for partners" reaches the climbers who find it`);
  for (const name of ["partners_in_area", "partners_for_my_areas", "partner_areas_of_users"]) {
    const f = fns.get(name); if (!f) continue;
    (/free_to\s*>=\s*current_date\s*-\s*1/.test(f.body) && !/free_to\s*>=\s*current_date\s+then/.test(f.body) ? ok : fail)(`${name} keeps a window until the day after it ends on the database's UTC day — current_date alone dropped a window ending today from about 4 pm Pacific`);
  }
  const lw = await import(pathToFileURL(path.join(ROOT, "lib", "listingWindow.js")).href);
  const T = "2026-11-26";
  const cases = [
    [lw.discFits([{ disciplines: ["bouldering"] }], "trad", ["trad", "sport"]), false, "a listing for bouldering only is not found by Trad, whatever the profile says"],
    [lw.discFits([{ disciplines: ["bouldering"] }], "bouldering", ["trad"]), true, "a listing for bouldering is found by Bouldering though the profile lacks it"],
    [lw.discFits([{ disciplines: [] }], "sport", ["sport"]), true, "an Any-type listing falls back to the profile (has it)"],
    [lw.discFits([{ disciplines: [] }], "sport", ["trad"]), false, "an Any-type listing falls back to the profile (lacks it)"],
    [lw.discFits([], "trad", ["trad"]), true, "a climber found with no listing is judged on the profile"],
    [lw.windowFit([{ freeFrom: "2026-11-28", freeTo: "2026-11-29" }], { from: "2026-11-29", to: "2026-11-29" }, T), "fits", "a window covering the day asked fits"],
    [lw.windowFit([{ freeFrom: "2026-12-05", freeTo: "2026-12-06" }], { from: "2026-11-28", to: "2026-11-29" }, T), "clash", "a window on other days clashes (left out)"],
    [lw.windowFit([{ freeFrom: null, freeTo: null }], { from: "2026-11-28", to: "2026-11-29" }, T), "open", "a listing with no dates stays, as open"],
    [lw.windowFit([{ freeFrom: "2026-11-20", freeTo: "2026-11-25" }], { from: "2026-11-28", to: "2026-11-29" }, T), "open", "an ENDED window reads as no window, not a clash"],
    [lw.liveWindow("2026-11-25", "2026-11-25", T), null, "the slack day the database sends is dropped on the climber's own day"],
  ];
  for (const [got, want, what] of cases) (JSON.stringify(got) === JSON.stringify(want) ? ok : fail)(`lib/listingWindow.js: ${what}`);
  const ps = readAppFile(path.join(ROOT, "lib", "PartnerSearch.jsx"));
  const rf = (ps.match(/const _realFits=function\(p\)\{[^\n]*?return true;\};/) || [""])[0];
  (/discFits\(_matched\(p\),discF,/.test(rf) && !/\.includes\(discF\)/.test(rf) ? ok : fail)("Find partners' type filter reads the LISTING that found a climber (discFits over _matched), not the profile alone");
  (/_whenFit\(p\)==="clash"\)return false/.test(rf) ? ok : fail)("Find partners' When filter leaves out a climber whose every listed window misses the days asked");
  (/aria-label="When you want to climb"/.test(ps) ? ok : fail)("Find partners offers a When control on the listing searches");
  const row = readAppFile(path.join(ROOT, "src", "components", "RealClimberRow.tsx"));
  (/first\.disciplines[^\n]*discLabel/.test(row) ? ok : fail)("the partner card PRINTS the climbing types of the listing that found them");
  (/data-listing-note/.test(row) && /_lst\[0\]\.note/.test(row) ? ok : fail)("the partner card prints the listing's note");
  (/_hit\.indexOf\(l\.areaId\)>=0/.test(row) ? ok : fail)("the partner card leads with the listing the search matched (listed_area_ids), not their first listing anywhere");
  const db = readDbSource(ROOT);
  (/note: r\.note \|\| null \}\); \}\);/.test(db) ? ok : fail)("usePartnerAreasOfUsers carries the note onto each listing");
}

{
  const rd = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
  (/const _isCragR=cragOnly;/.test(rd) ? ok : fail)("the route page asks ONE question for its layout and its partner search: _isCragR is cragOnly (waterfall ice and crag mixed were laid out as crags and searched as peaks)");
}

console.log(`\ncheck:partner-areas: ${bad ?"FAILED — " + bad + " of " + ran : "ok — " + ran + " assertion(s)"}`);
process.exit(bad ? 1 : 0);
