// check:area-warnings — CLIMBERS' AREA WARNINGS (0662): live at once, never named, never stale, never "none" on a failed read.
//
// A signed-in climber raises a time-limited access or hazard warning on an area (owner-approved 2026-12-09, theCrag
// audit item 4). It publishes AT ONCE, marked "Reported by a climber", and also waits on the Review desk. Four promises
// ride on text in four places, and each can be broken by an edit that looks harmless:
//   1. THE RAISER IS NEVER NAMED. area_warnings_at (the one read every climber uses) returns no contributor column,
//      the restrictive policy keeps the rows themselves from the client, and the banner prints "Reported by a
//      climber" and reads no contributor field.
//   2. A WARNING CANNOT GO STALE. The shape CHECK requires an end at most 180 days after the start, the read filters
//      expired and taken-down rows, and the guard trigger caps a climber at 5 a day.
//   3. A FAILED READ IS NOT "NO WARNINGS". The hook throws its error, and the banner says it could not check.
//   4. THE DATES ARE THE CLIMBER'S. The start is today's LOCAL date (localYmd, never toISOString), and the banner's
//      dates go through shortDate (the date preference, check:date-locale).
//   Plus the wiring: the area page and a climb's Overview both draw the banner, the kinds the app offers are the kinds
//   the CHECK accepts, and the sheet claims "sent" only after the write resolves.
//
// Static text reads, no browser, no database. Every rule is PROVEN able to fail on every run: each injection case
// below edits the sources IN MEMORY and the rule it names must fail on the edited text (no file is touched).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIG_DIR = path.join(ROOT, "supabase", "migrations");
const read = (rel) => { const p = path.join(ROOT, rel); if (!fs.existsSync(p)) dead(rel + " is missing"); return fs.readFileSync(p, "utf8"); };
function dead(what) {
  console.error(`\ncheck:area-warnings FAILED — ${what}.`);
  console.error("Nothing below was checked: a scan that cannot run must never read clean.\n");
  process.exit(1);
}

// The NEWEST migration that matches `re` — what production runs once every migration is applied.
const migs = fs.readdirSync(MIG_DIR).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
if (migs.length < 500) dead(`only ${migs.length} migrations under supabase/migrations — broken walk`);
const newestWith = (re) => { for (let i = migs.length - 1; i >= 0; i--) { const t = fs.readFileSync(path.join(MIG_DIR, migs[i]), "utf8"); if (re.test(t)) return { file: migs[i], text: t }; } return null; };
const fnRe = (name) => new RegExp("create\\s+or\\s+replace\\s+function\\s+(?:public\\.)?" + name + "\\s*\\(", "i");
const pick = (name) => { const m = newestWith(fnRe(name)); if (!m) dead(`no migration defines ${name}()`); return m; };
const readFn = pick("area_warnings_at"), resolveFn = pick("resolve_area_warning"), guardFn = pick("guard_area_warning");
const shape = newestWith(/add\s+constraint\s+contributions_area_warning_shape_ck/i);
if (!shape) dead("no migration adds contributions_area_warning_shape_ck");
const policy = newestWith(/create\s+policy\s+"area warnings are read through area_warnings_at"/i);
if (!policy) dead("no migration creates the area-warning read policy");

// The SQL from `create ... function name(` up to the end of its dollar-quoted body.
const fnText = (sql, name) => {
  const m = fnRe(name).exec(sql); if (!m) return "";
  const rest = sql.slice(m.index);
  const open = rest.indexOf("$$"); if (open < 0) return rest;
  const close = rest.indexOf("$$", open + 2);
  // the grants and revokes after the body belong to it too
  const tail = rest.slice(close);
  const end = tail.search(/\n\s*(create|alter|drop|commit)\b/i);
  return rest.slice(0, close) + (end < 0 ? tail : tail.slice(0, end));
};
const constraintText = (sql) => { const i = sql.search(/add\s+constraint\s+contributions_area_warning_shape_ck/i); return i < 0 ? "" : sql.slice(i, sql.indexOf(");", i) + 2); };
const policyText = (sql) => { const i = sql.search(/create\s+policy\s+"area warnings are read through area_warnings_at"/i); return i < 0 ? "" : sql.slice(i, sql.indexOf(");", i) + 2); };

const SRC = {
  read: fnText(readFn.text, "area_warnings_at"),
  resolve: fnText(resolveFn.text, "resolve_area_warning"),
  guard: fnText(guardFn.text, "guard_area_warning"),
  shape: constraintText(shape.text),
  policy: policyText(policy.text),
  kinds: read("lib/areaWarnings.js"),
  db: read("lib/db-contributions.js"),
  banner: read("src/components/AreaWarningsBanner.tsx"),
  sheet: read("lib/AreaWarningSheet.jsx"),
  areaPage: read("src/components/AreaPage.tsx"),
  overview: read("src/components/RouteOverviewTab.tsx"),
  desk: read("lib/RouteProposals.jsx"),
};
for (const [k, v] of Object.entries(SRC)) if (!v || v.length < 40) dead(`could not read the ${k} source`);

// ── the rules: each returns a list of problems (empty = holds) ────────────────────────────────────
const RULES = {
  // 1. never named
  "read-no-contributor": (s) => {
    const ret = (/returns\s+table\s*\(([^)]*)\)/i.exec(s.read) || [])[1];
    if (!ret) return ["area_warnings_at has no RETURNS TABLE(...) list to read"];
    const out = [];
    if (/contributor|reviewed_by|user_id|author|raised_by/i.test(ret)) out.push("area_warnings_at RETURNS a column that names who raised it: " + ret.trim());
    if (/select\s+\*|c\.contributor/i.test(s.read.split(/\$\$/)[1] || "")) out.push("area_warnings_at's body selects the contributor (or *)");
    if (!/security\s+definer/i.test(s.read) || !/search_path\s*=\s*public\s*,\s*pg_temp/i.test(s.read)) out.push("area_warnings_at is not SECURITY DEFINER with search_path = public, pg_temp");
    if (!/grant\s+execute\s+on\s+function\s+(?:public\.)?area_warnings_at\s*\(text\)\s+to\s+anon\s*,\s*authenticated/i.test(s.read)) out.push("area_warnings_at is not granted to anon and authenticated (a guest must see a warning too)");
    return out;
  },
  "policy-hides-rows": (s) => /as\s+restrictive\s+for\s+select/i.test(s.policy) && /kind\s+is\s+distinct\s+from\s+'area_warning'/i.test(s.policy) && /contributor\s*=/.test(s.policy) && /can_review\(/.test(s.policy)
    ? [] : ["the area-warning read policy is not a RESTRICTIVE select limited to the raiser and a reviewer: a kept warning's row (contributor included) would be served to anyone"],
  "banner-anonymous": (s) => {
    const out = [];
    if (!/Reported by a climber/.test(s.banner)) out.push("the banner does not say \"Reported by a climber\"");
    // Code only: the file's comments say "never the contributor" in words.
    const code = s.banner.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    if (/contributor|pubName|display_?name|first_?name|username|profiles/i.test(code)) out.push("the banner reads a contributor or a person's name");
    return out;
  },
  // 2. never stale
  "shape-180": (s) => {
    const out = [];
    if (!/'ends'\)\s*<=\s*public\._ymd_or_null\(value\s*->>\s*'starts'\)\s*\+\s*180\b/.test(s.shape)) out.push("the shape CHECK does not cap ends at starts + 180 days");
    if (!/'ends'\)\s*>=\s*public\._ymd_or_null\(value\s*->>\s*'starts'\)/.test(s.shape)) out.push("the shape CHECK does not require ends >= starts");
    if (!/area_id\s+is\s+not\s+null/.test(s.shape) || !/route_id\s+is\s+null/.test(s.shape)) out.push("the shape CHECK does not require an area and no route");
    if (!/between\s+10\s+and\s+400/.test(s.shape) || !/\[\\r\\n\]/.test(s.shape)) out.push("the shape CHECK does not hold the text to 10-400 characters on one line");
    if (!/coalesce\(/.test(s.shape) || !/false\s*\)\s*\)/.test(s.shape)) out.push("the shape CHECK is not coalesced to false (a CHECK passes on NULL)");
    return out;
  },
  "kinds-agree": (s) => {
    const app = [...s.kinds.matchAll(/\["([a-z_]+)",\s*"[^"]+"\]/g)].map((m) => m[1]).sort();
    const db = ((/'kind'\s+in\s*\(([^)]*)\)/.exec(s.shape) || [])[1] || "").split(",").map((x) => x.trim().replace(/'/g, "")).filter(Boolean).sort();
    if (app.length < 3) return ["lib/areaWarnings.js lists fewer than 3 kinds — the read is broken"];
    return app.join(",") === db.join(",") ? [] : [`the kinds the app offers (${app.join(", ")}) are not the kinds the CHECK accepts (${db.join(", ")})`];
  },
  "read-filters": (s) => {
    const out = [];
    if (!/status\s*<>\s*'rejected'/.test(s.read)) out.push("area_warnings_at does not drop taken-down (rejected) warnings");
    if (!/'ends'\)\s*>=\s*current_date\b/.test(s.read)) out.push("area_warnings_at does not drop expired warnings (ends >= current_date)");
    if (!/a\.path\s*@>\s*me\.path/.test(s.read)) out.push("area_warnings_at does not walk the area's ancestors (areas.path @>)");
    if (!/order\s+by\s+c\.created_at\s+desc/i.test(s.read)) out.push("area_warnings_at is not newest first");
    return out;
  },
  "rate-limit": (s) => /n\s*>=\s*5\b/.test(s.guard) && /interval\s+'24 hours'/.test(s.guard) && /before\s+insert\s+on\s+public\.contributions/i.test(guardFn.text)
    ? [] : ["guard_area_warning no longer caps a climber at 5 warnings per rolling 24 hours (BEFORE INSERT)"],
  "resolve-admin": (s) => {
    const out = [];
    if (!/if\s+not\s+is_admin\(auth\.uid\(\)\)/.test(s.resolve)) out.push("resolve_area_warning does not require an admin");
    if (!/c\.status\s*<>\s*'pending'/.test(s.resolve)) out.push("resolve_area_warning resolves a row that is not pending");
    if (!/revoke\s+all\s+on\s+function\s+(?:public\.)?resolve_area_warning\([^)]*\)\s+from\s+public\s*,\s*anon/i.test(s.resolve)) out.push("resolve_area_warning is not revoked from public and anon");
    if (!/_notify\(who,\s*'contribution_rejected'/.test(s.resolve)) out.push("a taken-down warning does not tell the raiser");
    return out;
  },
  // 3. a failed read is not "none"
  "failed-read": (s) => {
    const out = [];
    const hook = (/export function useAreaWarnings\([\s\S]*?\n}\n/.exec(s.db) || [""])[0];
    if (!/if \(error\) throw error;/.test(hook)) out.push("useAreaWarnings does not throw its error (a failed read would read as no warnings)");
    if (!/\["area-warnings"\]/.test((/export const contributionsReaders = \[.*\];/.exec(s.db) || [""])[0])) out.push("contributionsReaders does not name [\"area-warnings\"]: a new warning would not refresh the banners");
    if (!/q\.error\)\s*return\s*<div[^>]*>\{"Couldn't check for access warnings"\}/.test(s.banner)) out.push("the banner does not say \"Couldn't check for access warnings\" on a failed read");
    return out;
  },
  // 4. the climber's dates
  "local-start": (s) => {
    const out = [];
    if (!/onSubmit\(\{[^}]*starts:\s*localYmd\(\)/.test(s.sheet)) out.push("the sheet does not send starts: localYmd() (the climber's LOCAL today)");
    if (/toISOString/.test(s.sheet) || /toISOString/.test((/export async function submitAreaWarning[\s\S]*?\n}\n/.exec(s.db) || [""])[0])) out.push("the submit reads a UTC date (toISOString)");
    return out;
  },
  "date-pref": (s) => /shortDate\(w\.created_at\)/.test(s.banner) && /shortDate\(w\.ends\)/.test(s.banner) && !/toLocaleDateString|toISOString/.test(s.banner)
    ? [] : ["the banner's dates do not go through shortDate (the climber's date preference)"],
  // wiring
  "both-pages": (s) => {
    const out = [];
    if (!/<AreaWarningsBanner areaId=\{area\.id\}/.test(s.areaPage)) out.push("the area page does not draw the banner");
    else if (s.areaPage.indexOf("<AreaWarningsBanner") < s.areaPage.indexOf("</ScreenHero>")) out.push("the area page draws the banner above the hero's end, not directly under it");
    if (!/<AreaWarningsBanner areaId=\{String\(route\.mountainId\)\}/.test(s.overview)) out.push("a climb's Overview does not draw the banner for its area");
    return out;
  },
  "sent-after-write": (s) => /const ok = await onSubmit\(/.test(s.sheet) && /if \(ok\) setSent\(true\)/.test(s.sheet) && (s.sheet.match(/setSent\(true\)/g) || []).length === 1
    ? [] : ["the sheet can claim \"sent\" before the write resolves"],
};

// ── injection cases: each edit, applied in memory, must make its rule fail ─────────────────────────
const CASES = [
  ["read-no-contributor", "read", (t) => t.replace("created_at timestamptz)", "created_at timestamptz, contributor text)")],
  ["read-no-contributor", "read", (t) => t.replace("to anon, authenticated", "to authenticated")],
  ["policy-hides-rows", "policy", (t) => t.replace("as restrictive for select", "for select")],
  ["banner-anonymous", "banner", (t) => t.replaceAll("Reported by a climber", "Reported")],
  ["banner-anonymous", "banner", (t) => t.replace("{w.text}", "{w.text}{(w as unknown as { contributor: string }).contributor}")],
  ["shape-180", "shape", (t) => t.replace("+ 180", "+ 365")],
  ["shape-180", "shape", (t) => t.replace(/,\s*false\s*\)\s*\)/, "))")],
  ["kinds-agree", "kinds", (t) => t.replace('["other", "Other hazard"],', '["other", "Other hazard"],\n  ["ice", "Ice fall"],')],
  ["read-filters", "read", (t) => t.replace("and c.status <> 'rejected'", "")],
  ["read-filters", "read", (t) => t.replace(">= current_date - 1", ">= '2000-01-01'")],
  ["rate-limit", "guard", (t) => t.replace("n >= 5", "n >= 50")],
  ["resolve-admin", "resolve", (t) => t.replace("if not is_admin(auth.uid())", "if false")],
  ["failed-read", "db", (t) => t.replace(/(export function useAreaWarnings[\s\S]*?)if \(error\) throw error;/, "$1if (error) return [];")],
  ["failed-read", "banner", (t) => t.replaceAll("Couldn't check for access warnings", "No warnings")],
  ["failed-read", "db", (t) => t.replace('[["contributions"], ["area-warnings"],', '[["contributions"],')],
  ["local-start", "sheet", (t) => t.replace("starts: localYmd()", "starts: new Date().toISOString().slice(0, 10)")],
  ["date-pref", "banner", (t) => t.replace("shortDate(w.ends)", "String(w.ends)")],
  ["both-pages", "areaPage", (t) => t.replace("<AreaWarningsBanner areaId={area.id}", "<div data-x={area.id}")],
  ["both-pages", "overview", (t) => t.replace("<AreaWarningsBanner areaId={String(route.mountainId)}", "<span data-x={String(route.mountainId)}")],
  ["sent-after-write", "sheet", (t) => t.replace("setBusy(true); setErr(null); setNeedSignIn(false);", "setBusy(true); setErr(null); setNeedSignIn(false); setSent(true);")],
];

let failures = 0;
console.log("check:area-warnings — " + readFn.file + " (read), " + shape.file + " (shape), " + guardFn.file + " (rate limit)");
for (const [name, rule] of Object.entries(RULES)) {
  const probs = rule(SRC);
  if (probs.length) { failures += probs.length; for (const p of probs) console.log("  FAIL  " + name + ": " + p); }
  else console.log("  ok    " + name);
}
let caught = 0;
for (const [name, key, edit] of CASES) {
  const edited = edit(SRC[key]);
  if (edited === SRC[key]) { failures++; console.log(`  FAIL  injection for ${name} on ${key} never landed — the case proves nothing`); continue; }
  const probs = RULES[name]({ ...SRC, [key]: edited });
  if (!probs.length) { failures++; console.log(`  FAIL  injection for ${name} on ${key} was NOT caught — the rule cannot fail`); }
  else caught++;
}
console.log(`  ok    ${caught}/${CASES.length} injection cases caught by the rule they name`);
const untested = Object.keys(RULES).filter((r) => !CASES.some((c) => c[0] === r));
if (untested.length) { failures++; console.log("  FAIL  rules with no injection case: " + untested.join(", ")); }

if (failures) { console.error(`\ncheck:area-warnings FAILED — ${failures} problem(s).\n`); process.exit(1); }
console.log(`\ncheck:area-warnings: ok — ${Object.keys(RULES).length} rules hold, each proven able to fail.\n`);
