// check:one-home — a rule or a fact the app states in one place stays in one place. Each entry below was written out
// in several files, and the copies had started to differ (five values for the Earth's radius). A copy outside its home
// fails here; comments do not count.
import fs from "fs";
import path from "path";
import { blankComments } from "./lib/blank-comments.mjs";
import { milesBetween, kmApart, metresBetween } from "../lib/geo.js";

const RULES = [
  { what: "the distance between two points", home: "lib/geo.js", use: "kmBetween / kmApart / metresBetween / milesBetween",
    copy: /\b(6371|3958|3959|12742|111320|110540|111111)(\.\d+)?\b/,
    // the magnetic-model radii are the World Magnetic Model's own constants, not a distance
    allow: ["lib/declination.js"] },
  { what: "a unit conversion factor", home: "lib/unitFactors.js", use: "FT_PER_M / KM_PER_MI / FT_PER_MI / MM_PER_IN",
    copy: /(?<![\w.])(3\.28\d*|0?\.3048|1\.609\d*|1609\.3\d*|0?\.6213\d*|2\.54|25\.4)(?![\w.])/, allow: [] },
  { what: "the ticks that are not a completed climb", home: "lib/ticks.js", use: "isCompletedTick / NOT_A_COMPLETION",
    // a list or a lookup naming a fall next to a hang, or a list of the ones that count
    copy: /"?Fell"?(:1)?,\s*"?Hung"?(:1)?,\s*"?Project|"?Redpoint"?:\s*1\b/, allow: [] },
  { what: "the month names", home: "lib/months.js", use: "MONTHS_SHORT / MONTHS_LONG", copy: /"January",\s*"February"|"Jan",\s*"Feb"/, allow: [] },
  { what: "how a stored day is written for a climber", home: "ClimbMatchCore.jsx", use: 'dayText(day, "day" | "weekday" | "full" | "long" | "dow" | "dowLong")',
    copy: /new Date\([^()]*\+ ?"T12:00(:00)?Z?"\)\.toLocaleDateString\(DLOCALE,/, holds: /function dayText\(/, allow: [] },
  { what: "who is signed in", home: "lib/sessionUid.js", use: "sessionUid()",
    copy: /auth\.get(Session|User)\(\)/,
    // the session itself, a token, or a read that must fail loudly when the session cannot be read: not just the id
    allow: ["lib/db-moderation.js", "lib/db-search.js", "lib/GpsSubmissionModal.jsx", "src/AuthContext.tsx", "lib/auth.js"] },
  { what: "which season a month falls in", home: "lib/seasonName.js", use: "seasonOfMonth / seasonName", copy: /<= ?[45] ?\? ?"[sS]pring"/, allow: [] },
  { what: "what a grade scale is called", home: "lib/discLabels.js", use: "SCALE_LABELS", copy: /yds: ?"Roped climbing"/, allow: [] },
  { what: "who may be listed on the partner search (nobody blocked, never yourself)", home: "lib/PartnerSearch.jsx", use: "_mayList", copy: /_mayList=function/, allow: [], once: /_blockedIds\.has\(String\(p\.id\)\)/ },
];

let bad = 0;
const fail = (m) => { bad++; console.error("FAIL: " + m); };
const files = ["ClimbMatch.jsx", "ClimbMatchCore.jsx", "RouteDetail.jsx"];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.posix.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(jsx?|tsx?)$/.test(e.name)) files.push(p); } };
walk("lib"); walk("src");
if (files.length < 400) fail("read only " + files.length + " app files: the walk is broken, so this proved nothing");

for (const f of files) {
  const raw = fs.readFileSync(f, "utf8");
  const rules = RULES.filter((r) => f !== r.home && !r.allow.includes(f) && r.copy.test(raw));
  if (!rules.length) continue;
  const lines = blankComments(raw).split("\n");
  for (const r of rules) lines.forEach((l, i) => { const m = l.match(r.copy); if (m) fail(f + ":" + (i + 1) + " writes out " + r.what + " again (" + m[0] + "). Use " + r.use + " from " + r.home + "."); });
}
// each rule still has its home, holding what it is home to
for (const r of RULES) if (!(r.holds || r.copy).test(fs.readFileSync(r.home, "utf8"))) fail(r.home + " no longer holds " + r.what);

// ...and inside its own file the rule is not written out a second time
for (const r of RULES) if (r.once && r.once.test(fs.readFileSync(r.home, "utf8"))) fail(r.home + " writes out " + r.what + " again beside its own test. Use " + r.use + ".");

// the distance itself: one degree of latitude, both ways of giving a point, and a known pair
const near = (a, b, tol, what) => { if (!(Math.abs(a - b) <= tol)) fail(what + ": " + a + ", expected " + b); };
near(kmApart({ lat: 47, lng: -121 }, { lat: 48, lng: -121 }), 111.195, 0.01, "one degree of latitude in km");
near(metresBetween([47, -121], [48, -121]), 111195, 10, "a point given as [lat, lng]");
near(milesBetween({ lat: 47.6062, lng: -122.3321 }, { lat: 45.5152, lng: -122.6784 }), 145.4, 0.5, "Seattle to Portland in miles");
near(metresBetween([47, -121], [47, -121]), 0, 0, "a point to itself");

if (bad) process.exit(1);
console.log("one-home OK: " + RULES.length + " rule(s), " + files.length + " files");
