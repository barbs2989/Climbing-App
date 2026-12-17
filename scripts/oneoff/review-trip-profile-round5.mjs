// READ-ONLY reviewer for trip-profile ROUND 5 (research-data/trip-profile-2026-12-16/results9/), the rules rounds
// 2-3 learned by hand, applied before apply-trip-profile-new-waypoints.mjs sees a file:
//   - a place on the disputed list (sources disagree, or the only figure was derived) is dropped on every route;
//   - a figure whose note reads as an estimate ("about", "approx", "roughly", "~", "or so") or as one person's GPS
//     track (Strava, Gaia, "my GPS") is dropped: not a published figure;
//   - CROSS-ROUTE: one place from one trailhead stated more than 5% apart on two routes is dropped on every route
//     that passes it (all results files read together, earlier rounds' results included);
//   - a list left with only its Trailhead is emptied.
// Writes the cleaned arrays to --out DIR (same file names) and prints every drop with its reason.
//   node scripts/oneoff/review-trip-profile-round5.mjs --out DIR [--also ../trip-profile-2026-12-02/results*/*.json] results9/*.json
import fs from "fs";
import path from "path";

const args = process.argv.slice(2);
const OUT = args[args.indexOf("--out") + 1];
const ai = args.indexOf("--also");
const also = [], files = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--out") { i++; continue; }
  if (args[i] === "--also") continue;
  // An earlier round's results file (by its folder) is read for the cross-route check only, never rewritten.
  (ai >= 0 && /trip-profile-2026-1(1-26|2-02)\/|trip-profile-2026-12-16\/reviewed\//.test(args[i]) ? also : files).push(args[i]);
}
if (!OUT || !files.length) { console.error("usage: --out DIR [--also earlier.json ...] results.json ..."); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });

const DISPUTED = /big sandy lake|jackass pass|lonesome lake|north lake|crater lake|shadow lake|crystal lake|death canyon switchback|sam mack meadow|palisade glacier moraine|moraine camp|amphitheater lake|hell roaring lake|chicago basin|black lake/i;
const ESTIMATE = /\babout\b|\bapprox|\broughly\b|~|\bor so\b|\bestimat|\bstrava\b|\bgaia\b|\bmy gps\b|\bgps track\b/i;
/* Read by hand: the figure itself is stated plainly; the note's "about" describes ANOTHER source it set aside
   (name|distMi -> why). Added only after reading the note. */
const ALLOW = new Map([
  ["upper boy scout lake|2.6", "Forest Service trail sheet states 2.6; 'about' is the other guides"],
  ["chasm lake|4.2", "the fixed NPS figure"],
  ["colchuck lake|4", "Forest Service states 4 mi"],
  ["bishop pass|5.5", "stated 5.5; the snippets' 5.7 is within 5%"],
  ["banshee wall|1.8", "MP states the hike is 1.8 mi"],
  ["end of the goat mountain trail on the ridge|4.1", "half of WTA's stated 8.2 mi round trip; 'about' is the height"],
  ["saddle junction|2.4", "stated 2.4 mi"],
  ["mount thielsen|5", "Forest Service calls the trail five miles"],
]);
const norm = (s) => String(s || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const thOf = (it) => norm(((it.waypoints || []).find((w) => w.type === "Trailhead") || {}).name || it.trailhead);

const load = (f) => { try { const j = JSON.parse(fs.readFileSync(f, "utf8")); return Array.isArray(j) ? j : []; } catch (e) { console.error(`${f}: ${e.message}`); return []; } };
const ours = files.map((f) => ({ f, items: load(f) }));
// Every figure for (trailhead, place), across this round and the earlier ones.
const seen = new Map();
for (const it of [...ours.flatMap((o) => o.items), ...also.flatMap(load)]) {
  const th = thOf(it);
  for (const w of it.waypoints || []) {
    if (!w || w.type === "Trailhead" || w.distMi == null) continue;
    const k = th + "|" + norm(w.name);
    (seen.get(k) || seen.set(k, []).get(k)).push(Number(w.distMi));
  }
}
const split = new Set([...seen].filter(([, ds]) => Math.max(...ds) > Math.min(...ds) * 1.05).map(([k]) => k));

let kept = 0, emptied = 0, drops = 0;
for (const { f, items } of ours) {
  const out = [];
  for (const it of items) {
    const th = thOf(it), why = [];
    const wps = (it.waypoints || []).filter((w) => {
      if (!w) return false;
      if (w.type === "Trailhead") return true;
      if (DISPUTED.test(w.name)) { why.push(`${w.name}: disputed place`); return false; }
      if (ESTIMATE.test(String(w.note || "")) && !ALLOW.has(String(w.name).toLowerCase() + "|" + Number(w.distMi))) { why.push(`${w.name}: note reads as an estimate or a GPS track`); return false; }
      if (split.has(th + "|" + norm(w.name))) { why.push(`${w.name}: stated differently on another route from this trailhead`); return false; }
      return true;
    });
    drops += why.length;
    if (why.length) console.log(`  ${it.id}: ${why.join("; ")}`);
    const real = wps.filter((w) => w.type !== "Trailhead");
    if (!real.length) { out.push({ id: it.id, waypoints: [], unresolved: [it.unresolved, why.length ? "review: " + why.join("; ") : ""].filter(Boolean).join(" | ") }); if ((it.waypoints || []).length) emptied++; continue; }
    out.push({ ...it, waypoints: wps });
    kept++;
  }
  fs.writeFileSync(path.join(OUT, path.basename(f)), JSON.stringify(out, null, 1) + "\n");
}
console.log(`review: ${kept} routes keep points, ${emptied} emptied on review, ${drops} points dropped`);
