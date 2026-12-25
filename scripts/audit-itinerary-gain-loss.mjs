#!/usr/bin/env node
// audit:itinerary-gain-loss — do a trip plan's per-DAY gain and loss add up, to each other and to the route? (owner note
// 2026-12-17: "Audit all ascent and descent gain and loss per days and leg.") READ-ONLY.
//
// A stored plan is a list of days { gainFt, lossFt, hours, miles }. Four things have to hold for ANY plan, whatever the
// route, and they are read here without fetching a coordinate:
//   closure   a plan that returns to its trailhead (an out-and-back: not a traverse, loop-through or "to" route) climbs as
//             much as it drops, so sum(loss) is within 12% + 250 ft of sum(gain). A plan whose days end high is flagged
//   whole     sum of the days' gain is within 30% of the route's own gain_ft when that is a whole-outing figure
//             (loss_ft within 3% of it); the days cannot climb a different mountain than the route page prints
//   pace      a day's gain over its upper hours is at most 2,000 ft/hr and its gain per mile at most 2,500 ft/mi, the limits
//             beyond which the figure is a typo (a trail-running record climbs ~4,000 ft/hr for under an hour; no plan is that)
//   summit    no day (or the plan's first-day-to-here running height) climbs above the route's high_point_ft + 1,500 ft
//             of the trailhead: cumulative (gain - loss) from the car never exceeds high_point_ft - lowest start
// Findings are REPORTED with the route id and the day figures; nothing is written, because a stored figure is only a
// claim that a source has to settle (the audit's follow-up reads the published figure, never the app's own math).
// Usage: node scripts/audit-itinerary-gain-loss.mjs [--out=file.json] [--selftest]
import fs from "node:fs";
import { SUPABASE_URL, headers, requireServiceKey, selectAll } from "./lib/supabase-env.mjs";

const num = (v) => (v == null || v === "" || !Number.isFinite(+v) ? null : +v);
const hoursHi = (h) => { if (h == null || h === "") return null; if (typeof h === "number") return h; const m = String(h).match(/(\d+(?:\.\d)?)\s*(?:[-–]\s*(\d+(?:\.\d)?))?/); return m ? +(m[2] || m[1]) : null; };
const ONE_WAY = /traverse|loop|\bto\b|via .* to |point.to.point|descent|ski.?out|\bthru\b|link.?up|north.*to.*south|from .* to /i;

// Findings read by hand and found not to be defects, so they are not re-reported (2026-12-23). Barnes, Old Guard and
// Rimrock were judged from the plan's own day titles and notes; only Johannesburg was matched to published figures. The
// other kinds are still reported. It is keyed on the route, not its figures: if one of these plans changes, re-read it.
export const CHECKED = {
  wa_mount_barnes_scramble: { kinds: ["closure", "summit", "whole"], why: "one-way: in from Sol Duc, out at Whiskey Bend on the Elwha" },
  wa_old_guard_peak_southwest_route: { kinds: ["closure"], why: "one-way: in at Cascade Pass, out by Bachelor and Downey Creeks" },
  wa_rimrock_ridge_scramble: { kinds: ["closure"], why: "the plan stops at the Le Conte-Sentinel col on purpose; no schedule beyond it is published" },
  wa_johannesburg_mountain_northeast_rib_1951_route: { kinds: ["pace"], why: "3,500 ft in about a mile to the 7,100 ft bivy is the published figure" },
};

/** Every way one plan's gain/loss figures contradict themselves or the route; [] when they hold. */
export function gainLossFindings(route, it) {
  const out = [];
  const days = (it && Array.isArray(it.days) ? it.days : []);
  const g = days.map((d) => num(d.gainFt)), l = days.map((d) => num(d.lossFt));
  const haveG = g.filter((v) => v != null).length, haveL = l.filter((v) => v != null).length;
  if (!haveG && !haveL) return out;
  days.forEach((d, i) => {
    const at = "day " + (i + 1) + (d.title ? " (" + d.title + ")" : "");
    const hh = hoursHi(d.hours), mi = num(d.miles);
    if (g[i] != null && hh && g[i] / hh > 2000) out.push({ kind: "pace", day: i + 1, msg: at + ": " + g[i] + " ft gain in " + hh + " h is " + Math.round(g[i] / hh) + " ft/hr" });
    if (g[i] != null && mi && g[i] / mi > 2500) out.push({ kind: "pace", day: i + 1, msg: at + ": " + g[i] + " ft gain over " + mi + " mi is " + Math.round(g[i] / mi) + " ft/mi" });
    if (l[i] != null && mi && l[i] / mi > 2500) out.push({ kind: "pace", day: i + 1, msg: at + ": " + l[i] + " ft loss over " + mi + " mi is " + Math.round(l[i] / mi) + " ft/mi" });
    if (l[i] != null && hh && l[i] / hh > 3000) out.push({ kind: "pace", day: i + 1, msg: at + ": " + l[i] + " ft loss in " + hh + " h is " + Math.round(l[i] / hh) + " ft/hr" });
  });
  const sg = g.reduce((a, v) => a + (v || 0), 0), sl = l.reduce((a, v) => a + (v || 0), 0);
  const oneWay = ONE_WAY.test(route.name || "");
  if (!oneWay && haveG && haveL && haveG === days.length && haveL === days.length && Math.abs(sg - sl) > 0.12 * Math.max(sg, sl) + 250)
    out.push({ kind: "closure", msg: "returns to the trailhead but climbs " + sg + " ft and drops " + sl + " ft" });
  const rg = num(route.gain_ft), rl = num(route.loss_ft);
  if (rg && rl && Math.abs(rl - rg) / rg <= 0.03 && haveG === days.length && Math.abs(sg - rg) > 0.3 * rg + 300)
    out.push({ kind: "whole", msg: "days climb " + sg + " ft; the route page says " + rg + " ft" });
  const hp = num(route.high_point_ft);
  if (hp && haveG === days.length && haveL === days.length) {
    let run = 0, peak = 0;
    for (let i = 0; i < days.length; i++) { run += g[i] - l[i]; peak = Math.max(peak, run); }
    // run is height above the car; the high point can be at most (high_point - car) above it. The car is unknown; the
    // loosest bound is the whole high point (car at sea level), so only an impossible climb is reported
    if (peak > hp + 1500) out.push({ kind: "summit", msg: "the days leave you " + peak + " ft above the car; the high point is " + hp + " ft" });
  }
  return out;
}

if (process.argv.includes("--selftest")) {
  const eq = (a, b, m) => { if (a !== b) { console.error("selftest FAIL: " + m + " (" + a + " vs " + b + ")"); process.exit(1); } };
  const D = (gainFt, lossFt, hours, miles) => ({ gainFt, lossFt, hours, miles });
  eq(gainLossFindings({ name: "X Peak" }, { days: [D(3000, 200, "6-7", 5), D(3500, 6300, "10-12", 9)] }).length, 0, "balanced out-and-back is clean");
  eq(gainLossFindings({ name: "X Peak" }, { days: [D(3000, 0, "6-7", 5), D(3500, 600, "10-12", 9)] })[0].kind, "closure", "a returning plan that never drops is flagged");
  eq(gainLossFindings({ name: "X Traverse" }, { days: [D(3000, 0, "6-7", 5), D(3500, 600, "10-12", 9)] }).length, 0, "a traverse need not close");
  eq(gainLossFindings({ name: "X Peak" }, { days: [D(9000, 9000, "3", 8)] })[0].kind, "pace", "3000 ft/hr is a typo");
  eq(gainLossFindings({ name: "X Peak", gain_ft: 9000, loss_ft: 9000 }, { days: [D(2000, 2000, "5", 5)] })[0].kind, "whole", "days that climb a different mountain");
  console.log("audit:itinerary-gain-loss selftest ok"); process.exit(0);
}

const key = requireServiceKey();
const ids = (await selectAll("routes", "id", "itinerary=not.is.null", { pageSize: 1000, key })).map((r) => r.id);
if (!ids.length) { console.error("audit:itinerary-gain-loss FAILED — read zero plans; a short read would report a clean catalog."); process.exit(1); }
const found = []; let checked = 0, figured = 0, setAside = 0;
for (let i = 0; i < ids.length; i += 100) {
  const q = SUPABASE_URL + "/rest/v1/routes?select=id,name,discipline,gain_ft,loss_ft,high_point_ft,itinerary&id=in.(" + ids.slice(i, i + 100).map(encodeURIComponent).join(",") + ")";
  const r = await fetch(q, { headers: headers(key), signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error("STOPPED at chunk " + i + ": " + r.status + " - the database is not answering; do not retry fast");
  for (const row of await r.json()) {
    checked++;
    const ck = CHECKED[row.id];
    const f = gainLossFindings(row, row.itinerary).filter((x) => !(ck && ck.kinds.includes(x.kind)));
    if (ck) setAside++;
    if (row.itinerary && (row.itinerary.days || []).some((d) => d.gainFt != null || d.lossFt != null)) figured++;
    if (f.length) found.push({ id: row.id, name: row.name, discipline: row.discipline, findings: f, days: row.itinerary.days.map((d) => [d.gainFt, d.lossFt, d.hours, d.miles]), gain_ft: row.gain_ft, loss_ft: row.loss_ft, high_point_ft: row.high_point_ft });
  }
  await new Promise((s) => setTimeout(s, 250));
}
const by = {}; for (const x of found) for (const f of x.findings) by[f.kind] = (by[f.kind] || 0) + 1;
console.log("audit:itinerary-gain-loss — " + checked + " plans read, " + figured + " carry gain or loss figures, " + found.length + " route(s) flagged " + JSON.stringify(by) + "; " + setAside + " checked by hand (CHECKED)");
for (const x of found.slice(0, 60)) console.log("  " + x.id + ": " + x.findings.map((f) => f.kind + " — " + f.msg).join(" | "));
const outArg = process.argv.find((a) => a.startsWith("--out="));
if (outArg) fs.writeFileSync(outArg.slice(6), JSON.stringify(found, null, 1));
