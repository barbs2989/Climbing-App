// Day gain/loss corrections, round 2 (2026-12-23), from audit:itinerary-gain-loss. Each plan returns to its own trailhead, so
// its days must climb what they drop; the days named here did not. Compare-and-set per field: a plan is only changed when
// every field named under `before` still holds that value. Writes the old plan to a rollback JSON first, one write per 1.5 s,
// then re-reads each row and checks the new values landed. Usage: node scripts/oneoff/apply-day-gain-loss-2026-12-23.mjs [--dry]
import fs from "node:fs";
import { requireServiceKey, SUPABASE_URL, headers, patchRow } from "../lib/supabase-env.mjs";
const key = requireServiceKey();
const ROLLBACK = "scripts/rollback-day-gain-loss-2026-12-23.json";
// id -> { days: { index: { before: {...}, after: {...} } }, plan: { before: {...}, after: {...} } }
const FIX = {
  // Forbidden Peak North Ridge: the Mountaineers give 7,000 ft for the round trip; Mountain Madness give the ~1,200 ft drop from
  // Sharkfin Col onto the Boston Glacier. Day 2 climbed only 600 ft to reach a bivy ~2,500 ft above camp.
  wa_forbidden_peak_north_ridge: { days: {
    1: { before: { gainFt: 600, lossFt: 500 }, after: { gainFt: 3100, lossFt: 1200 } },
    2: { before: { gainFt: 900, lossFt: 5200 }, after: { gainFt: 900, lossFt: 5800 } },
  } },
  // Aiguille de l'M South Ridge: the plan ended at Boston Basin high camp (6,400 ft) and never walked out to the 3,200 ft trailhead.
  wa_south_ridge_6: {
    days: { 1: {
      before: { gainFt: 800, lossFt: 800, hours: 4.5, title: "Climb the South Ridge" },
      after: { gainFt: 800, lossFt: 4000, hours: 7, title: "Climb the South Ridge and hike out",
        objective: "Summit Aiguille de l'M and walk back to the car",
        note: "Make an early start, approach via snowfields to the base of the South Ridge, and climb the 5 pitches to the top. Descend via the North Ridge back to camp, with one short rappel from fixed slings. Pack up and walk the Boston Basin path back down to the trailhead, about 3,200 ft lower." },
    } },
    plan: { before: {}, after: { totalNote: "Two days: hike in to Boston Basin high camp, then climb the South Ridge, descend the North Ridge to camp and hike out to the car." } },
  },
  // Whatcom Peak South Spur: day 1 crosses Hannegan Pass (~5,000 ft) and drops to the Chilliwack ford (~2,800 ft) before climbing
  // Easy Ridge (~5,600 ft), so it loses ~2,200 ft, not 300.
  wa_south_spur: { days: {
    0: { before: { gainFt: 4600, lossFt: 300 }, after: { gainFt: 4700, lossFt: 2200 } },
  } },
  // Sherpa Peak West Ridge: from the Esmeralda trailhead (~4,300 ft) over Longs Pass (6,400 ft), down to Ingalls Creek (4,800 ft)
  // and up to the 7,400 ft bivy; summit 8,605. Day 1 is ~4,700 up and ~1,600 down; day 2 climbs back over Longs Pass on the way out.
  wa_sherpa_peak_west_ridge: { days: {
    0: { before: { gainFt: 3200, lossFt: 900 }, after: { gainFt: 4700, lossFt: 1600 } },
    1: { before: { gainFt: 1300, lossFt: 4600 }, after: { gainFt: 2800, lossFt: 5900 } },
  } },
  // Mount Meany: out and back on the North Fork Quinault (trailhead 519 ft, Sixteenmile ~2,060 ft, Low Divide 3,602 ft) to a
  // Seattle Basin camp at ~4,900 ft. Days 5 and 6 carried the walk-out's small climbs as their losses; the walk-out drops ~4,400 ft.
  wa_mount_meany_standard: { days: {
    1: { before: { gainFt: 2850, lossFt: 0 }, after: { gainFt: 2850, lossFt: 550 } },
    2: { before: { gainFt: 1600, lossFt: 0 }, after: { gainFt: 1600, lossFt: 300 } },
    4: { before: { gainFt: 0, lossFt: 300 }, after: { gainFt: 300, lossFt: 3150 } },
    5: { before: { gainFt: 0, lossFt: 600 }, after: { gainFt: 600, lossFt: 2150 } },
  } },
};
const roll = fs.existsSync(ROLLBACK) ? JSON.parse(fs.readFileSync(ROLLBACK, "utf8")) : {};
const dry = process.argv.includes("--dry");
const same = (a, b) => a === b || (a != null && b != null && String(a) === String(b));
const read = async (id) => { const r = await fetch(SUPABASE_URL + "/rest/v1/routes?select=id,itinerary&id=eq." + encodeURIComponent(id), { headers: headers(key) }); if (!r.ok) throw new Error(id + " read " + r.status); return (await r.json())[0]; };
const written = [];
for (const [id, fix] of Object.entries(FIX)) {
  const row = await read(id);
  if (!row || !row.itinerary) { console.log("SKIP " + id + ": no plan"); continue; }
  const it = JSON.parse(JSON.stringify(row.itinerary));
  let ok = true;
  for (const [i, { before, after }] of Object.entries(fix.days || {})) {
    const d = it.days[+i]; if (!d) { ok = false; break; }
    for (const [k, v] of Object.entries(before)) if (!same(d[k], v)) { ok = false; console.log("SKIP " + id + ": day " + (+i + 1) + " " + k + " is " + d[k] + ", expected " + v); }
    Object.assign(d, after);
  }
  if (fix.plan) { for (const [k, v] of Object.entries(fix.plan.before)) if (!same(it[k], v)) ok = false; Object.assign(it, fix.plan.after); }
  if (!ok) continue;
  if (dry) { console.log("DRY " + id, JSON.stringify(it.days.map((d) => [d.gainFt, d.lossFt, d.hours]))); continue; }
  if (!roll[id]) roll[id] = row.itinerary;
  fs.writeFileSync(ROLLBACK, JSON.stringify(roll, null, 1));
  const t0 = Date.now();
  await patchRow("routes", id, { itinerary: it }, { key });
  console.log("wrote " + id + " in " + (Date.now() - t0) + " ms");
  written.push([id, it]);
  await new Promise((s) => setTimeout(s, 1500));
}
for (const [id, it] of written) {
  const back = await read(id);
  const okBack = JSON.stringify(back.itinerary.days.map((d) => [d.gainFt, d.lossFt])) === JSON.stringify(it.days.map((d) => [d.gainFt, d.lossFt]));
  console.log((okBack ? "verified " : "MISMATCH ") + id);
  await new Promise((s) => setTimeout(s, 1000));
}
