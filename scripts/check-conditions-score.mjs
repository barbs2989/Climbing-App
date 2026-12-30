#!/usr/bin/env node
// check:conditions-score — the crag CONDITIONS SCORE says only what it measured, and adds up.
//
// The score (lib/conditionsScore.js) turns a forecast into stars. A number like that is the easiest
// thing in the app to make dishonest without anyone noticing: a missing input silently scored as 0
// (every crag with no aspect on file would read a star worse) or as a pass (it would read a star
// better), a headline that is not the sum of the rows printed under it, or a score shown on an ice
// route whose conditions it cannot judge. So this asserts, against FIXTURES with known answers:
//
//   1. ARITHMETIC — every hour's points are exactly the sum of its factor rows, and its stars are
//      exactly 5 × points / measured points. The card prints both, so they must agree.
//   2. NOT MEASURED — with no wall direction, sun/shade is LEFT OUT (listed in `missing`, the max
//      drops to 85), never scored 0 and never scored full.
//   3. DIRECTION — a dry, mild, still day beats the same day just after rain; sandstone 30 h after
//      rain is wetter than granite 30 h after rain (DRY_HOURS 48 vs 12); a south wall is lit at
//      solar noon and a north wall is not.
//   4. REACH — RouteDetail gives ConditionsScoreCard its OWN tab (sub-tab `forecast`, labelled
//      "Conditions"; Send Reports stays separate — owner decision 2026-10-07), the card renders a row
//      for EVERY factor in WEIGHTS, says "not measured" for a missing one, refuses to show stars
//      when the fetch failed, and is gated to crag disciplines only — never alpine, scrambling,
//      mountaineering, ice or mixed (a user decision, 2026-10-07).
//   5. ROCK — a route's own rock outranks its crag's, and no rock type is labelled "(mapped)" (owner, 2026-10-15).
//   6. ONE SURFACE — Best day to climb was removed 2026-11-05; the route card is the score's one reader.
//   7. CAPS AND INPUTS — rain, still-wet rock, wet sandstone, dew point and smoke CAP the stars with
//      a named reason; drizzle counts; hours already gone are not offered; drying scales with the
//      rain that fell; local time survives DST; prefs reach the score and live in ONE store that
//      Settings and the route card share; the card renders every section and honesty line.
//
// Needs no network and no credentials.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { localFn, localDayStart, scoreForecast, WEIGHTS, CRAG_SCORE_DISCIPLINES, aspectBearing, sunPosition, starsLabel, frictionOf, aqiCategory, seepRisk, WET_BANDS, DRY_RATE, mergeMeasuredRain, monthFit, TEMP_BANDS } from "../lib/conditionsScore.js";
import { routeRock, rockName, DRY_HOURS } from "../lib/rockType.js";
import { readAppFile } from "./lib/guard-sources.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failed = 0;
const ok = (m) => console.log("  ok    " + m);
const fail = (m) => { failed++; console.log("  FAIL  " + m); };

// A forecast fixture: 3 past days + 7 ahead, hourly, local time = UTC (offset 0) at 37°N 0°E so
// solar noon is ~12:00 local. `rainAt` lists the hour indexes that rain.
const NOW = Date.parse("2026-06-10T08:00:00Z");
function fixture({ temp = 60, rh = 35, wind = 4, gust = 6, cloud = 0, pop = 0, rainAt = [], rainAmt = 0.2, noHumidity = false, dew = null } = {}) {
  const time = [], T = [], RH = [], P = [], POP = [], CL = [], W = [], G = [], D = [];
  const start = Date.parse("2026-06-07T00:00:00Z");
  for (let i = 0; i < 240; i++) {
    time.push(new Date(start + i * 3600e3).toISOString().slice(0, 16));
    T.push(temp); RH.push(noHumidity ? null : rh); P.push(rainAt.includes(i) ? rainAmt : 0); POP.push(pop); CL.push(cloud); W.push(wind); G.push(gust); D.push(dew);
  }
  return { utc_offset_seconds: 0, hourly: { time, temperature_2m: T, relative_humidity_2m: RH, dew_point_2m: D, precipitation: P, precipitation_probability: POP, cloud_cover: CL, wind_speed_10m: W, wind_gusts_10m: G } };
}
const WALL = { lat: 37, lng: 0, aspect: "South", family: "granite", discipline: "sport" };
const today = (s) => s.days[0];
const at = (s, hr) => today(s).hours.find((h) => h.hr === hr);

console.log("check:conditions-score");

// 1. ARITHMETIC
{
  const s = scoreForecast(fixture({ rainAt: [60, 80, 81] }), WALL, null, NOW);
  let bad = 0, n = 0;
  for (const d of s.days) for (const h of d.hours) {
    n++;
    const sum = Object.keys(WEIGHTS).reduce((a, k) => a + (h.factors[k] ? h.factors[k].pts : 0), 0);
    const max = Object.keys(WEIGHTS).reduce((a, k) => a + (h.factors[k] ? WEIGHTS[k] : 0), 0);
    const capAt = h.caps.length ? Math.min(...h.caps.map((c) => c.stars)) : Infinity;
    if (sum !== h.pts || max !== h.max || Math.abs(h.rawStars - 5 * h.pts / h.max) > 1e-9 || Math.abs(h.stars - Math.min(h.rawStars, capAt)) > 1e-9) bad++;
    for (const c of h.caps) if (!c.why) bad++;
    for (const k of Object.keys(WEIGHTS)) if (h.factors[k] && !Number.isInteger(h.factors[k].pts)) bad++;
  }
  if (n && !bad) ok(`${n} hours: every headline is exactly the sum of its whole-point rows, stars = min(5 × points / measured, its named cap)`);
  else fail(`${bad} of ${n} hours print a total their own rows do not add up to`);
  const W = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
  if (W === 100) ok("the five weights total 100, so 'x of 100 points' is literal");
  else fail(`the weights total ${W}, not 100`);
}

// 2. NOT MEASURED
{
  const s = scoreForecast(fixture(), { ...WALL, aspect: null }, null, NOW);
  const h = at(s, 12);
  if (h && !h.factors.sun && h.missing.includes("sun") && h.max === 100 - WEIGHTS.sun) ok("no wall direction: sun/shade is LEFT OUT (max 85), not scored 0 or full");
  else fail(`no wall direction should leave sun/shade out; got factor=${JSON.stringify(h && h.factors.sun)} max=${h && h.max}`);
  const s2 = scoreForecast(fixture({ noHumidity: true }), WALL, null, NOW);
  const h2 = at(s2, 12);
  if (h2 && !h2.factors.humidity && h2.missing.includes("humidity")) ok("no humidity value: humidity is LEFT OUT and listed as missing");
  else fail("a missing humidity value was scored instead of left out");
  if (aspectBearing("N and S faces") === null && aspectBearing("Various") === null) ok("several or no wall directions read as unknown, not as the first one named");
  else fail("an ambiguous aspect was read as one direction");
}

// SUN MELTS SNOW ON THE WALL (owner, 2026-12-09, round 6): Rifle sat at 1 star "Snow on the rock" through three sunny
// days below 32 F. Now each hour the wall is LIT at 20 F or more melts SNOW_SUN_MELT: at 28 F the same snow clears a
// sunlit south wall before a north one, and a wall whose aspect is unknown keeps it (no sun melt without an aspect).
{
  const snowy28 = () => { const f = fixture({ temp: 28, rainAt: [54, 55, 56, 57], rainAmt: 0.1 }); f.hourly.snowfall = f.hourly.precipitation.map((p) => p * 12); return f; };
  const clearAt = (aspect) => { const s = scoreForecast(snowy28(), { ...WALL, aspect }, null, NOW); const h = s.days.flatMap((d) => d.hours).find((x) => !x.factors.dry.snowLies); return h ? h.utc : Infinity; };
  const south = clearAt("South"), north = clearAt("North"), none = clearAt(null);
  if (south < north && north < Infinity && none === Infinity) ok(`at 28 F, snow on a sunlit south wall clears first (${new Date(south).toISOString().slice(5, 13)}), a north wall later (${new Date(north).toISOString().slice(5, 13)}), and a wall with no aspect keeps it`);
  else fail(`sun melt: south ${south}, north ${north}, no aspect ${none}`);
}

// 3. DIRECTION
{
  const dry = at(scoreForecast(fixture(), WALL, null, NOW), 12);
  const wet = at(scoreForecast(fixture({ rainAt: [78] }), WALL, null, NOW), 12); // rained 06:00 today
  if (dry && wet && dry.stars > wet.stars && wet.factors.dry.pts < dry.factors.dry.pts) ok(`a dry day (${dry.stars.toFixed(2)}) beats the same day six hours after rain (${wet.stars.toFixed(2)})`);
  else fail("rain six hours ago did not lower the score");
  // SNOW ON THE ROCK (audit 2026-12-02): City of Rocks' 8.5 in of forecast snow read as rain, and the next cold day
  // scored 2.7 stars with the rock buried. Snow that fell yesterday at 28 F still lies at noon today: capped at 1,
  // "Snow on the rock", no drying credit; the same snow in 60 F air melts and the rock dries as after rain.
  {
    const snowy = (temp) => { const f = fixture({ temp, rainAt: [54, 55, 56, 57], rainAmt: 0.1 }); f.hourly.snowfall = f.hourly.precipitation.map((p) => p * 12); return f; };
    const cold = scoreForecast(snowy(28), WALL, null, NOW), warm = scoreForecast(snowy(60), WALL, null, NOW);
    const cNoon = at(cold, 12), wNoon = at(warm, 12), fell = cold.days.flatMap((d) => d.hours).find((h) => h.factors.dry && h.factors.dry.raining);
    const capOf = (h) => (h.caps || []).map((c) => c.why).join("|");
    if (cNoon && cNoon.stars <= 1 && /Snow on the rock/.test(capOf(cNoon)) && cNoon.factors.dry.snowLies && cNoon.factors.dry.frac === 0 && wNoon && !wNoon.factors.dry.snowLies && !/Snow/.test(capOf(wNoon)) && (!fell || /Snow in the past hour/.test(capOf(fell))))
      ok(`snow that fell yesterday at 28 F still lies at noon (${cNoon.stars.toFixed(2)} stars, "Snow on the rock"); at 60 F it melts and the rock dries`);
    else fail(`snow on the rock: cold noon ${cNoon && cNoon.stars} [${cNoon && capOf(cNoon)}], warm noon [${wNoon && capOf(wNoon)}], the snowing hour [${fell && capOf(fell)}]`);
    const fcS = readAppFile(path.join(ROOT, "lib", "forecast.js")), cragFn = (fcS.match(/export function fetchCragForecast\([\s\S]*?\n}\n/) || [""])[0];
    if (/precipitation,snowfall,/.test(cragFn) && /return capSnowToWater\(j\)/.test(cragFn)) ok("the crag read asks for snowfall and holds it to its own water");
    else fail("fetchCragForecast no longer asks for snowfall, or no longer holds it to its water (capSnowToWater)");
  }
  // 30 h after rain: granite (12 h) is dry, sandstone (48 h) is not.
  const fx = fixture({ rainAt: [54] }); // 06:00 yesterday -> 30 h before 12:00 today
  const gr = at(scoreForecast(fx, WALL, null, NOW), 12), ss = at(scoreForecast(fx, { ...WALL, family: "sandstone" }, null, NOW), 12);
  if (DRY_HOURS.sandstone > DRY_HOURS.granite && gr.factors.dry.pts === WEIGHTS.dry && ss.factors.dry.pts < WEIGHTS.dry) ok(`30 h after rain: granite is dry (${gr.factors.dry.pts}/${WEIGHTS.dry}), sandstone is not yet (${ss.factors.dry.pts}/${WEIGHTS.dry})`);
  else fail(`rock family did not change drying: granite ${gr.factors.dry.pts}, sandstone ${ss.factors.dry.pts}`);
  const noon = Date.parse("2026-06-10T12:00:00Z");
  const sun = sunPosition(37, 0, noon);
  if (sun.alt > 60 && Math.abs(sun.az - 180) < 10) ok(`solar noon at 37°N in June: sun ${sun.alt.toFixed(0)}° up, azimuth ${sun.az.toFixed(0)}°`);
  else fail(`solar position is off: alt ${sun.alt.toFixed(1)} az ${sun.az.toFixed(1)}`);
  const south = at(scoreForecast(fixture(), WALL, null, NOW), 12), north = at(scoreForecast(fixture(), { ...WALL, aspect: "North" }, null, NOW), 12);
  if (south.lit === true && north.lit === false) ok("at noon a south wall is lit and a north wall is in shade");
  else fail(`wall lighting is wrong at noon: south lit=${south.lit}, north lit=${north.lit}`);
}

// 4. REACH
{
  const src = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
  const mask = src.replace(/\/\*[\s\S]*?\*\//g, "");
  /* Since 2026-12-02 (owner) the Conditions tab is on EVERY route and its head card
     is chosen by discipline: the alpine FLAGS card (lib/AlpineConditionsCard.jsx, held by check:alpine-conditions)
     where showAlpineCond, the star score where showScore; aid by lib/alpineConditions.js aidCard (big wall: flags; else stars). What this guard keeps true is that the
     STARS stay off alpine routes: the two sets stay disjoint, and the head card is picked from them in that order. */
  const head = /tab==="forecast"\?<div>\{showAlpineCond\?<AlpineConditionsCard [^>]*\/>:showScore\?<ConditionsScoreCard route=\{route\} mtn=\{mtn\}[^\n]*?\/>:null\}/.test(mask);
  if (head && /\["forecast","Conditions"\]/.test(mask)) ok("ConditionsScoreCard heads the Conditions tab (sub-tab `forecast`) where the score applies");
  else fail("ConditionsScoreCard is no longer the head of the Conditions tab (sub-tab `forecast`) on scored routes");
  if (/\.filter\(x=>x\[0\]==="planner"\?showPlan:true\)/.test(mask) && /const showScore=CRAG_SCORE_DISCIPLINES\.includes\(catOf\(route\)\)\|\|aidCard\(route,catOf\(route\)\)==="crag"/.test(mask) && /const showAlpineCond=!showScore&&\(ALPINE_COND_DISCIPLINES\.includes\(catOf\(route\)\)\|\|aidCard\(route,catOf\(route\)\)==="alpine"\)/.test(mask)) ok("the Conditions tab is on every route, and the flags only where the score is not");
  else fail("the Conditions tab is gated again, or the score and flag sets are no longer disjoint");
  /* The alpine branch itself, cut out and read on its own (review of #4160): the head regex above cannot tell an alpine
     branch that ALSO mounts the stars (`showAlpineCond?<><AlpineConditionsCard/><ConditionsScoreCard/></>:...`) from a
     moved anchor, so this reads the text between `showAlpineCond?` and the `:showScore?` that ends it. */
  const fa = mask.indexOf('tab==="forecast"?<div>{showAlpineCond?');
  const fb = fa < 0 ? -1 : mask.indexOf(":showScore?", fa);
  if (fa < 0 || fb < 0 || fb - fa > 4000) fail("ANCHOR LOST: the Conditions head (flags, else score, else nothing) was not found");
  else if (/ConditionsScoreCard/.test(mask.slice(fa, fb))) fail("the alpine branch of the Conditions head mounts the star score — stars belong to crag routes only");
  else ok("the alpine branch of the Conditions head never mounts the star score");
  const card = (mask.match(/function ConditionsScoreCard\([\s\S]*?\n}\n/) || [""])[0];
  if (!card) fail("ANCHOR LOST: function ConditionsScoreCard not found");
  else {
    const keys = (card.match(/const facKeys=\[([^\]]*)\]/) || [, ""])[1].match(/"(\w+)"/g) || [];
    const have = keys.map((k) => k.replace(/"/g, ""));
    const lost = Object.keys(WEIGHTS).filter((k) => !have.includes(k));
    if (!lost.length) ok(`the card has a row for every factor (${have.join(", ")})`);
    else fail(`the card has no row for: ${lost.join(", ")} — those points would be counted and never shown`);
    if (/Not measured, so left out of the score/.test(card)) ok("the card names what was not measured");
    else fail("the card no longer says what was left out of the score");
    if (/wx&&wx\.error\)return[\s\S]{0,300}not a rating/.test(card)) ok("a failed forecast shows no stars and says it is not a rating");
    else fail("a failed forecast no longer says it is not a rating");
    if (/if\(!on\)return null/.test(card) && /CRAG_SCORE_DISCIPLINES\.includes\(cat\)\|\|aidCard\(route,cat\)==="crag"/.test(card)) ok("the card is gated to crag disciplines, and crag aid (aidCard)");
    else fail("the card's crag-only gate is gone");
    // Review of #4379: crag aid reads the TRAD temperature scope (no "aid" scope exists), and the live "In sun now" line in
    // ASPECT & SUN stays off on aid's Conditions tab, where the card times the sun itself.
    const cm = readAppFile(path.join(ROOT, "ClimbMatch.jsx"));
    if (/const disc=cat==="aid"\?"trad":cat;/.test(card) && /live=\{!\(CRAG_SCORE_DISCIPLINES\.includes\(catOf\(selRoute\)\)\|\|ALPINE_COND_DISCIPLINES\.includes\(catOf\(selRoute\)\)\|\|!!aidCard\(selRoute,catOf\(selRoute\)\)\)\}/.test(cm))
      ok("crag aid reads the trad temperature scope, and aid's Conditions tab draws no live 'In sun now' beside its card");
    else fail("crag aid's temperature scope or the live sun line on aid regressed (ConditionsScoreCard `disc`, ClimbMatch AspectSunPanel `live`)");
  }
  const banned = ["alpine", "scrambling", "mountaineering", "ice", "mixed"].filter((d) => CRAG_SCORE_DISCIPLINES.includes(d));
  if (!banned.length) ok(`scored disciplines: ${CRAG_SCORE_DISCIPLINES.join(", ")} — no alpine, scrambling, mountaineering, ice or mixed`);
  else fail(`the score is offered on ${banned.join(", ")}, which it cannot judge`);
}

// 5. ROCK
{
  const r = routeRock({ _dbArea: { rock: "granodiorite", rockBasis: "mapped" } });
  const own = routeRock({ rock: "Granite", _dbArea: { rock: "gneiss", rockBasis: "mapped" } });
  if (r && r.basis === "mapped" && own && own.basis === "route" && own.label === "Granite") ok("a route's own rock outranks its crag's; a crag's mapped rock is marked mapped");
  else fail(`routeRock precedence is wrong: ${JSON.stringify(r)} / ${JSON.stringify(own)}`);
  // The slot holds the rock type and nothing else (owner, 2026-12-24).
  const names = [["Meta-volcanic rock with slab and roof features.", "metavolcanic rock"], ["Granite with cracks, faces, and knobs.", "granite"],
    ["Fractured andesite and basalt with loose rock.", "andesite and basalt"], ["Face climbing.", null], ["Granite.", "Granite"],
    ["Navajo sandstone", "Navajo sandstone"], ["quartz-cemented sandstone", "quartz-cemented sandstone"], ["", null]];
  const badName = names.filter(([t, want]) => rockName(t) !== want);
  const fallsBack = routeRock({ rock: "Face climbing.", _dbArea: { rock: "gneiss", rockBasis: "stated" } });
  if (!badName.length && fallsBack && fallsBack.rock === "gneiss") ok(`a rock description prints as its rock type alone, and one naming no rock gives way to the crag's (${names.length} cases)`);
  else fail(`the rock slot prints more than a rock type: ${JSON.stringify(badName.map(([t]) => [t, rockName(t)]))} / ${JSON.stringify(fallsBack)}`);
  const src = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
  const sites = src.match(/routeRock\(route\)/g) || [];
  const marked = (src.match(/\(mapped\)/g) || []).length;
  if (sites.length && !marked) ok(`${sites.length} place(s) render a rock type, and none labels it "(mapped)"`);
  else fail(`${marked} place(s) in RouteDetail.jsx still say "(mapped)" — the owner removed that qualifier 2026-10-15`);
}

// 6. ONE SURFACE — "Best day to climb" (a Home tile, a Menu tile and a full-screen overlay that ran the
//    score over the saved crag climbs and areas) was REMOVED by the owner on 2026-11-05. The score now has
//    one reader on the phone, the route's Conditions card (Compare routes prints its best day as a cell).
//    Nothing may bring the tile back under another name without re-deriving its honesty rules here.
{
  const app = readAppFile(path.join(ROOT, "ClimbMatch.jsx"));
  const rd = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
  const home = fs.readFileSync(path.join(ROOT, "src/components/TodayTab.tsx"), "utf8");
  if (!fs.existsSync(path.join(ROOT, "lib/BestDayTile.jsx")) && !/BestDayTile|bestDayOpen|Best day to climb/.test(app) && !/BestDayTile|Best day to climb/.test(home)) ok("Best day to climb is gone: no tile file, no Home tile, no Menu tile, no overlay (owner 2026-11-05)");
  else fail("Best day to climb is back (lib/BestDayTile.jsx, a <BestDayTile>, bestDayOpen or its Menu tile) — the owner removed it 2026-11-05");
  // A wall direction researched for the crag (areas.aspect) reaches the card.
  const fallback = /aspect(?:Text)?[:=] ?(?:x\.)?r(?:oute)?\.aspect ?\|\| ?(?:x\.)?r(?:oute)?\.face ?\|\| ?\((?:x\.)?r(?:oute)?\._dbArea ?&& ?(?:x\.)?r(?:oute)?\._dbArea\.aspect\)/;
  if (fallback.test(rd.replace(/\s/g, ""))) ok("the card falls back to the crag's researched wall direction");
  else fail("the card no longer falls back to areas.aspect");
}

// 7. WHAT A SUM CANNOT SAY — caps, condensation, drizzle, the past, sandstone, prefs, local time,
//    smoke. Each was a verified defect (hand-checked against a live Open-Meteo response) or a
//    feature whose honesty depends on it.
{
  // Rain caps the hour. Summed factors gave an hour of rain 53-59 points: "Fair".
  const rainy = [];
  for (let i = 72; i < 96; i++) rainy.push(i); // all of today
  const sR = scoreForecast(fixture({ rainAt: rainy }), WALL, null, NOW);
  const hR = at(sR, 12);
  if (hR && hR.stars <= 1 && hR.rawStars > 2.5 && hR.caps.some((c) => /rain/i.test(c.why)) && starsLabel(today(sR).stars) === "Poor") ok(`an hour of rain is capped (${hR.rawStars.toFixed(2)} by the factors -> ${hR.stars.toFixed(2)}) and the DAY reads Poor`);
  else fail(`rain did not cap the score: hour ${hR && hR.stars}, day ${today(sR).stars} (${starsLabel(today(sR).stars)})`);
  // ...and so does rock that is still mostly wet (dry fraction < 0.3), not only the raining hour.
  const sW = scoreForecast(fixture({ rainAt: [83], rainAmt: 0.5 }), WALL, null, NOW); // a soaking that stopped at 11:00
  const hW = at(sW, 12);
  if (hW && hW.dryFrac < 0.3 && hW.stars <= 1 && hW.caps.some((c) => /wet/i.test(c.why))) ok(`an hour after a soaking the rock is ${Math.round(hW.dryFrac * 100)}% dried and the hour is capped at 1 star`);
  else fail(`still-wet rock was not capped: dryFrac ${hW && hW.dryFrac}, stars ${hW && hW.stars}`);
  // ...and rock that is drying but NOT yet dry can never read "Good". One cap at 30% was the whole
  // rule, so the hour the card called "about 50% dry" scored 4.3 stars in green (Exit 38, 2026-10-18).
  {
    const drying = [];
    for (const amt of [0.02, 0.2, 0.8]) for (const at0 of [60, 66, 72, 78]) for (const x of scoreForecast(fixture({ rainAt: [at0], rainAmt: amt }), WALL, null, NOW).days.flatMap(function (d) { return d.all; })) if (!x.factors.dry || !x.factors.dry.raining) drying.push(x);
    const band = function (f) { for (const b of WET_BANDS) if (f < b[0]) return b; return null; };
    const bad = drying.filter(function (x) { const b = x.dryFrac == null ? null : band(x.dryFrac); return b && !x.factors.dry.atLeast && (x.stars > b[1] + 1e-9 || starsLabel(x.stars) === "Good" || !x.caps.some((c) => /rock .*(wet|drying|damp)/i.test(c.why))); });
    const mid = drying.filter(function (x) { return x.dryFrac >= 0.3 && x.dryFrac < 1; });
    const dry = drying.filter(function (x) { return x.dryFrac === 1; });
    if (!bad.length && mid.length >= 10 && dry.some((x) => starsLabel(x.stars) === "Good")) ok(`${mid.length} hours of drying rock (30–99% dry) are held to ${WET_BANDS[1][1]} / ${WET_BANDS[2][1]} stars, none reads Good; dry rock still can`);
    else fail(`drying rock read too high: ${bad.slice(0, 3).map((x) => Math.round(x.dryFrac * 100) + "% dry -> " + x.stars.toFixed(2) + " " + x.caps.map((c) => c.why)).join("; ")} (mid ${mid.length}, dry Good ${dry.some((x) => starsLabel(x.stars) === "Good")})`);
  }
  // DRY_RATE (sped up 2026-10-15, fitted to CragReport): a damp or humid hour dries SLOWER than a plain
  // one but never stops (0 at the dew point stalled a whole Northwest night), and night is never faster
  // than day — the fit wanted that, and it is not physical.
  {
    const k = DRY_RATE;
    if (k.damp > 0 && k.damp <= k.rh90 && k.rh90 <= k.rh75 && k.rh75 <= 1 && k.night <= 1 && k.rhDry >= 1 && k.sun >= 1 && k.wind >= 1) ok(`drying rates are ordered: dew point ${k.damp} ≤ 90% RH ${k.rh90} ≤ 75% RH ${k.rh75} ≤ 1, night ${k.night} ≤ day`);
    else fail(`drying rates out of order: ${JSON.stringify(k)}`);
  }
  // MEASURED PAST RAIN (mergeMeasuredRain, 2026-10-15): the measurement decides HOW MUCH, the model only WHEN
  // inside a 6-hour window; an hour no window covers keeps the model (a gap never reads as dry); a window that
  // does not fit the series is skipped; and a measured dry spell over a modelled shower dries the rock.
  {
    const iso = (i) => Date.parse("2026-06-07T00:00:00Z") + i * 3600e3;
    const base = fixture({ rainAt: [81, 83, 90] });
    base.hourly.precipitation[83] = 0.1; // the model: 0.2" at 81, 0.1" at 83, 0.2" at 90
    const m = mergeMeasuredRain(base, { kind: "6h", windows: [{ end: iso(84), hours: 6, inch: 0.6 }, { end: iso(78), hours: 6, inch: 0.3 }, { end: iso(2), hours: 6, inch: 0.9 }] });
    const P = m.hourly.precipitation, sum = (a, b) => P.slice(a, b + 1).reduce((x, v) => x + v, 0);
    const shaped = Math.abs(P[81] - 0.4) < 1e-6 && Math.abs(P[83] - 0.2) < 1e-6 && Math.abs(sum(79, 84) - 0.6) < 1e-6;
    const even = [73, 74, 75, 76, 77, 78].every((i) => Math.abs(P[i] - 0.05) < 1e-6);
    const kept = P[90] === 0.2 && P[2] === 0 && base.hourly.precipitation[81] === 0.2;
    if (shaped && even && kept && m._rainMeasured && m._rainMeasured.windows === 2) ok("measured rain: a 6-h total keeps its amount and follows the model's timing (0.4\"/0.2\"), a dry-model window spreads evenly, an uncovered hour keeps the model, a window off the series is skipped, the input is not mutated");
    else fail(`mergeMeasuredRain: 81=${P[81]} 83=${P[83]} sum=${sum(79, 84)} even=${even} 90=${P[90]} 2=${P[2]} meta=${JSON.stringify(m._rainMeasured)}`);
    const wetModel = fixture({ rainAt: [83], rainAmt: 0.5 });
    const dryMeasured = mergeMeasuredRain(wetModel, { kind: "6h", windows: [{ end: iso(84), hours: 6, inch: 0 }] });
    const hm = at(scoreForecast(wetModel, WALL, null, NOW), 12), hd = at(scoreForecast(dryMeasured, WALL, null, NOW), 12), sd = scoreForecast(dryMeasured, WALL, null, NOW);
    if (hm.dryFrac < 0.3 && hd.dryFrac === 1 && sd.rainMeasured && sd.rainMeasured.through === iso(84)) ok("a measured dry window overrides a modelled soaking: the rock reads dry, and the score says the rain was measured");
    else fail(`measured rain did not reach the score: model ${hm.dryFrac}, measured ${hd.dryFrac}, ${JSON.stringify(sd.rainMeasured)}`);
  }
  // Drizzle: Open-Meteo reports 0.1 mm steps (0.004"); `>= 0.01` used to throw it away.
  const sD = scoreForecast(fixture({ rainAt: [84], rainAmt: 0.004 }), WALL, null, NOW);
  const hD = at(sD, 12);
  if (hD && hD.factors.dry.raining && hD.stars <= 1) ok("a 0.1 mm drizzle counts as rain");
  else fail(`a 0.004" drizzle was ignored: ${JSON.stringify(hD && hD.factors.dry)}`);
  // ...and a drizzle dries faster than a soaking (drying scales with the rain that fell).
  const sm = at(scoreForecast(fixture({ rainAt: [78], rainAmt: 0.02 }), WALL, null, NOW), 12), big = at(scoreForecast(fixture({ rainAt: [78], rainAmt: 0.8 }), WALL, null, NOW), 12);
  if (sm && big && sm.dryFrac > big.dryFrac && sm.factors.dry.need < big.factors.dry.need) ok(`six hours after rain: a drizzle is ${Math.round(sm.dryFrac * 100)}% dried, a soaking ${Math.round(big.dryFrac * 100)}%`);
  else fail("drying time ignores how much rain fell");
  // Dew point: within DAMP_SPREAD of the air is damp rock — capped, dry factor limited, friction "damp".
  const sDew = scoreForecast(fixture({ dew: 58 }), WALL, null, NOW);
  const hDew = at(sDew, 12), dryOk = at(scoreForecast(fixture({ dew: 30 }), WALL, null, NOW), 12);
  if (hDew && hDew.stars <= 2 && hDew.factors.humidity.friction.key === "damp" && hDew.factors.dry.pts <= 0.25 * WEIGHTS.dry && dryOk.caps.length === 0 && dryOk.factors.humidity.friction.key === "crisp") ok(`air ${60 - 58}° above its dew point reads damp and is capped (${hDew.stars.toFixed(2)}); 30° above reads crisp and is not`);
  else fail(`dew point is not read: damp hour ${hDew && hDew.stars} friction ${hDew && JSON.stringify(hDew.factors.humidity.friction)}`);
  // DEW NEEDS A CLEAR, CALM NIGHT, and sun burns it off (audit 2026-10-28: the flat 5° rule capped sunny desert mornings).
  {
    const dewCap = (h) => !!h && h.caps.some((c) => /dew point/.test(c.why));
    const d2 = (o) => scoreForecast(fixture(Object.assign({ dew: 56 }, o)), WALL, null, NOW).days[1];
    const clear = d2({}), windy = d2({ wind: 10, gust: 14 }), cloudy = d2({ cloud: 80 }), sat = d2({ dew: 58, wind: 10, gust: 14, cloud: 80 });
    const first = (d) => d.hours[0], noon = (d) => d.hours.find((h) => h.hr === 12);
    const got = [dewCap(first(clear)), dewCap(noon(clear)), dewCap(first(windy)), dewCap(first(cloudy)), dewCap(noon(sat))];
    if (JSON.stringify(got) === JSON.stringify([true, false, false, false, true])) ok("4° from the dew point: damp at first light after a clear calm night, not by noon in sun, not after a windy or overcast night; 2° is damp whatever the sky");
    else fail(`the dew rule is wrong: [clear dawn, clear noon, windy dawn, cloudy dawn, saturated noon] capped = ${JSON.stringify(got)}, want [true,false,false,false,true]`);
  }
  if (frictionOf(60, 40, null, [45, 68]) && frictionOf(60, null, 50, [45, 68]) === null) ok("friction with no humidity is not measured (null), never a default");
  else fail("friction with a missing input was guessed");
  // The past: today's window and default hour must be still to come.
  const after = Date.parse("2026-06-10T14:30:00Z");
  const sP = scoreForecast(fixture(), WALL, null, after);
  const d0 = today(sP);
  if (d0.hours.length && d0.hours.every((x) => x.utc + 3600e3 > after) && d0.best && d0.best.start >= 14) ok(`at 2:30 PM today's hours start at ${d0.hours[0].hr}:00 and the best window at ${d0.best.start}:00 — nothing already gone`);
  else fail(`today offers hours already gone: first ${d0.hours[0] && d0.hours[0].hr}, best ${d0.best && d0.best.start}`);
  // Sandstone: wet sandstone is capped, and "likely dry from" is given.
  const sS = scoreForecast(fixture({ rainAt: [54] }), { ...WALL, family: "sandstone" }, null, NOW); // WALL sits at 0 E: not eastern North America
  const hS = at(sS, 12);
  if (hS && hS.dryFrac < 1 && hS.stars <= 1 && hS.caps.some((c) => /sandstone/i.test(c.why)) && sS.dryFrom && sS.dryFrom.utc > NOW) ok(`sandstone 30 h after rain is capped at 1 star, likely dry from ${sS.dryFrom.date} ${sS.dryFrom.hr}:00`);
  else fail(`wet sandstone is not held down or has no dry-from time: ${hS && hS.stars} ${sS.dryFrom && sS.dryFrom.time}`);
  // HARD SANDSTONE is a RESEARCHED rock, not a region (owner, 2026-12-02): an area named "quartz-cemented sandstone"
  // (Red River Gorge, the New...) dries in 24 h with the ordinary wet caps and no "weak" cap; plain sandstone keeps
  // the cap WHEREVER it is -- a meridian rule (#4156) also freed Wisconsin's soft Cambrian sandstone.
  {
    const hardRk = routeRock({ rock: "sandstone", _dbArea: { rock: "quartz-cemented sandstone", rockBasis: "researched" } });
    const ownRk = routeRock({ rock: "Navajo sandstone", _dbArea: { rock: "quartz-cemented sandstone", rockBasis: "researched" } });
    const softRk = routeRock({ rock: "sandstone", _dbArea: { rock: "sandstone", rockBasis: "mapped" } });
    const hard = scoreForecast(fixture({ rainAt: [54] }), { ...WALL, family: hardRk && hardRk.family, rock: hardRk && hardRk.rock, lat: 37.8, lng: -83.7 }, null, NOW);
    const soft = scoreForecast(fixture({ rainAt: [54] }), { ...WALL, family: "sandstone", lat: 37.8, lng: -83.7 }, null, NOW);
    const hH = at(hard, 12), hO = at(soft, 12);
    if (hardRk && hardRk.family === "hardsandstone" && ownRk && ownRk.family === "sandstone" && softRk && softRk.family === "sandstone"
      && DRY_HOURS.hardsandstone < DRY_HOURS.sandstone && !hard.sandstone && soft.sandstone && hH && hO
      && !hH.caps.some((c) => /sandstone/i.test(c.why)) && hH.dryFrac > hO.dryFrac && hO.caps.some((c) => /sandstone/i.test(c.why)))
      ok(`quartz-cemented sandstone dries in ${DRY_HOURS.hardsandstone} h (${Math.round(hH.dryFrac * 100)}% vs ${Math.round(hO.dryFrac * 100)}%) with no weak-when-wet cap; plain sandstone at the same spot keeps it; a route saying "sandstone" on a hard crag reads hard`);
    else fail(`hard sandstone: route->${hardRk && hardRk.family} own->${ownRk && ownRk.family} soft->${softRk && softRk.family}; weak hard=${hard.sandstone} soft=${soft.sandstone}; dry ${hH && hH.dryFrac} vs ${hO && hO.dryFrac}; caps ${hH && hH.caps.map((c) => c.why)}`);
  }
  // STALE ZONE DATA on the crag card (round 6, 2026-12-02): when the device's rules for the named zone disagree with the
  // forecast's own offset NOW, the score places its hours by the offset, as the alpine card does. Asia/Tokyo never
  // changes, so a forecast naming it at +8 h stands in for a device whose rules went stale (Alberta's 2026 change).
  {
    const base = fixture(), t0 = Date.parse("2026-06-07T00:00:00Z") / 1000;
    const fx = { ...base, timezone: "Asia/Tokyo", utc_offset_seconds: 8 * 3600, hourly: { ...base.hourly, time: base.hourly.time.map((_, i) => t0 + i * 3600) } };
    const s = scoreForecast(fx, WALL, null, (t0 + 30 * 3600) * 1000), hs = s ? s.days.flatMap((d) => d.hours).filter((x) => typeof x.utc === "number") : [];
    const byOffset = hs.length > 0 && hs.every((x) => new Date(x.utc + 8 * 3600e3).getUTCHours() === x.hr);
    if (byOffset) ok(`a forecast whose zone rules disagree with its own offset now is read by the offset (${hs.length} hours at +8 h, not Tokyo's +9)`);
    else fail(`the crag score placed hours by the device's zone rules over the forecast's offset (${hs.length} hours checked)`);
  }
  // Conglomerate dries like sandstone but is not WEAK when wet (quartz-cemented, e.g. the Gunks):
  // same drying, no sandstone cap. A conglomerate wall warned "holds can break" would be false.
  const sC = scoreForecast(fixture({ rainAt: [54] }), { ...WALL, family: "sandstone", rock: "conglomerate" }, null, NOW);
  const hC = at(sC, 12);
  if (hC && !sC.sandstone && !hC.caps.some((c) => /sandstone/i.test(c.why)) && hC.dryFrac === hS.dryFrac) ok(`conglomerate dries like sandstone (${Math.round(hC.dryFrac * 100)}%) without the weak-when-wet cap`);
  else fail(`conglomerate is treated as weak wet sandstone, or dries differently: ${sC.sandstone} ${hC && hC.caps.map((c) => c.why)}`);
  // Prefs: the band and the after-rain caution both reach the score.
  const warm = at(scoreForecast(fixture({ temp: 75 }), WALL, { band: "warm" }, NOW), 12), std = at(scoreForecast(fixture({ temp: 75 }), WALL, { band: "standard" }, NOW), 12);
  if (warm.factors.temp.pts === WEIGHTS.temp && std.factors.temp.pts < WEIGHTS.temp) ok("a 'warm' band scores 75° as ideal; 'standard' does not");
  else fail(`the temperature band pref does not reach the score: warm ${warm.factors.temp.pts}, standard ${std.factors.temp.pts}`);
  // A RANGE the climber sets (30-90) makes 85 ideal; their sport-only range (40-60) does not touch bouldering.
  const wideAll = at(scoreForecast(fixture({ temp: 85 }), WALL, { temp: { all: [30, 90] } }, NOW), 12);
  const sportOwn = at(scoreForecast(fixture({ temp: 85 }), WALL, { temp: { all: [30, 90], sport: [40, 60] } }, NOW), 12);
  const boulderAll = at(scoreForecast(fixture({ temp: 85 }), { ...WALL, discipline: "bouldering" }, { temp: { all: [30, 90], sport: [40, 60] } }, NOW), 12);
  if (wideAll.factors.temp.pts === WEIGHTS.temp && sportOwn.factors.temp.pts < WEIGHTS.temp && boulderAll.factors.temp.pts === WEIGHTS.temp) ok("a set range 30-90 scores 85 as ideal; a sport-only range overrides sport and leaves bouldering on the all-climbing range");
  else fail(`the temperature range does not reach the score per discipline: wide ${wideAll.factors.temp.pts}, sport-own ${sportOwn.factors.temp.pts}, bouldering ${boulderAll.factors.temp.pts}`);
  // OPTIONAL extras: each one set moves the score, and none set changes nothing.
  const humDef = at(scoreForecast(fixture({ rh: 60 }), WALL, {}, NOW), 12), humOk = at(scoreForecast(fixture({ rh: 60 }), WALL, { rhMax: 70 }, NOW), 12);
  if (humDef.factors.humidity.pts < WEIGHTS.humidity && humOk.factors.humidity.pts === WEIGHTS.humidity) ok("a humidity ceiling of 70% makes 60% full marks; the default 40% does not");
  else fail(`the humidity ceiling does not reach the score: default ${humDef.factors.humidity.pts}, ceiling 70 ${humOk.factors.humidity.pts}`);
  const sunAuto = at(scoreForecast(fixture({ temp: 85 }), WALL, {}, NOW), 12), sunWant = at(scoreForecast(fixture({ temp: 85 }), WALL, { sun: "sun" }, NOW), 12), sunEither = at(scoreForecast(fixture({ temp: 85 }), WALL, { sun: "either" }, NOW), 12);
  if (sunAuto.factors.sun && sunAuto.factors.sun.want === "shade" && sunAuto.factors.sun.pts < WEIGHTS.sun && sunWant.factors.sun.pts === WEIGHTS.sun && sunWant.factors.sun.want === "sun" && sunEither.factors.sun.pts === WEIGHTS.sun) ok("a hot lit wall wants shade by default; 'I want sun' and 'don't mind' score it full");
  else fail("the sun/shade preference does not reach the score");
  const dayAll = scoreForecast(fixture(), WALL, {}, NOW).days[0], dayWin = scoreForecast(fixture(), WALL, { window: [14, 19] }, NOW).days[0];
  if (dayWin.best && dayWin.best.start >= 14 && dayWin.best.end <= 19 && dayWin.hours.length === dayAll.hours.length) ok("a 2 PM-7 PM window picks the best window inside it and still lists every daylight hour");
  else fail(`the daylight window does not bound the best window or hides hours: ${JSON.stringify(dayWin.best && [dayWin.best.start, dayWin.best.end])}`);
  const noRoom = scoreForecast(fixture(), WALL, { window: [14, 16] }, NOW).days[0];
  if (noRoom.best && noRoom.best.start === dayAll.best.start) ok("a window shorter than three hours is ignored rather than leaving no best window");
  else fail("a too-short daylight window is not ignored");
  const mkAir = (v) => { const a = { utc_offset_seconds: 0, hourly: { time: [], us_aqi: [], pm2_5: [] } }; for (let i = 0; i < 240; i++) { a.hourly.time.push(new Date(Date.parse("2026-06-07T00:00:00Z") + i * 3600e3).toISOString().slice(0, 16)); a.hourly.us_aqi.push(v); a.hourly.pm2_5.push(20); } return a; };
  const capOf = (aqi, aq) => at(scoreForecast(fixture(), WALL, aq ? { aq } : {}, NOW, mkAir(aqi)), 12);
  if (capOf(120).caps.length === 0 && capOf(120, "sensitive").stars <= 2 && capOf(180, "relaxed").caps.length === 0 && capOf(250, "relaxed").stars <= 2 && capOf(350, "relaxed").stars <= 1 && capOf(180).stars <= 2) ok("air quality: standard holds at 150/200, 'sensitive' at 100/150, 'relaxed' at 200/300, and hazardous air is held to 1 star whatever is picked");
  else fail("the air-quality sensitivity does not move the caps as stated");
  // RANGES: the climber drags both ends, so "cool through warm" is one choice (four exclusive chips could not say it).
  const wide = scoreForecast(fixture({ temp: 75 }), WALL, { tempRange: [40, 80] }, NOW), narrow = scoreForecast(fixture({ temp: 75 }), WALL, { tempRange: [45, 68] }, NOW);
  if (at(wide, 12).factors.temp.pts === WEIGHTS.temp && at(narrow, 12).factors.temp.pts < WEIGHTS.temp && wide.bandKey === "custom" && wide.band[0] === 40 && wide.band[1] === 80) ok("a dragged range (40-80) scores 75° as ideal where 45-68 does not, and reports its band as custom");
  else fail("a temperature RANGE does not reach the score");
  const bad = [[80, 40], [50, 52], [5, 60], [50, 200], null, "x", [50]].map((r) => scoreForecast(fixture({ temp: 75 }), WALL, { tempRange: r, band: "warm" }, NOW));
  if (bad.every((x) => x.bandKey === "warm" && x.band[0] === 55)) ok("a range the store would refuse (reversed, under 4 deg wide, out of bounds, one number) is ignored, never half-applied");
  else fail("an invalid temperature range was applied");
  const w20 = (r) => at(scoreForecast(fixture({ wind: 20, gust: 20 }), WALL, r ? { windRange: r } : {}, NOW), 12).factors.wind.pts;
  if (w20() === WEIGHTS.wind * 0.6 && w20([0, 10]) === w20() && w20([15, 30]) === WEIGHTS.wind && w20([0, 5]) < w20()) ok("wind: unchosen is the old rule exactly (20 mph = 0.6), [0,10] equals it, a range up to 30 mph scores 20 full, a stricter one scores less");
  else fail(`the wind range does not reach the score or changed the default rule: ${w20()} ${w20([0, 10])} ${w20([15, 30])} ${w20([0, 5])}`);
  const w2 = at(scoreForecast(fixture({ wind: 2, gust: 2 }), WALL, { windRange: [10, 20] }, NOW), 12).factors.wind.pts;
  if (Math.abs(w2 - WEIGHTS.wind * 0.2) < 1e-9) ok("a climber who wants a breeze (10-20 mph) gets a still hour scored down: 2 mph = 0.2");
  else fail(`the low end of the wind range is not scored: ${w2}`);
  // The store keeps wind as `wind: [lo, hi]`; an older "up to" limit (windMax) reads as calm to it.
  const wStore = at(scoreForecast(fixture({ wind: 20, gust: 20 }), WALL, { wind: [15, 30] }, NOW), 12).factors.wind.pts, wOld = at(scoreForecast(fixture({ wind: 20, gust: 20 }), WALL, { windMax: 25 }, NOW), 12).factors.wind.pts;
  if (wStore === WEIGHTS.wind && wOld === WEIGHTS.wind) ok("the store's wind range (15-30) and an older 25 mph limit both score 20 mph full");
  else fail(`the stored wind range or an older wind limit does not reach the score: ${wStore} ${wOld}`);
  const fx = fixture({ rainAt: [66] });
  // A limestone wall (24 h): granite dries in 12 h now, which would leave BOTH settings fully dry here.
  const LIME = { ...WALL, family: "limestone" };
  const norm = scoreForecast(fx, LIME, { rainCaution: "normal" }, NOW), caut = scoreForecast(fx, LIME, { rainCaution: "cautious" }, NOW);
  if (caut.dryNeed === Math.round(norm.dryNeed * 1.5) && at(caut, 12).factors.dry.pts < at(norm, 12).factors.dry.pts) ok(`"Give it longer" stretches drying ${norm.dryNeed} h -> ${caut.dryNeed} h and lowers the dry score`);
  else fail("the after-rain pref does not reach the score");
  // Local time across a daylight-saving change: unix timestamps, placed by the crag's own timezone.
  const t0 = Date.parse("2026-10-30T07:00:00Z") / 1000, ut = [], tt = [];
  for (let i = 0; i < 24 * 6; i++) { ut.push(t0 + i * 3600); tt.push(50); }
  const dst = { timezone: "America/Los_Angeles", utc_offset_seconds: -25200, hourly: { time: ut, temperature_2m: tt, precipitation: tt.map(() => 0) } };
  const sT = scoreForecast(dst, { ...WALL, lat: 47.5, lng: -121.7 }, null, Date.parse("2026-10-30T07:00:00Z"));
  const find = (iso) => { for (const d of sT.days) for (const x of d.all) if (x.utc === Date.parse(iso)) return x; return null; };
  const pdt = find("2026-10-31T19:00:00Z"), pst = find("2026-11-02T20:00:00Z");
  if (pdt && pst && pdt.hr === 12 && pst.hr === 12 && pst.date === "2026-11-02") ok("noon is noon on both sides of the November clock change (one fixed offset was an hour off after it)");
  else fail(`local hours drift across DST: ${pdt && pdt.hr} / ${pst && pst.hr}`);
  // Smoke: unhealthy air caps the hour; air not fetched is "not measured", not clean.
  const air = { utc_offset_seconds: 0, hourly: { time: [], us_aqi: [], pm2_5: [] } };
  for (let i = 0; i < 240; i++) { air.hourly.time.push(new Date(Date.parse("2026-06-07T00:00:00Z") + i * 3600e3).toISOString().slice(0, 16)); air.hourly.us_aqi.push(180); air.hourly.pm2_5.push(110); }
  const sA = scoreForecast(fixture(), WALL, null, NOW, air), sN = scoreForecast(fixture(), WALL, null, NOW);
  if (at(sA, 12).stars <= 2 && at(sA, 12).caps.some((c) => /air/i.test(c.why)) && at(sN, 12).aqi === null && sN.airMeasured === false && aqiCategory(180).label === "Unhealthy") ok("AQI 180 holds the hour to 2 stars; with no air read the AQI is null (not measured), not clean");
  else fail("smoke does not reach the verdict, or a missing air read looks clean");
  // Seepage: the rain of the last 7 and 14 days, as a risk.
  const sSeep = scoreForecast(fixture({ rainAt: [10, 11, 12, 13, 14, 15, 16, 17], rainAmt: 0.2 }), WALL, null, NOW);
  if (sSeep.seep && Math.abs(sSeep.seep.rain7 - 1.6) < 1e-6 && sSeep.seep.risk === "high" && seepRisk(0, 0) === "low") ok(`1.6" in the last week reads HIGH seepage risk (stated as risk); none reads low`);
  else fail(`seepage risk is wrong: ${JSON.stringify(sSeep.seep)}`);
  // 'varies' (areas.aspect, 0249) is not "no wall direction on file".
  const sV = scoreForecast(fixture(), { ...WALL, aspect: "varies" }, null, NOW);
  if (sV.aspectVaries && sV.bearing === null && at(sV, 12).missing.includes("sun")) ok("aspect 'varies' leaves sun out and is SAID to vary, not to be missing");
  else fail("aspect 'varies' is not distinguished");

  // The card, the tile, Settings and the fetch.
  const rd = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
  const card = (rd.replace(/\/\*[\s\S]*?\*\//g, "").match(/function ConditionsScoreCard\([\s\S]*?\n}\n/) || [""])[0];
  const need = ["Wet sandstone is weak — holds can break. Stay off it until it’s dry", "Fewer than three daylight hours to score", "Capped at ", "not a clean-air reading", "This says nothing about its season", "the wall faces several ways", "Seepage risk", "<HourlyChart ", "<SeasonChart ", "Sun on the wall", "Right now", "Best time to climb", "Rock & drying", "Air quality", "Season"];
  const lost = need.filter((s) => !card.includes(s));
  if (!lost.length) ok(`the card renders every section and honesty line (${need.length} anchors)`);
  else fail(`the card lost: ${lost.join(" | ")}`);
  if (/No three dry daylight hours/.test(rd)) fail('the old "No three dry daylight hours" label is back (it was wrong: the window needs daylight, not dry)');
  else ok("the no-window label says what is actually required: three daylight hours");
  const fc = fs.readFileSync(path.join(ROOT, "lib/forecast.js"), "utf8");
  const crag = (fc.match(/export function fetchCragForecast\([\s\S]*?\n}\n/) || [""])[0];
  if (/dew_point_2m/.test(crag) && /is_day/.test(crag) && /past_days=14/.test(crag) && /timeformat=unixtime/.test(crag) && /daily=sunrise,sunset/.test(crag) && !/weather_code/.test(crag)) ok("the crag fetch asks for what the score reads (dew point, is_day, 14 past days, sunrise/sunset, unix time) and nothing it does not");
  else fail("the crag fetch and what the score reads have drifted apart");
  const prefs = fs.readFileSync(path.join(ROOT, "lib/CondPrefs.jsx"), "utf8");
  const app = readAppFile(path.join(ROOT, "ClimbMatch.jsx"));
  const slider = fs.readFileSync(path.join(ROOT, "lib/RangeSlider.jsx"), "utf8");
  if (/<RangeSlider label=\{\(ownOnly \? "Temperatures I like, " : "Ideal temperature, "\) \+ scopeName\}/.test(prefs) && /<RangeSlider label="Ideal wind"/.test(prefs) && /\["cool", "standard", "warm"\]\.map\(/.test(prefs) && /setRange\(TEMP_BANDS\[k\]\.slice\(\)\)/.test(prefs)) ok("temperature (every scope) AND wind are drag-both-ends ranges; Cool / Mild / Warm are shortcuts that set one, not exclusive choices");
  else fail("the ideal temperature or wind is no longer a range, or the shortcuts stopped setting one");
  if (/role="slider"/.test(slider) && /aria-label=\{label \+ ", " \+ name\}/.test(slider) && /aria-valuetext=\{fmt\(v\)\}/.test(slider) && /onKeyDown=\{key\}/.test(slider) && /ArrowRight/.test(slider) && /"Home"/.test(slider)) ok("each handle is a named, keyboard-operable slider that reads its value in the climber's units");
  else fail("a range handle lost its name or its keyboard");
  // A swipe up or down that starts on a slider must SCROLL the page and leave the range alone (owner 2026-10-24:
  // "Settings page is difficult to scroll"). touch-action:none on the track made two full-width rows of Your data &
  // account unscrollable, and the track's pointerdown jumped a handle to the finger, so scrolling past the slider
  // set the range. pan-y on BOTH, the track jump on a TAP that lifts where it began (a scroll is cancelled, never lifts), and a handle whose touch
  // becomes a scroll (pointercancel) restores the range it started from.
  if (!/touchAction: "none"/.test(slider) && (slider.match(/touchAction: "pan-y"/g) || []).length === 2 && /onPointerDown=\{function \(e\) \{ tap\.current = /.test(slider) && /onPointerCancel=\{function \(\) \{ tap\.current = null; \}\}/.test(slider) && /onPointerUp=\{function \(e\) \{ const t = tap\.current;[^\n]*> 10[^\n]*move\(/.test(slider) && /onPointerCancel=\{function \(\) \{ const b = before\.current;[^}]*onChange\(b\)/.test(slider) && /before\.current = \[lo, hi\]/.test(slider)) ok("a vertical swipe that starts on a range slider scrolls the page and cannot change the range (pan-y; the track jumps on a tap, not a swipe; a cancelled drag restores)");
  else fail("a range slider traps vertical scrolling or changes the range on a scroll: its handles and track need touch-action pan-y, the track must jump on a lifted tap (not pointerdown), and pointercancel must restore the range");
  if (/const THUMB = 28, HIT = 44;/.test(slider) && /width: HIT, height: HIT/.test(slider)) ok("each handle's touch target is 44 px (Apple's guideline; WCAG 2.2 AA asks 24) around a 28 px visible circle");
  else fail("a range handle's touch target fell below 44 px");
  // Pushed together at the top of the scale, a fixed "high on top" left every touch on the high handle, which
  // cannot go further right: the low one was stuck and the range could not be widened again.
  if (/const loOnTop = \(pos\(lo\) \+ pos\(hi\)\) \/ 2 > 50;/.test(slider) && /zIndex: which === "lo" \? \(loOnTop \? 4 : 2\) : 3/.test(slider)) ok("two handles pushed together stay movable: past the middle the LOW handle is on top (its free direction is left)");
  else fail("the range handles no longer swap which is on top past the middle — two handles pushed together at the top of the scale strand the low one");
  if (/const snapTemp = function \(f\) \{ return uTempIn\(uTempN\(f\)\); \}/.test(prefs) && /snapWind/.test(prefs) && /fmt=\{uTemp\}/.test(prefs) && /fmt=\{uWind\}/.test(prefs)) ok("the handles snap to a number the climber can SEE (whole degrees C when metric) and the stored value stays deg F / mph");
  else fail("a range handle no longer snaps through the unit helpers");
  const covered = (fs.readFileSync(path.join(ROOT, "lib/conditionsScore.js"), "utf8").match(/CRAG_SCORE_DISCIPLINES = (\[[^\]]*\])/) || [])[1];
  const offered = (prefs.match(/COND_DISCS = (\[[^\]]*\])/) || [])[1];
  if (covered && offered && covered.replace(/\s/g, "") === offered.replace(/\s/g, "")) ok("the per-discipline ranges are exactly the disciplines the score covers (alpine and ice/mixed have their own range scopes, outside the score)");
  else fail(`the disciplines offered a range (${offered}) differ from the ones the conditions score covers (${covered})`);
  if (/saveMyCondPrefs\(/.test(prefs) && /useMyCondPrefs\(/.test(prefs) && /useCondPrefsAccount\(uid\)/.test(app)) ok("Your conditions is saved to the account and read back on sign-in");
  else fail("Your conditions no longer reaches the account");
  // A change made offline, or with the app closed inside the save pause, was undone by the account's older copy on the next load (2026-12-25).
  if (/if \(acct\) \{ setDirty\(/.test(prefs) && /setDirty\(null\); setSync\("saved"\)/.test(prefs) && /addEventListener\("visibilitychange", flush\)/.test(prefs) && /if \(!uid \|\| accountRead !== uid\) return;/.test(prefs) && /onClick=\{retryCondSave\}/.test(prefs)) ok("an unsaved change survives a reload, is sent when the app is hidden, never lands over an unread account copy, and a failed save offers Try again");
  else fail("a change to Your conditions can be lost before it reaches the account");
  if (/useCondPrefs\(\)/.test(card) && !/BAND_PREF\.load\(\)/.test(card) && /updateCondPrefs\(/.test(prefs) && /useSyncExternalStore/.test(prefs)) ok("the route card reads ONE prefs store that broadcasts changes");
  else fail("a prefs reader loads storage on its own again, so the card can go stale after a change in Settings");
  /* The controls may carry props (onSignIn since 2026-11-05), so match the tag, not a bare `<CondPrefsControls/>`. */
  if (/<SL>Your conditions<\/SL>[\s\S]{0,400}<CondPrefsControls\b[^<]{0,160}?\/>/.test(app) && /\["snowflake","Your conditions",open\.conditions\]/.test(app) && /conditions:\(\)=>setCondsOpen\(true\)/.test(app) && /\{condsOpen&&<(?:div|PopupFrame)[\s\S]{0,260}aria-label="Your conditions"[\s\S]{0,1400}<CondPrefsControls\b[^<]{0,160}?\/>/.test(app)) ok("Your conditions is in Settings and in the Menu");
  else fail("Your conditions is no longer reachable from Settings (menu and profile)");
  /* Signed out, the save line offers sign-in where the caller can open it (owner 2026-11-05): it used to say "Sign in to keep it on your account" with nothing to tap. */
  if (/<SL>Your conditions<\/SL>[\s\S]{0,400}<CondPrefsControls onSignIn=\{/.test(app) && /\{condsOpen&&<(?:div|PopupFrame)[\s\S]{0,260}aria-label="Your conditions"[\s\S]{0,1400}<CondPrefsControls onSignIn=\{/.test(app) && /sync === "local" && onSignIn \? <button onClick=\{onSignIn\}/.test(prefs)) ok("signed out, Your conditions offers a sign-in button in Settings and in the Menu");
  else fail("signed out, Your conditions says to sign in but offers nothing to tap (Settings or the Menu lost onSignIn)");
}

// 8. THE WEATHER BESIDE THE SCORE (Climbit's crag page, 2026-10-07) — rain hour by hour and day by
//    day, feels-like, cloud cover, wind direction, and a SHADE MAP of the terrain's shadow.
{
  // Rain by day: precipitation[T] is the hour BEFORE T, so midnight's rain is the previous day's.
  // Index 72 is 2026-06-10 00:00 (today); 80 = 08:00 today; 96 = 00:00 tomorrow (rain of 23-24 today);
  // 97 = 01:00 tomorrow.
  const fx = fixture({ rainAt: [80, 96, 97], rainAmt: 0.1 });
  fx.hourly.apparent_temperature = fx.hourly.temperature_2m.map((v) => v - 5);
  fx.hourly.wind_direction_10m = fx.hourly.temperature_2m.map(() => 315);
  const sR = scoreForecast(fx, WALL, null, NOW);
  const d0 = sR.days[0], d1 = sR.days[1], d2 = sR.days[2];
  if (Math.abs(d0.rain - 0.2) < 1e-9 && d0.rainHrs === 2 && Math.abs(d1.rain - 0.1) < 1e-9 && d1.rainHrs === 1 && d2.rain === 0 && d2.rainHrs === 0) ok("day rain: each hour's rain is the day that hour BEGAN in (midnight's is the evening before), and a dry day reads 0, not missing");
  else fail(`day rain totals are wrong: ${[d0, d1, d2].map((d) => d.rain + "/" + d.rainHrs).join(" ")}`);
  const noP = fixture(); noP.hourly.precipitation = noP.hourly.precipitation.map(() => null);
  const sNP = scoreForecast(noP, WALL, null, NOW);
  if (sNP.days[1].rain === null && sNP.days[1].rainHrs === null) ok("a day with no precipitation values is NOT MEASURED (null), never \"No rain\"");
  else fail("a day with no precipitation values reads as dry");
  const h12 = d0.all.find((x) => x.hr === 12);
  if (h12 && h12.feels === 55 && h12.windDir === 315 && d0.feelsHi === 55 && d0.cloudAvg === 0 && d0.windMax === 4 && d0.gustMax === 6 && d0.rhMin === 35) ok("feels-like and wind direction reach each hour; the day carries feels range, daylight cloud, wind, gusts and humidity");
  else fail(`hour or day weather fields missing: ${JSON.stringify(h12 && { feels: h12.feels, windDir: h12.windDir })} ${JSON.stringify({ feelsHi: d0.feelsHi, cloudAvg: d0.cloudAvg, windMax: d0.windMax })}`);
  if (sN0().days[0].feelsHi === null) ok("no feels-like in the forecast is null, not the air temperature");
  else fail("a missing feels-like was filled in");

  // The shadow sweep against a ridge with a known answer: 100 m high, 10 m a pixel, sun 45° up.
  const { shadeMask, pointShaded, pinSunSpans, shadeGrid, terrainCredits } = await import("../lib/terrainShade.js");
  const W = 200, E = new Float32Array(W * W);
  for (let r = 0; r < W; r++) E[r * W + 100] = 100;
  const shadedCols = (m) => { const o = []; for (let c = 0; c < W; c++) if (m[100 * W + c] === 1) o.push(c); return o; };
  const east = shadedCols(shadeMask(E, W, W, 10, 90, 45)), west = shadedCols(shadeMask(E, W, W, 10, 270, 45)), se = shadedCols(shadeMask(E, W, W, 10, 135, 45)), north = shadedCols(shadeMask(E, W, W, 10, 0, 10));
  if (east.join() === "90,91,92,93,94,95,96,97,98,99" && west.join() === "101,102,103,104,105,106,107,108,109,110" && se.length === 7 && se[se.length - 1] === 99 && north.length === 0) ok("a 100 m ridge under a 45° sun shades exactly 100 m on the side AWAY from it (70 m across for a sun at 45° to the ridge, none along it)");
  else fail(`the terrain shadow is wrong: east ${east.join()} | west ${west.join()} | se ${se.length} | north ${north.length}`);
  if (pointShaded(E, W, W, 10, 95, 100, 90, 45, 100) === true && pointShaded(E, W, W, 10, 105, 100, 90, 45, 100) === false && pointShaded(E, W, W, 10, 105, 100, 90, -2, 100) === true) ok("the pin readout agrees: shaded behind the ridge, lit in front of it, dark once the sun is down");
  else fail("pointShaded disagrees with the shadow map");
  const holes = new Float32Array(W * W); holes.fill(NaN);
  const mh = shadeMask(holes, W, W, 10, 90, 45);
  if (mh.every((v) => v === 2) && pointShaded(holes, W, W, 10, 50, 50, 90, 45, 0) === null) ok("ground with no height on file is UNKNOWN (drawn without shade), never lit or shaded");
  else fail("missing terrain heights read as lit or shaded");
  const g = shadeGrid(44.367, -121.14), edge = Math.min(g.pin.c, g.W - g.pin.c, g.pin.r, g.H - g.pin.r);
  if (g.W === 1024 && edge >= 384 && g.tiles.length === 16) ok(`the terrain block keeps the pin ${edge} px (≥ 1.5 tiles) from every edge`);
  else fail(`the pin sits ${edge} px from the terrain block's edge`);
  // A flat grid: the pin sees the sun from sunrise to sunset, in one span.
  const flat = new Float32Array(1024 * 1024);
  const rise = Date.parse("2026-06-21T12:30:00Z"), set = Date.parse("2026-06-22T03:30:00Z");
  const sp = pinSunSpans({ E: flat, emax: 0 }, g, 44.367, -121.14, rise, set, 10);
  if (sp && sp.length === 1 && sp[0][1] === set) ok("on flat ground the sun reaches the pin in one span that ends at sunset");
  else fail(`flat-ground sun spans are wrong: ${JSON.stringify(sp)}`);
  // Steep ground (the alpine map's STEEP SLOPES IN SUN): a 45° ramp is steep, a 25° ramp is not.
  const { steepMask, gridPx, STEEP_DEG } = await import("../lib/terrainShade.js");
  const ramp = (deg) => { const R = new Float32Array(W * W), k = Math.tan(deg * Math.PI / 180) * 10; for (let r = 0; r < W; r++) for (let c = 0; c < W; c++) R[r * W + c] = c * k; return R; };
  const s45 = steepMask(ramp(45), W, W, 10), s25 = steepMask(ramp(25), W, W, 10), s36 = steepMask(ramp(STEEP_DEG + 1), W, W, 10), s34 = steepMask(ramp(STEEP_DEG - 1), W, W, 10);
  if (STEEP_DEG === 35 && s45[100 * W + 100] === 1 && s25[100 * W + 100] === 0 && s36[50 * W + 50] === 1 && s34[50 * W + 50] === 0 && s45[0] === 0) ok("steep ground is 35°+ (36° is, 34° is not), and the grid's edge is never marked");
  else fail("the 35° steep-ground mask is wrong");
  const gp = gridPx(g, 44.367, -121.14), off = gridPx(g, 45.5, -121.14);
  if (gp && gp.c === g.pin.c && gp.r === g.pin.r && off === null) ok("a pin is placed on the terrain block where it falls, and one off the block is null (said, not guessed)");
  else fail(`gridPx is wrong: ${JSON.stringify(gp)} / ${JSON.stringify(off)}`);
  // A SUMMIT pin a pixel off the model's top is "shaded" by that top at a low sun; read at the high
  // point it is lit. Colchuck Peak read first sun 8:30 AM against a 7:10 sunrise before this, and The
  // Tooth's pin, 20 m down the north face, lost the midday sun to its own top.
  const { highestNear, SUMMIT_SNAP_M } = await import("../lib/terrainShade.js");
  const cone = new Float32Array(W * W); for (let r = 0; r < W; r++) for (let c = 0; c < W; c++) cone[r * W + c] = 300 - Math.hypot(c - 100, r - 100);
  cone[90 * W + 100] = 400; cone[100 * W + 98] = NaN;
  const top = highestNear(cone, W, W, { c: 99, r: 100 }, Math.round(SUMMIT_SNAP_M / 6.5)), far = highestNear(cone, W, W, { c: 99, r: 103 }, Math.round(SUMMIT_SNAP_M / 6.5)), fromNaN = highestNear(cone, W, W, { c: 98, r: 100 }, 3);
  if (top.c === 100 && top.r === 100 && far.c === 100 && far.r === 100 && fromNaN.c === 100 && pointShaded(cone, W, W, 6.5, 99, 100, 90, 5, 400) === true && pointShaded(cone, W, W, 6.5, 100, 100, 90, 5, 400) === false) ok("a summit pin a pixel off the top is read AT the top (from 6 m or 20 m off, as Colchuck's and The Tooth's were; not a higher spike 65 m away), where the top no longer shades it");
  else fail(`highestNear is wrong: ${JSON.stringify(top)} / ${JSON.stringify(far)} / ${JSON.stringify(fromNaN)}`);
  // THE FACE a route climbs (the alpine start's sun deadline): a 45° pyramid under October sun.
  const { faceSunBands, faceBearing, FACE_MIN_LIT } = await import("../lib/terrainShade.js");
  const asp = ["NE", "S/SW", "South / Southeast", "S (final summit tower faces NE)", "north-east", "varies", "N/S", "E to S to W (traverses around the peak)", "N/NE (chimneys) transitioning to S (pyramid)"].map(faceBearing);
  if (JSON.stringify(asp) === JSON.stringify([45, 202.5, 157.5, 180, 45, null, null, null, null])) ok("a route's aspect gives a face only when it names one direction or two neighbours (prose, \"varies\" and opposites give none)");
  else fail(`faceBearing is wrong: ${JSON.stringify(asp)}`);
  const pyr = new Float32Array(g.W * g.H); for (let r = 0; r < g.H; r++) for (let c = 0; c < g.W; c++) pyr[r * g.W + c] = Math.max(0, 2000 - g.pxM * Math.max(Math.abs(c - g.pin.c), Math.abs(r - g.pin.r)));
  const oRise = Date.parse("2026-10-08T14:10:00Z"), oSet = Date.parse("2026-10-09T01:40:00Z"), PT = { E: pyr, emax: 2000 };
  const faceFirst = (deg) => { const b = faceSunBands(PT, g, g.pin, deg, 44.367, -121.14, oRise, oSet, 10, 0); return { b, first: b.length ? Math.min(...b.map((x) => x.at)) : null }; };
  const fE = faceFirst(90), fW = faceFirst(270), fN = faceFirst(0);
  if (FACE_MIN_LIT === 8 && fE.first - oRise <= 20 * 60e3 && fW.first - oRise >= 3 * 3600e3 && fN.b.length === 0) ok("the ground draining onto an EAST line takes the sun at sunrise, a WEST line's hours later, and a NORTH face none all day: a slope turned from the sun is in its own shadow, and a sliver of ridge beside the top (fewer than 8 lit samples) doesn't count");
  else fail(`faceSunBands is wrong: east +${fE.first && Math.round((fE.first - oRise) / 60e3)} min, west +${fW.first && Math.round((fW.first - oRise) / 60e3)} min, north ${fN.b.length} band(s)`);
  if (fE.b.every((x, i) => x.e < 2000 && (i === 0 || (x.e >= fE.b[i - 1].e && x.at <= fE.b[i - 1].at)))) ok("...bands run up the line, below the top, and a lower point is reached no LATER than a higher one (it gathers every source above it)");
  else fail("face bands are out of order");
  if (faceSunBands(PT, g, g.pin, 90, 44.367, -121.14, oRise, oSet, 10, 1500).every((x) => x.e >= 1500)) ok("...and the line ends where the push starts: nothing below that height is read");
  else fail("the line runs below the push's start");
  const cr = terrainCredits(["ned13/imgn50w124_13.tif, nrcan_cdem/cdem_dem_092G.tif", "srtm/N25W101.tif", null]);
  if (cr.length === 1 && /Open Government Licence – Canada/.test(cr[0]) && terrainCredits(["ned/x.tif", "ned19/y.tif", "srtm/z.tif"]).length === 0) ok("the terrain credit appears only where its licence requires it (Canada yes; US 3DEP and SRTM, public domain, no)");
  else fail(`terrain credits are wrong: ${JSON.stringify(cr)}`);

  // The SEASON chart's verdicts, pinned on measured months (Open-Meteo archive 2021-25, the chart's own
  // source). Owner, 2026-10-24: July and August are perfect for sport, trad and bouldering in Canada,
  // and the chart called them off because it read the afternoon high alone. A desert midsummer stays off.
  const SEASON_PINS = [
    ["Squamish July, sport/trad", { hi: 78.8, lo: 56.3, wetDays: 3.6, rain: 1.31 }, "standard", "prime"],
    ["Squamish July, bouldering", { hi: 78.8, lo: 56.3, wetDays: 3.6, rain: 1.31 }, "cool", "prime"],
    ["Squamish August, bouldering", { hi: 79.1, lo: 57.5, wetDays: 6.8, rain: 2.15 }, "cool", "good"],
    ["Lake Louise July, 12 wet days of thunderstorms", { hi: 71.1, lo: 48.5, wetDays: 12.4, rain: 2.25 }, "standard", "prime"],
    ["Val-David July, a wet month", { hi: 74.6, lo: 58.6, wetDays: 15.2, rain: 4.69 }, "standard", "good"],
    ["Red Rock January", { hi: 49.7, lo: 37, wetDays: 3.6, rain: 1.04 }, "standard", "prime"],
    ["Red Rock July", { hi: 98.4, lo: 75.2, wetDays: 1.8, rain: 0.41 }, "standard", "off"],
    ["Bishop August, bouldering", { hi: 91.5, lo: 71.2, wetDays: 1.6, rain: 0.78 }, "cool", "off"],
  ];
  const seasonBad = SEASON_PINS.filter(([, mo, b, want]) => monthFit(mo, TEMP_BANDS[b]) !== want).map(([n, mo, b, want]) => `${n}: ${monthFit(mo, TEMP_BANDS[b])}, not ${want}`);
  if (!seasonBad.length) ok(`the Season chart reads a Canadian July/August as climbable and a desert midsummer as off (${SEASON_PINS.length} measured months)`);
  else fail(`the Season chart misjudges a month: ${seasonBad.join(" | ")}`);

  // The card and the fetch.
  const rd = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
  const card = (rd.replace(/\/\*[\s\S]*?\*\//g, "").match(/function ConditionsScoreCard\([\s\S]*?\n}\n/) || [""])[0];
  const chart = (rd.match(/function HourChartCard\([\s\S]*?\n}\n/) || [""])[0] + (rd.match(/function HourlyChart\([\s\S]*?\n}\n/) || [""])[0];
  const need = ["Day by day", "Hour by hour", "Day for the hourly charts", "Shade map", "<ShadeMap ", "Cloud cover", "feels like ", " from the ", "Rain not measured", "A trace of rain"];
  const lost = need.filter((s) => !card.includes(s));
  if (card.includes("All 7 days")) fail("the hourly charts offer an \"All 7 days\" view again (owner, 2026-10-14: pick ONE day of the next 7, its hours below)");
  if (!lost.length) ok(`the card renders day by day, hour by hour (one picked day of the 7), cloud cover, feels-like, wind direction and the shade map (${need.length} anchors)`);
  else fail(`the card lost: ${lost.join(" | ")}`);
  const chartNeed = ['"Rain amount ("', '"Chance of rain and cloud cover"', '"Humidity"', '"Wind and gusts"', "name:\"Feels\"", "windArrows", "<HourStepper"]; // the hour picker (its "Pick an hour" group lives in lib/HourTiles.jsx)
  const cLost = chartNeed.filter((s) => !chart.includes(s));
  if (!cLost.length) ok("the hourly chart draws rain AMOUNT, chance with cloud, humidity, feels-like and wind direction, for the picked day");
  else fail(`the hourly chart lost: ${cLost.join(" | ")}`);
  const fc = fs.readFileSync(path.join(ROOT, "lib/forecast.js"), "utf8");
  const crag = (fc.match(/export function fetchCragForecast\([\s\S]*?\n}\n/) || [""])[0];
  if (/apparent_temperature/.test(crag) && /wind_direction_10m/.test(crag)) ok("the crag fetch asks for feels-like and wind direction, which the card reads");
  else fail("the crag fetch no longer asks for feels-like or wind direction");
  const sm = fs.readFileSync(path.join(ROOT, "lib/ShadeMap.jsx"), "utf8");
  if (/IntersectionObserver/.test(sm) && /Couldn’t load the terrain/.test(sm) && /aria-label="Time of day for the shade"/.test(sm)) ok("the shade map loads only near the screen, and says when it failed");
  else fail("the shade map lost its lazy load, its failure state or its slider's name");
  // Owner, 2026-12-25: the slider stopped at sunset (4:39 PM in December) and read as cut short. It runs the whole local day.
  if (/<input type="range" min=\{from\} max=\{to\}/.test(sm) && /localDayStart\(local, dayKey, rise\)/.test(sm) && /local=\{score\.local\}/.test(card) && /local=\{function \(u\) \{ return localAt\(fc, u \/ 1000\); \}\}/.test(fs.readFileSync(path.join(ROOT, "src/components/SunShadeSection.tsx"), "utf8"))) ok("the shade map's slider runs midnight to midnight at the crag, on crag and alpine routes");
  else fail("the shade map's slider no longer runs the whole day: it must go from local midnight to the next (min={from} max={to}), and both cards must hand it local");
  {
    const lf = localFn("America/Los_Angeles", -8 * 3600e3), iso = (d, g) => new Date(localDayStart(lf, d, Date.parse(g))).toISOString();
    const got = [iso("2026-12-25", "2026-12-25T15:55:00Z"), iso("2026-03-09", "2026-03-08T14:30:00Z"), iso("2026-11-01", "2026-11-01T14:40:00Z"), iso("2026-11-02", "2026-11-02T14:40:00Z")];
    const want = ["2026-12-25T08:00:00.000Z", "2026-03-09T07:00:00.000Z", "2026-11-01T07:00:00.000Z", "2026-11-02T08:00:00.000Z"];
    if (got.join() === want.join()) ok("a local day's midnight is found on both sides of a clock change (a 23 and a 25 hour day)");
    else fail("localDayStart found the wrong midnight: " + got.join(" ") + " (want " + want.join(" ") + ")");
  }
  // The score reads route.aspect, then the crag's areas.aspect. The ASPECT & SUN card must read the same two, or a crag whose
  // wall facing came from the area says "No aspect recorded" directly under a score that used one.
  const sunPanel = fs.readFileSync(path.join(ROOT, "src/components/AspectSunPanel.tsx"), "utf8");
  if (/route\._dbArea\.aspect/.test(sunPanel) && !/sunReadout\(route\.aspect/.test(sunPanel)) ok("the Aspect & sun card reads the crag's wall aspect as well as the route's, like the score does");
  else fail("the Aspect & sun card reads only the route's own aspect, so a crag whose facing is on its area says none is recorded under a score that used one");
  // A WET MORNING UNDER A GOOD DAY (owner's note, 2026-10-28): red morning tiles beside a Good day read as a contradiction
  // unless the card says the day is its best 3 hours and the rock is wet until a stated hour; each tile names its dryness.
  const rd2 = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
  if (/data-wet-until="1"[^\n]{0,200}"Rock likely wet until "\+clockHr\(wetTill\.hr\)/.test(rd2) && /", rock about "\+Math\.round\(x\.dryFrac\*100\)\+"% dry"/.test(rd2)) ok("a day with wet morning hours says when the rock dries, and each wet hour tile says how dry it is");
  else fail("the wet-morning line or the hour tiles' dryness label is gone: red tiles under a Good day read as a contradiction again");
  if (/data-dew-until="1"[^\n]{0,200}"Air at its dew point until "\+clockHr\(dewTill\.hr\)/.test(rd2) && /const dewTill=[^\n]*\/dew point\/\.test\(c\.why\)/.test(rd2)) ok("...and a dew-capped morning under a Good day says until when, too (most red mornings were dew, not rain)");
  else fail("the dew-morning line is gone: a dew-capped red morning under a Good day is unexplained again");
  // MODELS DISAGREE ON RAIN at a crag too, by the alpine card's rule, with the printed day total in the comparison; a failed read adds nothing.
  if (/fetchAlpineSpread\(lat,lng,null\)\.then\(function\(j\)\{if\(\(j as \{ens\?:unknown\}\)\.ens\)_cragSp\[ck\]=j;if\(live\)setSp\(j\);\},function\(\)\{if\(live\)\{setSp\(null\);setSpErr\(true\);\}\}\)/.test(rd2) && /modelSpread\(sp,d\.date,null,d\.rain\)/.test(rd2) && /data-rain-split="1"/.test(rd2)) ok("a crag day the forecast models split on rain says so, with the printed amount in the comparison");
  else fail("the crag card lost its models-disagree-on-rain line, or reads it without the printed day total");
}
function sN0() { return scoreForecast(fixture(), WALL, null, NOW); }

// THE SCORE'S WAIT (owner, 2026-11-25: "Conditions score is slow still"). The card waits for the measured past rain so the
// score is drawn once; one stalled rain window used to hold it for 8 s. Offline, with a stubbed fetch: (a) a window that
// never answers does not hold the read past its deadline, and the windows that did answer are used; (b) a crag outside the
// analysis answers "none" on the newest window, without waiting for the rest; (c) the area page starts the same read.
{
  const realFetch = globalThis.fetch;
  const { fetchMeasuredRain } = await import("../lib/forecast.js");
  const NOWR = Date.UTC(2026, 10, 25, 20, 0, 0), last = Math.floor(NOWR / 216e5) * 216e5, stuck = new Date(last - 3 * 216e5).toISOString().slice(0, 19) + "Z";
  const json = (o) => Promise.resolve(new Response(JSON.stringify(o), { status: 200 }));
  globalThis.fetch = (url) => String(url).includes(stuck) ? new Promise(() => {}) : String(url).includes("geo.weather.gc.ca") ? json({ features: [{ properties: { value: 2.54 } }] }) : json({ data: [] });
  let t0 = Date.now();
  const part = await fetchMeasuredRain(47.8, -121.6, NOWR);
  const tPart = Date.now() - t0;
  globalThis.fetch = (url) => String(url).includes("geo.weather.gc.ca") ? (String(url).includes(new Date(last).toISOString().slice(0, 19)) ? json({ features: [] }) : new Promise(() => {})) : json({ data: [] });
  t0 = Date.now();
  const out = await fetchMeasuredRain(36.1, -115.4, NOWR);
  const tOut = Date.now() - t0;
  globalThis.fetch = realFetch;
  if (part && part.kind === "6h" && part.windows.length === 15 && tPart < 6000) ok(`one stalled rain window no longer holds the score: the read answered in ${tPart} ms with the 15 windows that came back`);
  else fail(`the measured-rain read waited on a stalled window or dropped the ones that answered: ${tPart} ms, ${part ? part.windows.length + " windows" : "none"}`);
  if (out === null && tOut < 1000) ok(`a crag outside the rain analysis answers on its newest window (${tOut} ms), not after every window`);
  else fail(`a crag outside the rain analysis waited ${tOut} ms for every window before answering`);
  const ap = readAppFile(path.join(ROOT, "src/components/AreaPage.tsx"));
  if (/fetchCragForecastMeasured\(Number\(area\.lat\), Number\(area\.lng\)\)/.test(ap)) ok("a crag's page starts its climbs' conditions read, so the score is usually back before the Conditions tab opens");
  else fail("the area page no longer starts the conditions read: the score waits for its whole read again after the climb opens");
}

// 8. ONE TAB AGREES WITH ITSELF ABOUT RAIN (audit 2026-11-26, scripts/audit-conditions-vs-forecast.mjs, 166 crags in 59
//    states and provinces): the forecast panel under the score labelled 192 of 1,162 crag-days "Overcast", "Mostly clear" or
//    "Fog" while printing 0.10"+ of rain -- its day label was the most COMMON hourly code -- and counted the midnight hour's
//    rain into the next day where the score counts it into the day it fell, so the two cards printed 0.18" and 0.41" for one day.
console.log("\n8. ONE TAB — the forecast panel and the score agree about rain");
{
  const { labelCodeOf } = await import("../lib/wxDayLabel.js");
  const codes = Array(18).fill(3).concat(Array(6).fill(63)), rain = Array(18).fill(0).concat(Array(6).fill(0.077));
  if (labelCodeOf(codes, rain) === 63) ok("a day with 0.46\" in six rainy hours and eighteen grey ones is labelled by its rain, not \"Overcast\"");
  else fail(`a wet day is labelled by its most common hour (${labelCodeOf(codes, rain)}), not its rain`);
  const t = codes.slice(); t[20] = 95;
  if (labelCodeOf(t, rain) === 95) ok("a thunderstorm hour labels the day, whatever else it holds");
  else fail("a day with a thunderstorm hour is not labelled a thunderstorm");
  if (labelCodeOf(Array(20).fill(1).concat(Array(4).fill(51)), Array(20).fill(0).concat([0.002, 0, 0, 0])) === 1) ok("a trace under 0.01\" (NWS's measurable) keeps the day's most common sky");
  else fail("a trace of drizzle relabels an otherwise clear day");
  const wp = readAppFile(path.join(ROOT, "src/components/WeatherPanel.tsx"));
  if (/const wxCode=labelCodeOf\(d\.codes,d\.codeRain\)/.test(wp) && /const pCode=labelCodeOf\(b\.codes,b\.codeRain\)/.test(wp)) ok("the panel's day and part labels both come from labelCodeOf, paired with the same hours' rain");
  else fail("WeatherPanel labels a day or a part some other way than labelCodeOf(codes, the same hours' rain)");
  if (/const began=hr===0\?byDay\[prevDayStr\(date\)\]:dd;\s*if\(began\)\{began\.precips\.push\(h\.precipitation\[i\]\)/.test(wp)) ok("the panel counts the midnight hour's rain into the day it fell, as the score does");
  else fail("WeatherPanel's day rain no longer files the midnight value under the day before: the two cards can disagree by an hour's rain");
  // THE NWS HOURLY GRAPH (owner note 2026-11-26: "NWS Hourly graph link didn't work"): NWS's own known issue is that the graph PAGE
  // breaks on a phone, so the row opens the graph IMAGE once the point's office and zone are known.
  const { nwsGraphUrl } = await import("../lib/forecast.js");
  const g = nwsGraphUrl(48.52, -121.03, { wfo: "SEW", zone: "WAZ301" }, true);
  if (/^https:\/\/forecast\.weather\.gov\/meteograms\/Plotter\.php\?lat=48\.5200&lon=-121\.0300&wfo=SEW&zcode=WAZ301&.*unit=1&/.test(g)) ok("the NWS hourly graph is the graph image at the point, with its office and zone, in the climber's units");
  else fail("nwsGraphUrl no longer builds the Plotter image URL with the point, office, zone and unit: " + g);
  const rd = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
  if (/out\.push\(\{n:"NWS hourly graph",u:graph\|\|/.test(rd) && /forecastLinksOf\(route,mtn,showScore,nwsGraph\)/.test(rd) && /fetchNwsZone\(_gLat,_gLng\)\.then/.test(rd)) ok("the NWS hourly graph row opens that image once the zone lookup answers, and the page only until then");
  else fail("the NWS hourly graph row no longer takes the looked-up graph image: it opens the page NWS says breaks on a phone");
}

console.log(failed ? `\ncheck:conditions-score: ${failed} FAILED` : "\ncheck:conditions-score: all passed");
process.exit(failed ? 1 : 0);
