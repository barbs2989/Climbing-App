#!/usr/bin/env node
// check:leg-loss-regain — the trip-leg cards print the DOWNHILL on the way up and the UPHILL on the way back,
// from PUBLISHED figures only.
//
// Owner, 2026-11-14: "mt goode northeast buttress has a pretty big descent on the approach, but the stats
// don't show that", then "i dont want to have to do any of our own math, all the information should be
// online". PR #3352 measured both on the recorded track's heights; that was replaced the same day by
// routes.approach_loss_ft / return_gain_ft (0449), which the research pipeline writes with their sources in
// route_field_evidence. publishedLegClimb() (lib/tripLegs.js) only reads them. This pins, on synthetic routes:
//   1. a route with a published approach loss and return regain prints "Loss" up and "Regain" down;
//   2. the DESCENT strip carries the same Regain;
//   3. a route whose recorded track drops and climbs, but has NO published figure, prints neither —
//      nothing is measured or computed by the app;
//   4. a loop's whole-outing gain is not printed as the TRAILHEAD TO SUMMIT leg's gain; the note states it;
//   5. a scrambling route's stored gain prints (scrambling was missing from tripLegGeometry's list);
//   6. no leg card or its helper reads the track heights for a climb figure;
//   7. the two legs LINE UP (owner note, 2026-12-24): one grid, the same columns in the same order, Gain over
//      Drop and Loss over Regain, a dash where one leg has no number; the Drop is the Gain to the foot, is there
//      whenever the Gain is, and the DESCENT strip prints the same leg under the same heading.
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
import SummitLegsCard from ${j("src/components/SummitLegsCard.tsx")};
import DescentLegStrip from ${j("src/components/DescentLegStrip.tsx")};
export { publishedLegClimb } from ${j("lib/tripLegs.js")};
export const render = (which, route) => renderToStaticMarkup(React.createElement(which === "up" ? SummitLegsCard : DescentLegStrip, { route, calc: {} }));
`;
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-legloss-")), "bundle.cjs");
await build({ stdin: { contents: ENTRY, resolveDir: ROOT, loader: "js" }, bundle: true, format: "cjs", platform: "node", jsx: "automatic", loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" }, outfile: out, logLevel: "error" });
const A = require_(out);
const text = h => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

let fail = 0, ran = 0;
const ok = (label, cond, got) => { ran++; if (!cond) fail++; console.log(`  ${cond ? "ok  " : "FAIL"} ${label}${cond ? "" : `  got: ${got}`}`); };

// A recorded track going north from the trailhead: 4,400 ft -> down to 3,000 -> up to the 9,000 ft summit.
const LAT0 = 47, LNG = -121, STEP = 0.002;
const heightsUp = [];
for (let h = 4400; h > 3000; h -= 100) heightsUp.push(h);
for (let h = 3000; h <= 9000; h += 200) heightsUp.push(h);
const upPts = heightsUp.map((_, i) => [LAT0 + i * STEP, LNG]);
const summit = upPts[upPts.length - 1];
const pins = [
  { type: "Trailhead", name: "TH", lat: LAT0, lng: LNG, elev: 4400 },
  { type: "Summit", name: "Top", lat: summit[0], lng: summit[1], elev: 9000 },
];
const base = { discipline: "alpine", name: "Synthetic", gainFt: 6000, gainM: 6000 / 3.28084, lossFt: 6000, lossM: 6000 / 3.28084, waypoints: pins, outingShape: "outback", distKm: 7,
  gpxPts: [...upPts, ...upPts.slice(0, -1).reverse()], elevPts: [...heightsUp, ...heightsUp.slice(0, -1).reverse()] };

// 1-2. Published figures print.
const pub = { ...base, approachLossFt: 1600, returnGainFt: 1600 };
ok("publishedLegClimb reads the two stored columns", JSON.stringify(A.publishedLegClimb(pub)) === JSON.stringify({ upLoss: 1600, downGain: 1600 }), JSON.stringify(A.publishedLegClimb(pub)));
const card = text(A.render("up", pub));
ok("TRAILHEAD TO SUMMIT prints the published Loss", /TRAILHEAD TO SUMMIT[^]*↓ 1,600 ft Loss[^]*SUMMIT TO TRAILHEAD/.test(card), card);
ok("SUMMIT TO TRAILHEAD prints the published Regain", /SUMMIT TO TRAILHEAD[^]*↑ 1,600 ft Regain/.test(card), card);
ok("the card carries no Loss/Regain explainer (owner: too much context text, 2026-11-18)", !/Loss is the downhill|Regain is the uphill/.test(card), card);
ok("the card never claims to have measured them", !/measured/.test(card), card);
const strip = text(A.render("down", pub));
ok("the DESCENT strip carries the same Regain", /↑ 1,600 ft Regain/.test(strip), strip);

// 3. A track that drops 1,400 ft on the way in, but no published figure: nothing printed.
const bare = text(A.render("up", base));
ok("track heights alone print no Loss or Regain", !/Loss|Regain/.test(bare), bare);
ok("...and the DESCENT strip no Regain", !/Regain/.test(text(A.render("down", base))), text(A.render("down", base)));
ok("publishedLegClimb ignores the track", JSON.stringify(A.publishedLegClimb(base)) === JSON.stringify({ upLoss: null, downGain: null }), JSON.stringify(A.publishedLegClimb(base)));
ok("a stated 0 prints nothing", !/Loss|Regain/.test(text(A.render("up", { ...base, approachLossFt: 0, returnGainFt: 0 }))), "");

// 4. A loop whose stored gain is the whole outing.
const loop = { ...base, outingShape: "loop", gainFt: 10700, gainM: 10700 / 3.28084, lossFt: 10700, lossM: 10700 / 3.28084, distKm: 30 };
const lc = text(A.render("up", loop));
ok("loop: the whole outing's gain is not printed as the leg's", !/↑ 10,700 ft Gain/.test(lc), lc);
ok("loop: the note states the whole outing's gain", /whole outing gains 10,700 ft/.test(lc), lc);

// 5. Scrambling prints its gain.
const scr = { ...base, gpxPts: null, elevPts: null, discipline: "scrambling", gainFt: 3200, gainM: 3200 / 3.28084, lossFt: 2900, lossM: 2900 / 3.28084 };
ok("a scramble prints its stored gain", /TRAILHEAD TO SUMMIT ~[\d.]+ mi Distance ↑ 3,200 ft Gain/.test(text(A.render("up", scr))), text(A.render("up", scr)));

// 6. Source: the helper and the cards never read track heights for a climb figure.
for (const f of ["lib/tripLegs.js", "src/components/SummitLegsCard.tsx", "src/components/DescentLegStrip.tsx"]) {
  const src = fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\/\*[^]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  ok(`${f} does not read elevPts or measure a track`, !/elevPts|climbAlong|measuredLegClimb|recordedTrackPts/.test(src), f);
}

// 7. The legs line up. A leg's cells are read back out of the card's markup, value then label.
const legCells = (r) => { const h = A.render("up", r); if (!/data-leg-grid/.test(h)) return null;
  return text(h).split(/(?=SUMMIT TO TRAILHEAD|SUMMIT TO CAMP|TOP OF THE CLIMB TO TRAILHEAD)/).map(l => (l.match(/\b(Distance|Gain|Drop|Loss|Regain|Time)\b/g) || []).join(" ")); };
const same = (label, r, want) => { const got = legCells(r); ok(label, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got)); };
same("both legs print the same columns in the same order", base, ["Distance Gain Time", "Distance Drop Time"]);
same("Loss sits over Regain", pub, ["Distance Gain Loss Time", "Distance Drop Regain Time"]);
const lossOnly = { ...base, approachLossFt: 1600 };
same("a published Loss with no published Regain keeps its column", lossOnly, ["Distance Gain Loss Time", "Distance Drop Regain Time"]);
ok("...as a dash, never a number the app made up", /— Regain/.test(text(A.render("up", lossOnly))), text(A.render("up", lossOnly)));
// 5,700 ft is 1,737 m is 5,699 ft: the way it read before.
const odd = { ...base, gainFt: 5700, gainM: 1737, lossFt: null, lossM: null };
ok("the Drop is the Gain to the foot", /↑ 5,700 ft Gain[^]*↓ 5,700 ft Drop/.test(text(A.render("up", odd))), text(A.render("up", odd)));
ok("a larger stored loss still prints as the Drop", /↑ 5,700 ft Gain[^]*↓ 6,400 ft Drop/.test(text(A.render("up", { ...odd, lossFt: 6400, lossM: 1951 }))), text(A.render("up", { ...odd, lossFt: 6400, lossM: 1951 })));
const noKm = text(A.render("up", { ...odd, distKm: null }));
ok("an out-and-back with no distance on file still prints both", /↑ 5,700 ft Gain[^]*↓ 5,700 ft Drop/.test(noKm), noKm);
ok("a loop prints no Drop for a leg it does not have", !/Drop/.test(lc), lc);
const ice = { ...base, discipline: "ice", _dbArea: { areaType: "crag" } };
const iceCard = text(A.render("up", ice)), iceStrip = text(A.render("down", ice));
ok("the DESCENT strip carries the card's own heading", /TOP OF THE CLIMB TO TRAILHEAD/.test(iceCard) && iceStrip.startsWith("TOP OF THE CLIMB TO TRAILHEAD"), iceStrip);
ok("...and the card's own numbers", card.includes(strip), strip);

console.log(`\ncheck:leg-loss-regain: ${fail ? `${fail} of ${ran} FAILED` : `ok — the leg cards line up, and print only the published approach loss and return regain (${ran} assertions).`}`);
process.exit(fail ? 1 : 0);
