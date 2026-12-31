#!/usr/bin/env node
// check:trip-figures-match — every Plan-tab section that prints a time, a distance, a gain or a drop for the
// same stretch of a route prints the SAME figure.
//
// Owner, 2026-12-25 (Pervertical Sanctuary: TRIP PROFILE read "Walk to Chasm Lake, 4.2 mi, 2,355 ft, 3.3 hr" and
// Full trip time read Approach N/A, with neither walk in its total): "make it a rule that they always have to
// match ... anything with timing has to match ... for everything ... distance too ... elevation gain and loss
// too." Measured on the catalog snapshot that day: 906 routes with a partial profile timed a walk Full trip time
// did not have, and 16 of 19 loops and traverses printed their own "Whole way up" beside a different time to
// the summit. The out-and-back profiles (755) already agreed, because their legs are a split of the route's own
// totals; this pins that too, so it cannot drift.
//
// The sections are TRIP PROFILE (lib/tripProfile.js), TRAILHEAD TO SUMMIT / SUMMIT TO TRAILHEAD and the DESCENT
// strip (summitLegs() in SummitLegsCard.tsx, which the printed route sheet reads as well), and Full trip time
// (lib/planTimes.js through Calculator.tsx). On synthetic routes of every profile kind, at three settings:
//   A. an out and back: the profile's way up IS planTimes' time to the summit and its way down IS the descent;
//      its distance, gain and drop are the route's own; its legs add up to each; the leg card prints the same
//      distance, gain, drop and times.
//   B. a partial profile (the waypoints state the walk to a lake or the base, the route stores no distance):
//      Full trip time's Approach IS the profile's "Walk to X" when the route publishes no approach time, and is
//      never less than it when it does; the Descent is never less than "Walk back from X" (plus the rappels);
//      the total holds both; the Approach tile names the place.
//   C. a loop or traverse: the profile's "Whole way up" IS planTimes' time to the summit, shared out by leg.
//   E. the walk to a camp a published approach ends at (North Ridge of Mount Baker read 4.6 hr, 3 hr and 2.5 h for one
//      walk, 2026-12-30): the profile's legs to it, the Approach tile and the camp's card print one time.
//   D. Full trip time adds up: Total trip = approach + climbing to the start + climb + descent, everywhere.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { build } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require_ = createRequire(import.meta.url);
const j = p => JSON.stringify(path.join(ROOT, p));
const ENTRY = `
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Calculator from ${j("src/components/Calculator.tsx")};
import TripProfileCard from ${j("src/components/TripProfileCard.tsx")};
import CampingPanel from ${j("src/components/CampingPanel.tsx")};
export { summitLegs } from ${j("src/components/SummitLegsCard.tsx")};
export { tripProfile, upLegHrs } from ${j("lib/tripProfile.js")};
export { approachCamp } from ${j("lib/camps.js")};
export { planTimes } from ${j("lib/planTimes.js")};
export { tripLegGeometry, fmtLegKm, fmtLegHrs } from ${j("lib/tripLegs.js")};
export { uElev } from ${j("ClimbMatchCore.jsx")};
export const calcHtml = (route) => renderToStaticMarkup(React.createElement(Calculator, { route }));
export const campHtml = (route, calc) => renderToStaticMarkup(React.createElement(CampingPanel, { route, calc }));
export const profileHtml = (route) => renderToStaticMarkup(React.createElement(TripProfileCard, { route, calc: {}, onEditWaypoints: () => {} }));
`;
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-tripfigures-")), "bundle.cjs");
await build({ stdin: { contents: ENTRY, resolveDir: ROOT, loader: "js" }, bundle: true, format: "cjs", platform: "node", jsx: "automatic", loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" }, outfile: out, logLevel: "silent" });
const A = require_(out);
const text = h => h.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

let fail = 0, ran = 0;
const ok = (label, cond, got) => { ran++; if (!cond) fail++; if (!cond) console.log(`  FAIL ${label}  got: ${got}`); };
const near = (a, b) => a != null && b != null && Math.abs(a - b) < 1e-6;

const wps = [
  { type: "Trailhead", name: "Lake Trailhead", lat: 47, lng: -121, elev: 3000, distMi: 0 },
  { type: "Camp", name: "High Camp", lat: 47.05, lng: -121, elev: 6000, distMi: 4 },
  { type: "Col", name: "The Notch", lat: 47.07, lng: -121, elev: 7000, distMi: 5 },
  { type: "Summit", name: "Top", lat: 47.08, lng: -121, elev: 9000, distMi: 6 },
];
const FT = 3.28084;
const base = { discipline: "alpine", name: "Synthetic", grade: "5.7", gainFt: 6000, gainM: 6000 / FT, lossFt: 6000, lossM: 6000 / FT, outingShape: "outback", distKm: 6 * 1.609344, waypoints: wps, gpxPts: null, elevPts: null };
const bare = { ...base, distKm: null, gainFt: null, gainM: null, lossFt: null, lossM: null, waypoints: [wps[0], wps[1], wps[2], { ...wps[3], distMi: null }] };
const ROUTES = {
  "out and back": base,
  "out and back, pitched": { ...base, pitches: 6 },
  "out and back, published legs": { ...base, pitches: 6, timing: { approachTimeHrs: 5, summitTimeHrs: 4, descentTimeHrs: 6 } },
  "partial, walk only": bare,
  "partial, pitched": { ...bare, pitches: 6 },
  "partial, a published approach longer than the walk": { ...bare, pitches: 6, timing: { approachTimeHrs: 9 } },
  "partial, a published approach shorter than the walk": { ...bare, pitches: 6, timing: { approachTimeHrs: 1 } },
  "partial, a published descent": { ...bare, pitches: 6, timing: { descentTimeHrs: 2 } },
  "partial, published summit legs": { ...bare, pitches: 6, timing: { approachTimeHrs: 1, summitTimeHrs: 4, descentTimeHrs: 1 } },
  "partial, one published whole day": { ...bare, timing: { totalHrs: 11 } },
  "loop": { ...base, outingShape: "loop", distKm: 14 * 1.609344, waypoints: [...wps, { type: "Camp", name: "Descent Camp", lat: 47.1, lng: -121.1, elev: 5000, distMi: 9 }] },
  "loop, published summit time": { ...base, outingShape: "loop", distKm: 14 * 1.609344, pitches: 8, timing: { summitTimeHrs: 10, descentTimeHrs: 5 }, waypoints: wps },
};
const SETTINGS = [{}, { fit: "advanced", pack: 30, party: 4 }, { fit: "novice", pack: 45, party: 2 }];

for (const [name, route] of Object.entries(ROUTES)) for (const calc of SETTINGS) {
  const tag = `${name} [${JSON.stringify(calc)}]`;
  const P = A.planTimes(route, calc), g = A.tripLegGeometry(route), tp = A.tripProfile(route, P, g, calc), sl = A.summitLegs(route, calc);
  // D. Full trip time adds up.
  if (!P.publishedIsWholeDay) ok(`${tag}: Total trip = approach + climb to start + climb + descent`, near(P.tripH, P.hikeH + P.climbToStartH + P.techH + P.downH), `${P.tripH} vs ${P.hikeH + P.climbToStartH + P.techH + P.downH}`);
  if (!tp.totals) { ok(`${tag}: draws a trip profile`, false, tp.reason); continue; }
  const up = tp.totals.up, down = tp.totals.down;
  const sumUp = k => tp.legs.up.reduce((s, l) => s + (l[k] || 0), 0), sumDown = k => tp.legs.down.reduce((s, l) => s + (l[k] || 0), 0);
  ok(`${tag}: the legs up add up to the way up (time, distance)`, (up.timeH == null ? sumUp("timeH") === 0 : near(sumUp("timeH"), up.timeH)) && Math.abs(sumUp("km") - up.km) < 1e-6, `${sumUp("timeH")} / ${up.timeH}`);
  if (tp.partial && P.publishedIsWholeDay) {
    // B2. One published car-to-car day: the walk has no time of its own anywhere (Mt Langley, 2026-12-25).
    ok(`${tag}: a whole-day partial profile times no leg`, tp.wholeDayH != null && near(tp.wholeDayH, P.tripH) && up.timeH == null && down.timeH == null && [...tp.legs.up, ...tp.legs.down].every(l => l.timeH == null), `${tp.wholeDayH} / ${up.timeH} / ${down.timeH}`);
    ok(`${tag}: the card prints the whole day and no leg time`, (pr => pr.includes("known only for the whole day") && !pr.includes("Their times are") && !/\d\s?hr\b/.test(pr.replace(/about [\d.]+ hr car to car/, ""))) (text(A.profileHtml(route))), text(A.profileHtml(route)).slice(0, 500));
    ok(`${tag}: its distance is still measured`, up.km > 0 && near(up.km, down.km), `${up.km}`);
  } else if (tp.partial) {
    // B.
    const published = P.storedApproachH != null || P.loneApproachH != null;
    ok(`${tag}: Approach is never less than the profile's walk in`, P.hikeH >= up.timeH - 1e-6, `${P.hikeH} < ${up.timeH}`);
    if (!published) ok(`${tag}: with no published approach, Approach IS the profile's walk in`, near(P.hikeH, up.timeH), `${P.hikeH} vs ${up.timeH}`);
    ok(`${tag}: Descent is never less than the profile's walk back`, P.downH >= down.timeH - 1e-6, `${P.downH} < ${down.timeH}`);
    ok(`${tag}: the approach has a time wherever the profile does`, P.approachTimed && P.descentTimed, `${P.approachTimed}/${P.descentTimed}`);
    const c = text(A.calcHtml(route)), pr = text(A.profileHtml(route));
    if (!published && !Object.keys(calc).length) {
      const walk = up.timeH.toFixed(1) + "hr";
      ok(`${tag}: Full trip time and TRIP PROFILE print the same walk-in hours`, c.includes("≥" + walk + " Approach") && pr.includes(walk), `${walk} | ${c.slice(0, 400)}`);
      ok(`${tag}: the Approach tile names where the walk ends`, c.includes("walk to " + tp.partial.end.name), c.slice(0, 400));
    }
  } else if (tp.oneWay) {
    // C.
    if (P.totalH > 0 && tp.wholeDayH == null) ok(`${tag}: a loop's whole way up IS the time to the summit`, near(up.timeH, P.totalH), `${up.timeH} vs ${P.totalH}`);
  } else if (tp.wholeDayH == null) {
    // A.
    ok(`${tag}: the way up IS the time to the summit`, near(up.timeH, P.totalH), `${up.timeH} vs ${P.totalH}`);
    ok(`${tag}: the way down IS the descent`, near(down.timeH, P.downH) && near(sumDown("timeH"), P.downH), `${down.timeH} vs ${P.downH}`);
    ok(`${tag}: the distance is the route's own, both ways`, near(up.km, g.legKm) && near(down.km, g.legKm), `${up.km} / ${down.km} vs ${g.legKm}`);
    ok(`${tag}: the gain and the drop are the route's own`, up.gainFt === g.gainFt && down.dropFt === g.dropFt && Math.abs(sumUp("gainFt") - g.gainFt) < 1e-6 && Math.abs(sumDown("dropFt") - g.dropFt) < 1e-6, `${up.gainFt}/${down.dropFt} vs ${g.gainFt}/${g.dropFt}`);
    const stat = (leg, k) => { const s = leg && leg[1].find(x => x[0] === k); return s ? s[1] : null; };
    const [u, d] = sl.shown;
    ok(`${tag}: the leg card prints the same distance, gain, drop and times`,
      stat(u, "Distance") === "~" + A.fmtLegKm(up.km) && stat(u, "Gain") === "↑ " + A.uElev(up.gainFt) && stat(d, "Drop") === "↓ " + A.uElev(down.dropFt)
      && stat(u, "Time") === A.fmtLegHrs(up.timeH, up.floor) && stat(d, "Time") === A.fmtLegHrs(down.timeH, down.floor), JSON.stringify(sl.shown));
  }
}
// E. The walk to camp. A 3-day plan whose day 1 is the published approach, and the camp of night 1 a leg end.
{
  const day = (title, hours) => ({ title, hours, miles: 4, gainFt: 3000 });
  const plan = { ...base, pitches: 6, timing: { approachTimeHrs: 3, summitTimeHrs: 9, descentTimeHrs: 5, totalHrs: 17 }, itinerary: { days: [day("Hike to High Camp", 3), day("Climb", 12), day("Hike out", 2)] }, bivy: [{ name: "High Camp", elev: 6000, role: "main", nights: [1, 2] }], waypoints: wps.map(w => w.type === "Camp" ? { ...w, type: "Campsite" } : w) };
  const nearer = { ...plan, waypoints: [wps[0], { type: "Water", name: "Creek", elev: 4200, distMi: 1.7 }, ...plan.waypoints.slice(1)] };
  const toHike = { ...plan, distKm: null, gainFt: null, gainM: null, itinerary: { days: plan.itinerary.days.map(d => ({ title: d.title, hours: d.hours })) }, waypoints: plan.waypoints.slice(0, 2) };
  // Hours that end on a half tenth, over several legs: Liberty Ridge printed 8.2 beside 8.3, Buckner 5.2 beside 5.3 at party 3.
  // The distances are chosen: whether the old rounding slipped depended on how the shares added up, and on these it did.
  const several = { ...plan, waypoints: [wps[0], { type: "Water", name: "Creek", elev: 3700, distMi: 0.5 }, { type: "Junction", name: "Fork", elev: 4500, distMi: 1.6 }, { type: "Pass", name: "Gap", elev: 5400, distMi: 3.2 }, ...plan.waypoints.slice(1)] };
  const hours = h => ({ ...several, timing: { ...plan.timing, approachTimeHrs: h, totalHrs: h + 14 }, itinerary: { days: [day("Hike to High Camp", h), ...plan.itinerary.days.slice(1)] } });
  // The day names its camp, and that beats the camp marked main (Kautz Glacier: "Paradise to Camp Hazard").
  const two = { ...plan, bivy: [{ name: "Low Castle", elev: 5000, role: "main", nights: [1] }, { name: "High Camp", elev: 6000, role: "route", nights: [1] }], waypoints: [wps[0], { type: "Campsite", name: "Low Castle", elev: 5000, distMi: 3 }, ...plan.waypoints.slice(1)] };
  const end = r => { const e = A.approachCamp(r, A.planTimes(r, {})); return e && e.name; };
  const days1 = d => ({ ...two, itinerary: { days: [{ ...plan.itinerary.days[0], ...d }, ...plan.itinerary.days.slice(1)] } });
  ok("camp: the approach ends at the camp the day's title names, not the main one", end(two) === "High Camp", end(two));
  ok("camp: ...at the main one when the day names none", end(days1({ title: "Hike in" })) === "Low Castle", end(days1({ title: "Hike in" })));
  const apart = { ...days1({ title: "Hike in", objective: "Reach High Camp" }), bivy: [two.bivy[0], { ...two.bivy[1], nights: [] }] };
  ok("camp: ...and at neither when only the objective names one that the nights do not", end(apart) === null, end(apart));
  const HALF = [...SETTINGS, ...[3, 4, 5, 6].map(party => ({ party }))];
  for (const [name, route, legs] of [["8.25 hr over four legs", hours(8.25), 4], ["5 hr over four legs", hours(5), 4], ["two camps, the farther named", two, 2], ["one leg to camp", plan, 1], ["two legs to camp", nearer, 2], ["a partial profile that stops at camp", toHike, 1], ["a loop", { ...plan, outingShape: "loop", distKm: 14 * 1.609344 }, 1]]) for (const calc of HALF) {
    const tag = `camp, ${name} [${JSON.stringify(calc)}]`;
    const P = A.planTimes(route, calc), tp = A.tripProfile(route, P, A.tripLegGeometry(route), calc);
    if (!tp.legs) { ok(`${tag}: draws a trip profile`, false, tp.reason); continue; }
    const hrs = A.upLegHrs(tp), to = a => a.slice(0, legs).reduce((s, h) => s + h, 0), camp = text(A.campHtml(route, calc));
    ok(`${tag}: the legs to camp ARE the published approach`, near(to(tp.legs.up.map(l => l.timeH)), P.hikeH), `${to(tp.legs.up.map(l => l.timeH))} vs ${P.hikeH}`);
    ok(`${tag}: ...and print the Approach tile's hours`, to(hrs).toFixed(1) === P.hikeH.toFixed(1), `${hrs} vs ${P.hikeH}`);
    ok(`${tag}: the camp card prints them too`, camp.includes("\u2248" + P.hikeH.toFixed(1).replace(/\.0$/, "") + " h walk in"), camp.slice(0, 400));
    if (!tp.partial) ok(`${tag}: the whole way up is still the time to the summit`, near(tp.legs.up.reduce((s, l) => s + l.timeH, 0), P.totalH) && hrs.reduce((s, h) => s + h, 0).toFixed(1) === P.totalH.toFixed(1), `${hrs} vs ${P.totalH}`);
  }
}
console.log(`\ncheck:trip-figures-match: ${fail ? `${fail} of ${ran} FAILED` : `ok — trip profile, the leg cards and Full trip time print the same time, distance, gain and drop on every profile kind (${ran} assertions).`}`);
process.exit(fail ? 1 : 0);
