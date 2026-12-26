#!/usr/bin/env node
// check:report-leads — the log form's 2026-12-25 fixes hold, and trip reports feed the Review desk as meant.
//
//   A. lib/reportLeads.js (bundled with the app's own functions, never copied):
//      1. a lead is raised only where the page is BLANK on that fact;
//      2. typed words (a camp name, a write-up, a plan, gear notes) come only from a PUBLIC report;
//      3. two partners logging one day out are ONE party;
//      4. a climb with no reports, or a page that already has everything, raises nothing.
//   B. The form's own lists and wiring, read from the source:
//      5. every rope the form offers is one the anonymous conditions feed hands on (the newest migration that
//         defines route_private_conditions), so a private report's rope is never dropped;
//      6. the Glacier chips name the moat and the snow bridges, and each chip that warns is a hazard tag;
//      7. a section scrolls to its own top when it opens; a saved log opens on The climb; Your party holds the people;
//      8. every Completed row offers an Edit, and the desk has the section.
// No database, no browser.
import { build } from "esbuild";
import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (!c) failures++; };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-leads-")), "bundle.cjs");
await build({
  stdin: { contents: `export { reportLeads, LEAD_MIN_PARTIES, LEAD_MIN_WRITEUP } from "./lib/reportLeads.js"; export { tripRowToActivity, anonRowToActivity } from "./lib/tripReportRow.js"; export { COND_ENUMS, HAZARD_TAGS, condGroupsFor } from "./ClimbMatchCore.jsx";`, resolveDir: ROOT, loader: "js" },
  bundle: true, format: "cjs", platform: "node", jsx: "automatic", loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" }, outfile: out, logLevel: "error",
});
const { reportLeads, LEAD_MIN_WRITEUP, tripRowToActivity, anonRowToActivity, COND_ENUMS, HAZARD_TAGS, condGroupsFor } = createRequire(import.meta.url)(out);

// ── A. the leads ──
const U1 = "11111111-1111-4111-8111-111111111111", U2 = "22222222-2222-4222-8222-222222222222";
const bare = { id: "t_peak_route", name: "Test Ridge", discipline: "alpine", grade: "5.6" };
const full = { ...bare, rappels: "Three rappels down the gully.", itinerary: { days: [{ title: "Up and down", hours: 9 }] }, gear: ["Rack to 2 in"], hazards: ["Loose rock"], approach: "Walk in.", descent: "Walk off.", bivy: [{ name: "High Camp" }] };
const row = (o) => ({ id: "l" + Math.random(), user_id: U1, date_climbed: "2026-08-01", trip_report_visibility: "public", cond_tags: [], ...o });
const pub = (o) => tripRowToActivity(row(o), null), priv = (o) => anonRowToActivity({ ...row(o), reporter_key: "k" + (o.user_id || U1) });
const keys = (route, acts) => reportLeads(route, acts).map((l) => l.key).sort();
const longText = "x".repeat(LEAD_MIN_WRITEUP);

ok(keys(bare, []).length === 0, "no reports, no leads");
const everything = [
  pub({ camp_names: ["Low Camp"], nights_out: 1, rappel_count: 3, rappel_longest_m: 28, rappel_rope: "Single 60 m", gear_beta: "Rack to 2, two pickets", notes: longText, cond_tags: ["Loose rock"],
    itinerary: { days: [{ title: "Walk in", hours: 5 }, { title: "Summit and out", hours: 11 }] } }),
  pub({ user_id: U2, date_climbed: "2026-08-09", rappel_count: 3, rappel_rope: "Single 60 m", cond_tags: ["Loose rock"] }),
];
ok(JSON.stringify(keys(bare, everything)) === JSON.stringify(["camp:low camp", "gear", "hazard:loose rock", "plan", "rappels", "writeup:approach", "writeup:descent"]), "a blank page gets every kind of lead — got " + JSON.stringify(keys(bare, everything)));
ok(JSON.stringify(keys(full, everything)) === JSON.stringify(["camp:low camp"]), "a page that already has the fact raises nothing for it (only the camp its list lacks) — got " + JSON.stringify(keys(full, everything)));
ok(keys({ ...full, bivy: [{ name: "Low Camp" }] }, everything).length === 0, "a camp the list already has is not a lead");
const leadText = JSON.stringify(reportLeads(bare, everything));
ok(!leadText.includes("two pickets") && !leadText.includes(longText) && !leadText.includes("Walk in"), "a lead carries no sentence a climber wrote (gear notes, write-up, plan titles)");
const partners = [pub({ rappel_count: 2, cond_tags: ["Loose rock"] }), pub({ user_id: U2, rappel_count: 2, cond_tags: ["Loose rock"] })];
ok(keys(bare, partners).length === 0, "two partners logging the same day are one party: no rappel or hazard lead");
ok(keys(bare, [pub({ rappel_count: 2 }), pub({ rappel_count: 2, date_climbed: "2026-08-20" })]).length === 0, "one climber logging twice is one party");
const hidden = [priv({ camp_names: ["Secret Camp"], gear_beta: "words", notes: longText, itinerary: { days: [{ title: "d", hours: 3 }] }, rappel_count: 4, cond_tags: ["Rockfall observed"] }),
  priv({ user_id: U2, date_climbed: "2026-08-12", rappel_count: 4, cond_tags: ["Rockfall observed"] })];
ok(JSON.stringify(keys(bare, hidden)) === JSON.stringify(["hazard:rockfall observed", "rappels"]), "private reports count toward rappels and a hazard chip, and hand over no camp name, plan, gear note or write-up — got " + JSON.stringify(keys(bare, hidden)));
ok(reportLeads(bare, everything).every((l) => l.title.startsWith("Test Ridge: ") && l.title.length <= 300 && l.detail && l.detail.length <= 4000), "every lead names its climb and fits the worklist's columns");
ok(keys({ ...bare, discipline: "alpine" }, [pub({ cond_tags: ["Road: washout"] }), pub({ user_id: U2, date_climbed: "2026-08-03", cond_tags: ["Road: washout"] })]).length === 0, "a road report is not a hazard lead for the page");

// ── B. the form ──
const ropes = COND_ENUMS.rapRope;
ok(["Single 30 m", "Single 40 m", "Single 50 m", "Single 60 m"].every((r) => ropes.includes(r)), "the form offers 30, 40 and 50 m ropes beside 60 m");
ok(ropes.every((r) => /^Single \d+ m$/.test(r) || r === "Double ropes"), "every rope answer is one rope by its length, or double ropes");
const migs = fs.readdirSync(path.join(ROOT, "supabase/migrations")).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
const lastDef = migs.filter((f) => /create (or replace )?function public\.route_private_conditions/i.test(read("supabase/migrations/" + f))).pop();
const allowed = (/rappel_rope in \(([^)]*)\)/.exec(read("supabase/migrations/" + lastDef)) || [])[1] || "";
ok(ropes.every((r) => allowed.includes("'" + r + "'")), "every rope the form offers is handed on from a private report (" + lastDef + ")");
const glacier = (condGroupsFor({ discipline: "alpine", grade: "5.6" }).find((g) => g.group === "Glacier") || { tags: [] }).tags;
ok(glacier.some((t) => /moat/i.test(t)) && glacier.filter((t) => /snow bridge/i.test(t)).length >= 2, "the Glacier chips name the moat and the snow bridges");
ok(["Thin snow bridges", "Snow bridge collapsed", "Moats forming", "Moat wide / hard to cross"].every((t) => glacier.includes(t) && HAZARD_TAGS.has(t)), "each glacier chip that warns is a hazard tag");
ok(["Dry glacier", "Snow-covered", "Crevasses opening", "Bergschrund bridged", "Bergschrund open", "Bergschrund impassable"].every((t) => glacier.includes(t)), "no glacier chip already stored on a log was renamed or dropped");
const form = read("lib/LogAscent.jsx");
ok(/var opening=force\|\|openSec!==id;[^\n]*if\(opening\)setTimeout\([^\n]*scrollIntoView\(\{[^}]*block:"start"/.test(form), "a section that opens is scrolled to its own top");
ok(/existing&&existing\._idx!=null\)\?"climb":null\)/.test(form), "a saved log opens on The climb, where its date is");
ok(/\["party","Your party",[^\n]*\[byKey\(s7,"partners"\),byKey\(s7,"party"\)/.test(form), "Your party holds the people picker, not only a number");
ok(/METRIC_HELP=\{snow:/.test(form) && /METRIC_HELP\[k\]\?<div/.test(form), "the snow question says which ground it is about");
ok(/onAddGpxTrack&&visibility==="public"/.test(form), "only a public report offers its track for the climb's page");
const asc = read("lib/MyAscents.jsx");
ok(/const editLabel=l=>logHasReport\(l\)\?"Edit report":"Edit log";/.test(asc), "every Completed row has an Edit (Edit log or Edit report)");
const desk = read("review/ReviewDesk.jsx");
ok(/\["reportleads", "From trip reports"\]/.test(desk) && /<ReportLeadsSection \/>/.test(desk), "the Review desk has From trip reports");
ok(/getAvailableItineraries\(Object\.assign\(\{\},route,\{activity:_acts\}\)\)/.test(read("src/components/ItineraryView.tsx")), "the plan picker offers the plans other parties logged");

console.log(failures ? `\ncheck:report-leads FAILED — ${failures} finding(s).` : "\ncheck:report-leads passed.");
process.exit(failures ? 1 : 0);
