// Conditions for alpine, mountaineering, scrambling, ice and mixed routes: FLAGS, never a score.
//
// There is no published alpine go/no-go standard to score against (owner decision 2026-10-07), and
// the five disciplines do not even agree on which direction a number is bad in -- a cold, clear night
// is GOOD for a glacier (the bridges refreeze) and BAD for a scramble (frost and verglas on the
// holds), a thaw is BAD for waterfall ice and BUILDS snow-ice on a turf route. So each route is read
// as one KIND, and each kind gets only the flags that mean something for it. The research behind
// every threshold is in docs/guards/honesty-claims.md (check:alpine-conditions); a number with no
// published source is labelled a rule of thumb there, and the screen never calls one a standard.
//
// Pure: no fetch, no React. lib/AlpineConditionsCard.jsx feeds it an Open-Meteo hourly series
// (temperature_unit=fahrenheit, wind mph, precipitation inch -- which also makes freezing_level_height
// FEET; visibility is converted back to metres at fetch, lib/forecast.js visibilityInMetres --
// timeformat=unixtime, past_days for the temperature history ice needs).
import { FT_PER_M } from "./unitFactors.js";
import { localFn } from "./conditionsScore.js";
import { iceKind, onPeak } from "./iceKind.js";
import { SPREAD_MODELS, snowCapRatio } from "./forecast.js";

export const ALPINE_COND_DISCIPLINES = ["alpine", "mountaineering", "scrambling", "ice", "mixed"];

/* AID GETS A CONDITIONS TAB, and WHICH CARD depends on the wall (owner, 2026-12-02: route-tab redesign + conditions
   round 6). A BIG WALL -- a commitment grade of IV or more (in `commitment` or leading the grade string), 8 or more
   pitches, or a route on a peak -- is a multi-day objective whose questions are wind, cold and storms: the ALPINE ROCK
   flags card. Every other aid route is a crag climb and gets the crag star score. Measured on 603 catalog aid routes
   (2026-12-02): 40 big walls (39 by pitches, 1 by commitment; none on a peak, no grade string carries the numeral),
   563 crag. Known edge: Upper GOAT (305 m) and Les Gladiateurs (317 m) store no pitch count and read as crag.
   Read by RouteDetail's showScore / showAlpineCond, ConditionsScoreCard's own gate and ClimbMatch's AspectSunPanel `live`
   (wired 2026-12-09, #4379). */
const BIG_WALL_ROMAN = /(^|[\s,(/])(IV|V|VI|VII)(?=$|[\s,)+\-/])/;
export function isBigWallAid(route) {
  if (!route) return false;
  const com = String(route.commitment || "").trim();
  if (/^(IV|V|VI|VII)\b/i.test(com) || BIG_WALL_ROMAN.test(String(route.grade || ""))) return true;
  if ((Number(route.pitches) || 0) >= 8) return true;
  return onPeak(route);
}
// -> "alpine" (the flags card, kind alpinerock) or "crag" (the star score) for an aid route; null for any other discipline.
// `disc` is the route's CATEGORY (ClimbMatchCore catOf), as condKind takes it: catOf reads a legacy
// {discipline:"rock", style:"Aid"} row as aid, which the raw `discipline` would miss (review of #4379).
export function aidCard(route, disc) {
  const d = String(disc || (route && route.discipline) || "").toLowerCase();
  if (d !== "aid") return null;
  return isBigWallAid(route) ? "alpine" : "crag";
}

/* Every threshold, with where it comes from. "published" = a named authority states it; "rule of
   thumb" = several practitioners repeat it; "single source" = one guide or one paper. */
export const LIMITS = {
  gustCaution: 30,      // mph. Rule of thumb: 14ers.com / Met Office mountain forecasts put ridge turnarounds at 30-45 mph.
  gustWarn: 50,         // mph. Met Office: gale is "gusts over 50mph".
  windChillWarn: -18,   // F. NWS wind-chill chart: frostbite on exposed skin in 30 minutes from about -18 F.
  thunderCape: 400,     // J/kg. Single source: a 1994 New Mexico study found CAPE above 400 J/kg useful in predicting lightning. NWS: no CAPE threshold makes storms certain, so this only says "possible".
  thunderOffBy: 12,     // clock hour. Published but disagreeing: CFI 2026 "back to tree line by noon"; Roach "off summits by noon"; CFI 2020 "off summit by 10 a.m.".
  snowNewCaution: 6,    // in / 24 h at the summit band. Avalanche Canada's report prompt names 30 cm in 48 h; ~6 in in a day is half of the "foot in 24 h" instability rule of thumb.
  snowNewWarn: 12,      // in / 24 h. Rule of thumb: "a foot or more of new snow in 24 hours" = obvious instability.
  iceSnowCaution: 2,    // in / 24 h. Single source (Gadd): more than 5 cm in 24 h, stay to simple terrain.
  iceSnowWarn: 4,       // in / 24 h. Single source (Gadd): more than 10 cm, wait 24 h.
  iceGust: 25,          // mph. Single source (Gadd): snow transport starts ~20 km/h, "really moving" ~40 km/h (25 mph) -- loading the bowl above the gully.
  iceWarmNight: 32,     // F. Weiss et al. 2011 (J. Glaciology, published): prolonged >0 C INCLUDING AT NIGHT is the most destabilising condition; DeBruin's chart (single source): "overnight temp over 32F".
  iceWarmDays: 3,       // days with a high over 34 F in a row -- DeBruin (single source).
  iceWarmHigh: 34,
  iceRainIn: 0.02,      // in of rain on the ice or the mixed line, today and the 48 h before: "rain on the ice" (waterfall), "mixed-rain" (crag mixed), one cut.
  iceRise48: 20,        // F rise in 48 h -- DeBruin (single source).
  iceDrop6: 15,         // F fall in 6 h. Weiss et al. (published mechanism, "several C per hour over several hours"); the 15 F / 6 h cut is ours.
  iceColdDays: 3,       // days below freezing in the last 7 before ice can be in. Single source (a forum answer): "several days (up to a week)".
  mixedFrozenDays: 10,  // of the last 14 with a high below freezing. Single source (Abacus): blocks need "a couple of weeks of sub-zero conditions".
  wetRock48: 0.1,       // in of rain in the 48 h before the climb. No published drying time exists; this only says rain fell.
  showerProb: 40,       // % precipitation probability in daylight for a rock route.
  rainOnSnow: 0.02,     // in of RAIN (not snow) on the day on alpine ice, glacier or snow: the waterfall's own ice-rain cut (owner, 2026-12-09).
  spreadGust: 30,       // mph between the models' highest gust of the day. Ours: no published threshold exists.
  spreadHigh: 8,        // F between the models' highs. Ours. Both were 40 / 12 on the full range of THREE models; with SIX
                        // (2026-11-25, Windy audit) the range drops the one highest and one lowest model when four or more
                        // answer (one model alone is an outlier, not a split), and these keep the flag rate: 14 WA/BC points
                        // x 7 days, 3 models at 40 mph flagged 4 of 98 days, 6 models trimmed at 30 mph the same 4 (Baker's
                        // lone 64 mph against four at ~20 now reads as one model, not a split). Highs flagged 0 either way.
  flFarBelowFt: 3000, // a freezing-level split with BOTH ends this far below the top is not counted (modelSpread)
  spreadFreezeFt: 3000, // ft between the models' mean freezing level. Ours. All three sit near the 90th percentile of
                        // the spread measured at six summits over 7 days (2026-10-07): summit gusts disagree by a
                        // median 21 mph on ORDINARY days, so a lower cut flagged most days and meant nothing.
  spreadRain: 0.5,      // inch between the models' day totals, AND the wettest at least twice the driest. Ours. Measured at
                        // 12 summits over 7 days (2026-10-28): the gap's p50 0.03, p90 0.46, so this flags ~1 day in 10 --
                        // Baker 0.04-1.56", Hood 0.48-1.97", the days NWS's own QPF sat at the dry end.
  spreadRainWet: 0.2,   // inch: ...or one source has a wet day (this much or more) while another has a dry one
  spreadRainDry: 0.02,  // (under this). Ours. Adds ~4% of summit-days to the gap rule (3 of 84, 2026-10-28).
  ensWetIn: 0.1,        // inch: a member's day "wet" at or above this (the chance line, ensembleDay). Matches wetRock48.
  ensHighMed: 5,        // F between the ensemble's P10 and P90 high: over this, no better than Medium confidence...
  ensHighLow: 9,        // ...over this, Low. Ours: measured 2026-12-02 at 12 summits and crags x 6 days, 82 members
  ensGustMed: 15,       // mph, the same for the day's top gust (P10-P90)...
  ensGustLow: 25,       // ...and Low. With these, days 0-1 read High 13 of 24 and Low 1; days 4-5 High 0, Low 11 of 24.
  ensWetSure: [20, 80], // % of members wet: inside this band rain is not settled (Medium at best)...
  ensWetCoin: [40, 60], // ...inside this one it is a coin flip (Low).
  aqiCaution: 100,      // US AQI. Published (EPA bands): 101-150 is "unhealthy for sensitive groups"; the flag starts above 100.
  aqiWarn: 150,         // US AQI. Published (EPA bands): 151+ is "unhealthy" for everyone.
  fogM: 1000,           // m. Published convention: fog is visibility under 1 km (AMS Glossary; the aviation standard). Public forecasts use stricter cuts (UK Met Office: under 180 m).
  snowMeasurableIn: 0.1, // in per day. Published (NWS): snowfall of 0.1 in or more is "measurable"; less is a trace.
  snowLevelBelowFt: [500, 1500], // ft below the 0 C line where snow accumulates. NWS-cited studies: 500 to 1500 ft (a rule of thumb: about 300 m = 1000 ft).
  descentShareOfPush: 0.69, // the way down from camp as a share of the way up: 0.41 / 0.59, the catalog's own complete rows (lib/planTimes.js).
  preDawnFloor: 2,      // clock hour. On a day the snow never softens the noon practice starts no earlier than this (Easton's guides leave high camp 2-5 AM; owner, 2026-12-09).
  snowBackBy: 12,       // clock hour. PRACTICE, not a forecast: a glacier or alpine-ice party starts in the dark and plans to be back
                        // off the snow by about midday, whatever the air does. Guided Easton (Mt Baker) summit days leave high camp
                        // 2-5 AM for a 6.5-9 h round trip (Mountain Bureau, Blackbird, Alpine Ascents, Northwest Alpine Guides; RMI
                        // "pre-dawn"); club and self-guided parties leave midnight-2 AM. Snow bridges are strongest after the night's
                        // freeze and weaken from late morning (Cascade Mountain Ascents; pistehors), and the sun softens a sunlit slope
                        // while the free air is still below 0 C, which the freezing level cannot see. Owner, 2026-10-16: on a cold day
                        // the forecast-only deadline read "leave camp by 7:30 AM" on Easton, and "no one leaves camp at 7:30".
  wholeDayUpShare: 0.8, // the way UP as a share of a route's whole-day time, for a route that publishes only that one figure. Measured
                        // 2026-10-08 on the catalog's rows with all three legs stored: (approach + summit) / total is 0.72 at the median
                        // and 0.82 at the 90th percentile (311 rows; 0.80 on the 79 one-day rows that sum to their total). 0.8 sits at that
                        // percentile, so the start it gives is early enough for nine routes in ten. Ours; no guide publishes a split.
};

// One KIND per route. `terrain` is lib/terrain.js routeTerrain(route): {glacier, snow, ...} as "yes"/"no"/"unknown".
// `disc` is catOf(route) -- the CATEGORY the route page gates on, which turns a trad route that
// climbs a peak into "alpine". Reading the raw discipline instead would leave that route with a
// Conditions tab and no card.
export function condKind(route, terrain, disc) {
  const d = String(disc || (route && route.discipline) || "").toLowerCase();
  const g = String((route && route.grade) || "");
  /* Ice and mixed: lib/iceKind.js, the one test the route page layout reads too (cragShaped). Moved there 2026-12-02. */
  const ik = iceKind(route, d);
  if (ik) return ik;
  /* GLACIER WARNINGS ONLY WHERE THERE IS A GLACIER (owner, 2026-11-23). Every mountaineering route used to be
     kind "glacier" unless its text proved there was no snow, so a Class 2 walk-up was told its bridges were
     weak. WA audit: 409 routes on the glacier card, 130 with no glacier travel, 72 of those dry in season.
     The route's own reviewed facts decide now (lib/terrain.js glacierTravel / snowInSeason):
       glacier travel yes, or a glacier word in text nobody has reviewed -> "glacier" (the card as it was);
       reviewed dry on a normal day                                      -> "scramble" (no freeze flags);
       reviewed NO glacier, snow in season or unsettled                  -> "snow" (the freeze matters, bridges do not);
       nothing settled                                                   -> "glacier" (the careful reading).
     A SCRAMBLE that does cross a crevassed glacier (Jack Mountain North Ridge on the Nohokomeen, Tricouni on
     the Borealis: 8 in WA) gets the glacier card, which the discipline alone never gave it. */
  const gt = glacierTravelOf(terrain);
  if (d === "mountaineering") {
    if (gt === "yes" || gt === "likely") return "glacier";
    if (terrain && (terrain.snow === "no" || terrain.snowInSeason === "no")) return "scramble";
    return gt === "no" ? "snow" : "glacier";
  }
  /* REVIEWED, SNOWY, GLACIER NOT SETTLED (owner, 2026-11-24): an alpine or scramble route whose review settled
     snow in season "yes" but could not settle the glacier keeps the glacier card, worded "any snow bridges"
     (bridgeWord "maybe"), as a mountaineering route does. Live check: Forbidden East Ridge, held unsure on its
     glacier, read as plain alpine rock with no snow logic at all; 30 reviewed routes were in that state. A route
     nobody reviewed has both columns null and is not touched. */
  const unsureSnowy = !!terrain && !terrain.glacierReviewed && terrain.snowReviewed === "yes";
  if (d === "scrambling") return gt === "yes" || unsureSnowy ? "glacier" : "scramble";
  // An alpine route GRADED as ice is a snow/ice line: 18 of 5,147 on 2026-10-08 (Triple Couloirs,
  // Chair Peak N Face, Liberty Ridge, the Lane Peak couloirs), which read as rock-dryness before.
  /* A GLACIATED ALPINE ROUTE KEEPS ITS SNOW CONDITIONS. "Alpine" means there is real 5th-class climbing on
     the route; it does not mean the route stays off the ice. El Dorado's East Ridge crosses the Inspiration
     Glacier and then pitches out 5.7, and calling it alpine (it was filed mountaineering) must not strip the
     glacier card -- crevasse bridges, the snow deadline, sun on the face, the avalanche panel -- that the
     mountaineering label carried. Evidence is the route's own terrain read, never the discipline. */
  // A big-wall aid route reads as alpine rock (aidCard); crag aid never reaches this card.
  if (d === "aid") return isBigWallAid(route) ? "alpinerock" : null;
  /* AN ALPINE ROUTE GRADED ONLY BY CLASS (audit 2026-12-02): Borah's Southwest Ridge ("3rd") got the alpine-rock card, a
     wet-rock reading for a walk-up. 262 alpine rows carry a Class 1-4 grade and no 5.x, AI or WI: no roped pitch, so they
     are read as the walk-ups they are -- the glacier card where a glacier is reviewed or named, the snow card where snow
     lies in season (Whitney's Mountaineer's Route) or the name is a couloir, else the scramble card. Their stored
     discipline is left alone: a glacier slog and a rock scramble both sit in it, and only a read of each row can say which. */
  const classOnly = /^\s*(class\s*[1-4]|[1-4](st|nd|rd|th)(\s*class)?)\s*$/i.test(g);
  if (d === "alpine" && classOnly) return gt === "yes" || gt === "likely" || unsureSnowy ? "glacier" : (terrain && (terrain.snowInSeason === "yes" || terrain.snow === "yes")) || /\bcouloir\b/i.test(String((route && route.name) || "")) ? "snow" : "scramble";
  if (d === "alpine") return /\b(WI|AI)\s*\d/i.test(g) ? "alpineice" : gt === "yes" || gt === "likely" || unsureSnowy ? "glacier" : "alpinerock";
  return null;
}
/* "yes" (reviewed), "likely" (a glacier word in unreviewed text), "no", or "unknown". A terrain object without
   the field (the guard's fixtures, an older cached row) is read from `glacier` the way routeTerrain derives it. */
export function glacierTravelOf(terrain) {
  if (!terrain) return "unknown";
  if (terrain.glacierTravel) return terrain.glacierTravel;
  return terrain.glacier === "yes" ? "likely" : terrain.glacier === "no" ? "no" : "unknown";
}
/* How a flag may speak of SNOW BRIDGES: "yes" (reviewed glacier travel: stated), "maybe" (not settled: "any
   snow bridges"), or false (no glacier: never mentioned). The glacier card with nothing settled keeps "maybe";
   alpine ice, a scramble or a rock route only on evidence in its own text. */
export function bridgeWord(kind, terrain) {
  const gt = glacierTravelOf(terrain);
  if (gt === "yes") return "yes";
  // Reviewed snowy, glacier held unsure (see condKind): a text "no" is only the rock-looking guess, so "maybe".
  if (kind === "glacier" && terrain && !terrain.glacierReviewed && terrain.snowReviewed === "yes") return "maybe";
  if (gt === "no" || kind === "snow") return false;
  return kind === "glacier" || gt === "likely" ? "maybe" : false;
}

// Does this kind carry snow-softening logic? Alpine rock and scrambles do when the route itself
// says it crosses snow (a snow approach or descent gully softens like any other).
/* ...ON A NORMAL SUMMIT DAY. Owner, 2026-11-12: the freezing-level and refreeze flags "don't matter for routes
   that don't have a glacier or snow crossings on a normal summit attempt day". `snow: "yes"` is any snow word in
   the route's text, and on 798 alpine-rock/scramble routes that is mostly early-season talk ("the gully holds snow
   into July"). A route reviewed as dry in peak season (terrain.snowInSeason "no": routes.snow_in_season, else the frozen list in lib/snowInSeasonDry.js) carries
   no snow legs; "unsure" keeps them. Glacier and alpine-ice kinds are never affected. */
export function hasSnowLegs(kind, terrain) {
  return kind === "glacier" || kind === "alpineice" || kind === "snow" || ((kind === "alpinerock" || kind === "scramble") && !!terrain && (terrain.snowInSeason === "yes" || (terrain.snow === "yes" && terrain.snowInSeason !== "no")));
}
// Kinds whose day is planned around the snow: started in the dark, back off it by midday, timed against the sun.
export const isSnowKind = (kind) => kind === "glacier" || kind === "alpineice" || kind === "snow";

/* NWS wind chill (F, mph). Defined for T <= 50 F and V >= 3 mph; outside that it is the air temperature. */
export function windChillF(t, v) {
  if (t == null || v == null || t > 50 || v < 3) return t;
  const p = Math.pow(v, 0.16);
  return 35.74 + 0.6215 * t - 35.75 * p + 0.4275 * t * p;
}

/* LOCAL TIME at the forecast point, in the response's own `timezone` (Intl, lib/conditionsScore.js localFn),
   so a series that crosses a daylight-saving change reads right on both sides of it. The card used ONE
   `utc_offset_seconds` -- the offset at fetch time -- for all 21 days (14 past + 7 ahead), so from late
   October or March every hour, sunrise and start time past the change read an hour wrong (a Nov 2 sunrise
   at 6:51 AM PST read 7:51). The offset alone is used only when no zone is named (the guard's fixtures).
   `localAt` is one instant ({date, hr, min}); `hoursLocal` is every hour of a series, read once per series. */
// NOW, when it falls inside the forecast's own hours: the instant localFn judges the device's zone rules at (stale zone data).
function zoneCheckAt(fc) {
  const t = fc && fc.hourly && fc.hourly.time, n = Date.now();
  if (!Array.isArray(t) || !t.length || typeof t[0] !== "number") return undefined;
  return n >= t[0] * 1000 && n <= t[t.length - 1] * 1000 ? n : undefined;
}
export function localAt(fc, unixS) { return localFn(fc && fc.timezone, ((fc && fc.utc_offset_seconds) || 0) * 1000, zoneCheckAt(fc))(unixS * 1000); }
const _loc = new WeakMap();
function hoursLocal(fc) {
  const t = fc.hourly.time, key = (fc.timezone || "") + "@" + (fc.utc_offset_seconds || 0) + "#" + t.length;
  let c = _loc.get(t);
  if (!c || c.key !== key) { const f = localFn(fc.timezone, (fc.utc_offset_seconds || 0) * 1000, zoneCheckAt(fc)); c = { key: key, v: t.map(function (s) { return f(s * 1000); }) }; _loc.set(t, c); }
  return c.v;
}
// The UTC instant (ms) a local DATE starts at in the forecast's zone: 23, 24 or 25 hours before the next one.
export function dayStartMs(fc, date) {
  const want = Date.parse(date + "T00:00:00Z"), f = localFn(fc && fc.timezone, ((fc && fc.utc_offset_seconds) || 0) * 1000, zoneCheckAt(fc));
  let g = want - ((fc && fc.utc_offset_seconds) || 0) * 1000;
  for (let k = 0; k < 3; k++) { const l = f(g), seen = Date.parse(l.date + "T" + String(l.hr).padStart(2, "0") + ":" + String(l.min).padStart(2, "0") + ":00Z"); if (seen === want) break; g -= seen - want; }
  return g;
}

/* Split an Open-Meteo unixtime series into LOCAL days. Each day carries the indices of its own hours
   and of the NIGHT before it (18:00 the evening before to its sunrise), which is when a refreeze
   happens or does not. */
export function localDays(fc) {
  const h = fc && fc.hourly; if (!h || !h.time) return [];
  const loc = hoursLocal(fc), out = [], byDate = {};
  h.time.forEach(function (t, i) {
    const d = loc[i].date;
    if (!byDate[d]) { byDate[d] = { date: d, hours: [] }; out.push(byDate[d]); }
    byDate[d].hours.push(i);
  });
  const sun = {};
  /* A daily row is keyed by the forecast's OWN offset, not the device's zone rules (audit 2026-12-02): Alberta went to
     permanent UTC-6 in November 2026, and a device whose zone data predates it read Open-Meteo's local midnight as
     11 PM the day before, giving every day the NEXT day's sunrise and sunset. The row's midnight plus the offset plus
     6 h lands inside the right date whichever side of a clock change it sits. */
  const offS = fc.utc_offset_seconds || 0;
  if (fc.daily && fc.daily.time) fc.daily.time.forEach(function (t, i) { const ts = typeof t === "number" ? t : Date.parse(t) / 1000; sun[typeof t === "number" ? new Date((ts + offS + 6 * 3600) * 1000).toISOString().slice(0, 10) : String(t).slice(0, 10)] = { rise: fc.daily.sunrise[i], set: fc.daily.sunset[i] }; });
  out.forEach(function (day, k) {
    day.sunrise = sun[day.date] ? sun[day.date].rise : null;
    day.sunset = sun[day.date] ? sun[day.date].set : null;
    const prev = out[k - 1];
    const eve = prev ? prev.hours.filter(function (i) { return localHour(fc, i) >= 18; }) : [];
    const morn = day.hours.filter(function (i) { return day.sunrise != null ? h.time[i] < day.sunrise : localHour(fc, i) < 6; });
    day.night = eve.concat(morn);
  });
  return out;
}
export function localHour(fc, i) { return hoursLocal(fc)[i].hr; }
const pick = (fc, k, idx) => idx.map(function (i) { return fc.hourly[k] ? fc.hourly[k][i] : null; }).filter(function (x) { return typeof x === "number" && isFinite(x); });
const mx = (a) => (a.length ? Math.max.apply(null, a) : null);
const mn = (a) => (a.length ? Math.min.apply(null, a) : null);
const sum = (a) => a.reduce(function (s, x) { return s + x; }, 0);

/* The hour (unix s) after sunrise when the freezing level first rises above `ft`: the air at that
   height goes above 0 C and the snow there starts to soften. null = it stays frozen all day. */
export function softensAt(fc, day, ft) {
  if (ft == null) return null;
  const h = fc.hourly;
  for (const i of day.hours) {
    if (day.sunrise != null && h.time[i] < day.sunrise) continue;
    if (typeof h.freezing_level_height[i] === "number" && h.freezing_level_height[i] > ft) return h.time[i];
  }
  return null;
}
// Hours of the night before `day` with the freezing level BELOW `ft` (the snow there below 0 C).
export function freezeHours(fc, day, ft) {
  if (ft == null) return null;
  return day.night.filter(function (i) { const v = fc.hourly.freezing_level_height[i]; return typeof v === "number" && v < ft; }).length;
}
// First daylight hour with a thunderstorm weather code (95-99), or with CAPE over the cut AND rain
// in the air. {at, likely}; null when neither.
export function thunderOnset(fc, day) {
  const h = fc.hourly;
  for (const i of day.hours) {
    if (h.is_day && h.is_day[i] === 0) continue;
    if (h.weather_code && h.weather_code[i] >= 95) return { at: h.time[i], likely: true };
  }
  for (const i of day.hours) {
    if (h.is_day && h.is_day[i] === 0) continue;
    // Any precipitation, not showers alone (review 2026-12-02): frozenToSnow moves a cold summit's showers into snowfall,
    // and a summer summit's convective snow is still a thunderstorm.
    const wet = (h.showers && h.showers[i] > 0) || (h.precipitation && h.precipitation[i] > 0) || (h.precipitation_probability && h.precipitation_probability[i] >= 30);
    if (h.cape && h.cape[i] >= LIMITS.thunderCape && wet) return { at: h.time[i], likely: false };
  }
  return null;
}

/* The flags for one day. ctx = {
     kind, terrain,
     highFt     -- the route's high point (summit / top of the climbing), the forecast's elevation;
     snowFt     -- the lowest snow the party must recross (highest camp, else halfway up the gain);
     legs       -- {up, down, fromCamp, floor}: hours, from lib/planTimes.js. fromCamp = the day starts
                   at a high camp; floor = the legs are lower bounds, so NO start time is given.
   }
   Returns {flags: [{key, level: "warn"|"caution", v}], start: {at, why} | null, softAt, thunder}.
   A flag carries VALUES (canonical F, mph, inch, ft), never words: the card words it in the
   climber's own units (check:units), so this module stays free of display. */
/* EACH MODEL'S DAY: one local day as each forecast model has it -- its high, low, highest gust, mean freezing
   level and rain total -- for the "Forecast models" table (the side-by-side compare Windy offers) and for
   modelSpread below. A field a model does not publish is null (ECMWF, GEM and UK Met Office send no freezing
   level; AIFS no gusts); a model with no hour on the day is left out. `sp` is fetchAlpineSpread()'s response. */
/* EACH MODEL'S SNOW AT THE CARD'S RATIO (review 2026-12-02): Open-Meteo's per-model snowfall is its snow water x 7,
   while the card's is held to a cold-scaled ratio (capSnowToWater), so the table printed 1.5 in where the card said 4.8
   for the same water at Grand Teton. Each hour's snow water (snowfall / 7) at the same ratio, at that hour's temperature;
   the day row and the by-hour view both read it. Null when the model sent no snowfall. */
export function modelSnowSeries(h, m) {
  const S = h["snowfall_" + m], T = h["temperature_2m_" + m];
  if (!Array.isArray(S)) return null;
  return S.map(function (x, i) { const t = Array.isArray(T) ? T[i] : null; return typeof x === "number" && x > 0 ? (x / 7) * snowCapRatio(typeof t === "number" && isFinite(t) ? t : 32) : x; });
}
/* WHAT FELL AS RAIN (owner 2026-12-16: "rain vs snow on forecast models ... difficult to distinguish"): `precipitation`
   is rain AND melted snow together, so the table printed a snow day's water as if it were rain. Each model's own
   `rain` + `showers` over `idx`, the liquid only; null when the model sent neither, and the table then says
   "precip", never "rain". */
export function modelLiquid(h, m, idx) {
  const R = h["rain_" + m], S = h["showers_" + m];
  if (!Array.isArray(R) && !Array.isArray(S)) return null;
  let tot = 0, any = false;
  idx.forEach(function (i) { [R, S].forEach(function (A) { if (Array.isArray(A) && typeof A[i] === "number") { tot += A[i]; any = true; } }); });
  return any ? tot : null;
}
export function modelDays(sp, date, models) {
  const h = sp && sp.hourly;
  if (!h || !Array.isArray(h.time)) return [];
  const ms = models || SPREAD_MODELS, loc = hoursLocal(sp);
  const idx = [];
  h.time.forEach(function (t, i) { if (loc[i].date === date) idx.push(i); });
  if (!idx.length) return [];
  const accI = accumIdx(sp, idx); // rain counted on the day its hour began, as the card's own total is (accumIdx)
  const total = function (v) { return v.reduce(function (a, b) { return a + b; }, 0); };
  const max = function (v) { return Math.max.apply(null, v); }, min = function (v) { return Math.min.apply(null, v); }, mean = function (v) { return total(v) / v.length; };
  const cols = [["hi", "temperature_2m", max], ["lo", "temperature_2m", min], ["gust", "wind_gusts_10m", max], ["fl", "freezing_level_height", mean], ["rain", "precipitation", total], ["snow", "snowfall", total]];
  return ms.map(function (m) {
    const row = { model: m, hi: null, lo: null, gust: null, fl: null, rain: null, snow: null, liquid: null };
    let any = false;
    cols.forEach(function (c) {
      const a = h[c[1] + "_" + m], v = Array.isArray(a) ? (c[0] === "rain" || c[0] === "snow" ? accI : idx).map(function (i) { return a[i]; }).filter(function (x) { return typeof x === "number"; }) : [];
      if (v.length) { row[c[0]] = c[2](v); any = true; }
    });
    const sc = modelSnowSeries(h, m);
    if (sc && row.snow != null) row.snow = accI.reduce(function (s, i) { return typeof sc[i] === "number" ? s + sc[i] : s; }, 0);
    row.liquid = modelLiquid(h, m, accI);
    return any ? row : null;
  }).filter(Boolean);
}

/* THE MIDDLE OF THE MODELS, column by column, as the table draws it (Windy re-audit 2026-11-26: Windy's compare
   leaves the reader to spot the odd model out; this says which one it is). For each column with two or more
   values: `range` [lo, hi] after the same trim modelSpread flags on (four or more answering: drop the single
   highest and lowest), and `out`, the models whose value that trim dropped -- the table dims those cells. A column
   no model answers is absent. `rows` is modelDays(). */
export function modelMiddle(rows) {
  const out = {};
  ["hi", "lo", "gust", "fl", "rain", "snow"].forEach(function (k) {
    const v = rows.filter(function (r) { return r[k] != null; }).sort(function (a, b) { return a[k] - b[k]; });
    if (v.length < 2) return;
    const mid = v.length >= 4 ? v.slice(1, -1) : v;
    const lo = mid[0][k], hi = mid[mid.length - 1][k];
    // OUT only when the value really lies past the middle's range (review 2026-12-02: six models at 0.00" of rain tied,
    // and the trim dimmed the first and last in model order as if they were the odd ones out).
    out[k] = { range: [lo, hi], out: v.length >= 4 ? v.filter(function (r) { return r[k] < lo || r[k] > hi; }).map(function (r) { return r.model; }) : [] };
  });
  return out;
}

/* EACH MODEL BY THE HOUR, in steps of `step` hours across one local day (Windy's Compare view, re-audit 2026-11-26):
   per step, each model's temperature at the step's first hour, its highest gust in the step, and the rain and new
   snow that FELL in the step (the values stamped at the end of each of its hours, as accumIdx counts a day).
   {slots: [{at, hr}], rows: [{model, cells: [{t, gust, rain, snow}]}]}: `at` is unix s, `hr` the local hour; a value a
   model does not publish is null, and a model with nothing on the day is left out. */
export function modelHours(sp, date, step, models) {
  const h = sp && sp.hourly;
  if (!h || !Array.isArray(h.time)) return { slots: [], rows: [] };
  const ms = models || SPREAD_MODELS, loc = hoursLocal(sp), st = step || 3, groups = [];
  h.time.forEach(function (t, i) {
    if (loc[i].date !== date) return;
    const g = Math.floor(loc[i].hr / st), last = groups[groups.length - 1];
    if (last && last.g === g) last.idx.push(i); else groups.push({ g: g, at: t, hr: loc[i].hr, idx: [i] });
  });
  const num = function (x) { return typeof x === "number" && isFinite(x); };
  const rows = ms.map(function (m) {
    const T = h["temperature_2m_" + m], G = h["wind_gusts_10m_" + m], P = h["precipitation_" + m], S = modelSnowSeries(h, m);
    const acc = function (A, idx) { if (!Array.isArray(A)) return null; const v = idx.map(function (i) { return A[i + 1]; }).filter(num); return v.length ? v.reduce(function (a, b) { return a + b; }, 0) : null; };
    const cells = groups.map(function (gr) {
      const g = Array.isArray(G) ? gr.idx.map(function (i) { return G[i]; }).filter(num) : [];
      return { t: Array.isArray(T) && num(T[gr.idx[0]]) ? T[gr.idx[0]] : null, gust: g.length ? Math.max.apply(null, g) : null, rain: acc(P, gr.idx), snow: acc(S, gr.idx), liquid: modelLiquid(h, m, gr.idx.map(function (i) { return i + 1; })) };
    });
    return cells.some(function (c) { return c.t != null || c.gust != null || c.rain != null; }) ? { model: m, cells: cells } : null;
  }).filter(Boolean);
  return { slots: groups.map(function (gr) { return { at: gr.at, hr: gr.hr }; }), rows: rows };
}

/* HOW SURE THE FORECAST IS, from the ENSEMBLES (plan PR 4, 2026-12-02; Windy shows predictability as coloured dots,
   this says it in words and says why). `ens` is fetchEnsemble()'s response: ECMWF's 50 members and GFS's 30, plus each
   one's control run, every member a whole forecast started from slightly different weather. For one local day, each
   member's high, top gust and rain (the same day rule as modelDays: accumIdx), then across the members:
   hi / gust / rain = [P10, P50, P90]; wet = % of members with LIMITS.ensWetIn or more; n = members counted.
   level "high" | "medium" | "low" is the WORST of three: the high's P10-P90 width, the gust's, and how near the wet
   share is to a coin flip (LIMITS.ens*); `why` names which of "high", "gust", "rain" pulled it down. Null with fewer
   than 10 members on the day: a handful of runs is no spread. Every number is read from the members, never assumed. */
/** @returns {{n: number, hi: number[], gust: number[] | null, rain: number[] | null, wet: number | null, level: "high" | "medium" | "low", why: string[]} | null} */
export function ensembleDay(ens, date) {
  const h = ens && ens.hourly;
  if (!h || !Array.isArray(h.time)) return null;
  const loc = hoursLocal(ens), idx = [];
  h.time.forEach(function (t, i) { if (loc[i].date === date) idx.push(i); });
  if (!idx.length) return null;
  const acc = accumIdx(ens, idx), num = function (x) { return typeof x === "number" && isFinite(x); };
  const his = [], gs = [], rs = [];
  Object.keys(h).forEach(function (k) {
    if (k.indexOf("temperature_2m_") !== 0) return;
    const sfx = k.slice("temperature_2m_".length), T = h[k], G = h["wind_gusts_10m_" + sfx], P = h["precipitation_" + sfx];
    const t = idx.map(function (i) { return T[i]; }).filter(num);
    if (t.length) his.push(Math.max.apply(null, t));
    const g = Array.isArray(G) ? idx.map(function (i) { return G[i]; }).filter(num) : [];
    if (g.length) gs.push(Math.max.apply(null, g));
    const r = Array.isArray(P) ? acc.map(function (i) { return P[i]; }).filter(num) : [];
    if (r.length) rs.push(r.reduce(function (a, b) { return a + b; }, 0));
  });
  if (his.length < 10) return null;
  const pc = function (v, p) { const s = v.slice().sort(function (a, b) { return a - b; }), k = (s.length - 1) * p, f = Math.floor(k), c = Math.min(f + 1, s.length - 1); return s[f] + (s[c] - s[f]) * (k - f); };
  const three = function (v) { return v.length >= 10 ? [pc(v, 0.1), pc(v, 0.5), pc(v, 0.9)] : null; };
  const hi = three(his), gust = three(gs), rain = three(rs);
  const wet = rs.length >= 10 ? Math.round(100 * rs.filter(function (x) { return x >= LIMITS.ensWetIn; }).length / rs.length) : null;
  const inBand = function (x, b) { return x != null && x >= b[0] && x <= b[1]; };
  const lowWhy = [], medWhy = [];
  if (hi[2] - hi[0] > LIMITS.ensHighLow) lowWhy.push("high"); else if (hi[2] - hi[0] > LIMITS.ensHighMed) medWhy.push("high");
  if (gust && gust[2] - gust[0] > LIMITS.ensGustLow) lowWhy.push("gust"); else if (gust && gust[2] - gust[0] > LIMITS.ensGustMed) medWhy.push("gust");
  if (inBand(wet, LIMITS.ensWetCoin)) lowWhy.push("rain"); else if (inBand(wet, LIMITS.ensWetSure)) medWhy.push("rain");
  const level = lowWhy.length ? "low" : medWhy.length ? "medium" : "high";
  return { n: his.length, hi: hi, gust: gust, rain: rain, wet: wet, level: level, why: lowWhy.length ? lowWhy : medWhy };
}

/* MODELS DISAGREE: one local day, read from each forecast model -- its highest gust, its high, and
   its mean freezing level -- and how far apart the models sit. `over` names what is past LIMITS.
   With FOUR or more models answering a field, its range drops the single highest and lowest: one model off
   on its own is an outlier, the split worth a flag is two against two (2026-11-25, six models; LIMITS.spreadGust).
   Null when fewer than two models answered for anything that day: one model is no comparison, and
   it never reads as "they agree". `sp` is fetchAlpineSpread()'s response. `shownRain` is the day's rain total
   the CARD PRINTS (the NBM blend, daySummary): it joins the rain comparison AFTER the trim, because the blend can
   be the wet one on its own (2026-10-29, catalog audit: Mount Adams 0.29", Gilbert Peak 0.28" against 0.00-0.12"
   from all three models and 0.01" from NWS), and a range of the other models never shows that.
   `shown` is that rain total (a number), or {rain, high, gust}: the day's PRINTED high and highest gust join their
   comparisons the same way (2026-11-26 accuracy audit: at Rainier's 14,410 ft summit the printed highs were 13-19 F,
   above all six models' -5 to 12 F on all seven days, and no flag fired because the printed high was never compared). */
export function modelSpread(sp, date, models, shown) {
  return spreadOfRows(modelDays(sp, date, models), shown);
}
/* modelSpread on modelDays() rows already read; `shown` null compares the MODELS ALONE (the table's middle row says
   "split" only where they split among themselves -- review 2026-12-02: a printed high 10 F off six models that sat
   within 3 F flagged "high", and the middle row printed "11-14 F, split"). The printed value joins a comparison only
   where two or more models answered it: one model and the print are no comparison either. The LOW is not compared:
   measured 2026-12-02 at Rainier, Baker and Stuart, the six models' night lows sat 10-20 F apart on most nights (a cold
   pool one model sees and another does not; the UK model ran 10-20 F below the rest), so it would flag nearly every day. */
export function spreadOfRows(rows, shown) {
  if (!rows || !rows.length) return null;
  const sh = shown != null && typeof shown === "object" ? shown : { rain: shown };
  const vals = function (k) { return rows.map(function (r) { return r[k]; }).filter(function (x) { return x != null; }).sort(function (a, b) { return a - b; }); };
  const trim = function (v) { return v.length >= 4 ? v.slice(1, -1) : v; };
  const range = function (v) { return v.length >= 2 ? [v[0], v[v.length - 1]] : null; };
  const withShown = function (v, x) { return v.concat(v.length >= 2 && typeof x === "number" && isFinite(x) ? [x] : []).sort(function (a, b) { return a - b; }); };
  const gust = range(withShown(trim(vals("gust")), sh.gust)), high = range(withShown(trim(vals("hi")), sh.high)), fl = range(trim(vals("fl"))), rain = range(withShown(trim(vals("rain")), sh.rain));
  if (!gust && !high && !fl && !rain) return null;
  const overOf = function (g, hi, f, r) {
    const o = [];
    if (g && g[1] - g[0] >= LIMITS.spreadGust) o.push("gust");
    if (hi && hi[1] - hi[0] >= LIMITS.spreadHigh) o.push("high");
    // ...unless every model puts it FAR below the top (audit 2026-12-02: 8 of 11 such flags, e.g. Borah at 2,300 and
    // 6,900 ft against a 12,662 ft top): the top is frozen either way, so the split changes nothing up there.
    if (f && f[1] - f[0] >= LIMITS.spreadFreezeFt && !(typeof sh.topFt === "number" && f[1] < sh.topFt - LIMITS.flFarBelowFt)) o.push("fl");
    // A big gap, or a WET day against a DRY one (spreadRainWet / spreadRainDry): 0.25" against 0.00" is under the gap and still two different days.
    if (r && ((r[1] - r[0] >= LIMITS.spreadRain && r[1] >= 2 * r[0]) || (r[1] >= LIMITS.spreadRainWet && r[0] < LIMITS.spreadRainDry))) o.push("rain");
    return o;
  };
  const over = overOf(gust, high, fl, rain);
  /* WHO SPLIT (review 2026-12-02): `models` is the same test on the models alone, with their own ranges; a column in
     `over` and not in `models` split only because THIS forecast sits off models that agree, and the flag says so
     rather than "the models disagree" (the table's middle row and "off the models" line draw the same split). */
  const mg = range(trim(vals("gust"))), mh = range(trim(vals("hi"))), mr = range(trim(vals("rain")));
  const shownOf = { gust: sh.gust, high: sh.high, rain: sh.rain };
  return { gust, high, fl, rain, over, models: { gust: mg, high: mh, fl: fl, rain: mr, over: overOf(mg, mh, fl, mr) }, shown: shownOf };
}

/* SUN ON THE FACE (research 2026-10-08): the latest the CLIMB can start and still be above each
   height of the face before the sun first reaches the steep ground there — no lag counted, since
   none is known (minutes to hours). The party is taken to gain ALL its height on the climb, evenly,
   from `fromFt` to `topFt` in `climbH` hours: an approach gains some first, so this errs early.
   bands: [{ ft, at }] (at = unix s) from lib/terrainShade.js faceSunBands, read by the card; this
   module never reads terrain. {at, ft, sunAt} for the band that binds; null when none does. */
export function sunClimbStart(bands, fromFt, topFt, climbH) {
  if (!bands || !bands.length || fromFt == null || topFt == null || !(topFt > fromFt) || !(climbH > 0)) return null;
  let best = null;
  bands.forEach(function (b) {
    if (!(b.ft > fromFt) || b.ft > topFt) return;
    const at = b.at - climbH * 3600 * (b.ft - fromFt) / (topFt - fromFt);
    if (!best || at < best.at) best = { at: at, ft: b.ft, sunAt: b.at };
  });
  return best;
}

/** @returns {{flags: {key: string, level: string, v: object}[], start: {at: number, why: string, backBy: number, forecast?: {at: number} | null, sun: {ft: number, sunAt: number}}, softAt: number, thunder?: {at: number, likely?: boolean} | null, noFreeze?: boolean, sun?: {ft: number, sunAt: number} | null, sunCold?: boolean, read: {wind: number | null, newSnow: number}}} `read` is the wind and new snow the flags were judged on, for the climber's own limits (lib/condLimits.js); start and softAt are null on a day without one: every reader tests them before reading */
export function dayFlags(fc, days, k, ctx) {
  const day = days[k], h = fc.hourly, flags = [], kind = ctx.kind;
  const add = (key, level, v) => flags.push({ key, level, v: v || {} });
  const dayIdx = day.hours.filter(function (i) { return !h.is_day || h.is_day[i] === 1; });
  const gust = mx(pick(fc, "wind_gusts_10m", dayIdx));
  const prior = (n) => { const out = []; for (let j = k - n; j < k; j++) if (days[j]) out.push.apply(out, days[j].hours); return out; };
  // What FELL in a span counts the hours that began in it (accumIdx), as the readout's New snow does (review 2026-12-02:
  // snow stamped at midnight was the readout's day and the NEXT day's flag).
  const before48 = prior(2), snow24 = sum(pick(fc, "snowfall", accumIdx(fc, prior(1)))), rain48 = sum(pick(fc, "rain", accumIdx(fc, before48))) + sum(pick(fc, "showers", accumIdx(fc, before48))); // showers are rain too (review of #4357): the wet-rock flag missed convective days
  const snowToday = sum(pick(fc, "snowfall", accumIdx(fc, day.hours)));
  const thunder = thunderOnset(fc, day);
  let softAt = null, start = null, sun = null, sunCold = false;

  if (kind === "waterfall" || kind === "cragmixed") {
    // Temperature HISTORY at the climb, not the day's softening (Weiss et al.; Parks Canada).
    const nightMin = mn(pick(fc, "temperature_2m", day.night));
    /* WARM DAYS SINCE THE LAST HARD FREEZE (reviews of #4357 and #4364). Walk back from this day, at most a week: a day
       with a high BELOW 32 F is a hard freeze and ends the count; a missing day ends it too (no reading, no claim). Count
       the days with a high over LIMITS.iceWarmHigh (34 F) on the way. So a spell that froze hard since says nothing, a
       33-34 F day between warm ones does not reset a thaw that is still going, and the text says "in the past week" rather
       than a run that could read "15 days" off the 14 past days or under-report one at "7". */
    const highOf = function (j) { return days[j] ? mx(pick(fc, "temperature_2m", days[j].hours)) : null; };
    let warmRun = 0; for (let j = k; j >= Math.max(0, k - 6); j--) { const hj = highOf(j); if (hj == null || hj < 32) break; if (hj > LIMITS.iceWarmHigh) warmRun++; }
    /* A CRAG MIXED line with an ICE part (a WI grade) climbs ice that thaws and rains like a waterfall's (owner, 2026-12-09,
       round 6): Frankenstein's M5 beside a waterfall warning "No freeze" and "Rain on the ice" read only the turf line. */
    const iceToo = kind === "waterfall" || !!(ctx.terrain && ctx.terrain.iceGrade);
    if (iceToo) {
      if (nightMin != null && nightMin > LIMITS.iceWarmNight) add("ice-warm-night", "warn", { low: nightMin });
      if (warmRun >= LIMITS.iceWarmDays) add("ice-warm-run", "warn", { days: warmRun, over: LIMITS.iceWarmHigh });
      const t48 = pick(fc, "temperature_2m", before48.concat(day.hours.slice(0, 6)));
      if (t48.length > 1 && t48[t48.length - 1] - mn(t48) >= LIMITS.iceRise48) add("ice-rise", "caution", { delta: t48[t48.length - 1] - mn(t48) });
      const tt = pick(fc, "temperature_2m", day.hours); let drop = 0; for (let a = 0; a + 6 < tt.length; a++) drop = Math.max(drop, tt[a] - tt[a + 6]);
      if (drop >= LIMITS.iceDrop6) add("ice-drop", "caution", { delta: drop });
      { const iw = accumIdx(fc, before48).concat(accumIdx(fc, day.hours)); if (sum(pick(fc, "rain", iw)) + sum(pick(fc, "showers", iw)) > LIMITS.iceRainIn) add("ice-rain", "warn"); } // showers too (review of #4342): one cut, one measure with mixed-rain
      // The PAST WEEK is the seven days before this one (round 6: the old 7-day list minus today held six, while the flag says
      // "past week" and LIMITS.iceColdDays counts of seven).
      const week = []; for (let j = k - 7; j < k; j++) if (days[j]) week.push(mx(pick(fc, "temperature_2m", days[j].hours)));
      const cold = week.filter(function (t) { return t != null && t < 32; }).length;
      if (cold < LIMITS.iceColdDays) add("ice-not-in", "caution", { cold: cold });
      // Snow loading the ice ON the climbing day counts as yesterday's does (round 6): the summer kinds already take the
      // larger of the two (`newSnow` below); the waterfall read yesterday's alone, so today's storm flagged tomorrow.
      const iceSnow = Math.max(snow24, snowToday);
      if (iceSnow >= LIMITS.iceSnowWarn) add("ice-snow", "warn", { inch: iceSnow });
      else if (iceSnow >= LIMITS.iceSnowCaution) add("ice-snow", "caution", { inch: iceSnow });
      if (gust != null && gust >= LIMITS.iceGust) add("ice-wind", "caution", { gust: gust });
    }
    /* "Turf needs weeks of cold" only where the route's own text names turf (owner, 2026-12-09): bolted limestone
       dry-tooling (Vail, the Playground, Grotto Canyon) has none, and the line misstated it there. */
    if (kind === "cragmixed" && ctx.terrain && ctx.terrain.turf) {
      const highs14 = []; for (let j = k - 14; j < k; j++) if (days[j]) highs14.push(mx(pick(fc, "temperature_2m", days[j].hours)));
      const frozen = highs14.filter(function (t) { return t != null && t < 32; }).length;
      if (highs14.length >= 10 && frozen < LIMITS.mixedFrozenDays) add("mixed-not-frozen", "caution", { frozen: frozen, of: highs14.length });
    }
    /* EVERY CRAG MIXED LINE gets the two things any mixed climber reads (owner, 2026-12-09, round 6): of 1,186 crag-mixed
       routes none carries a WI grade and 12 name turf, so after the turf and WI rules ~1,170 showed only thunder. A line
       with a WI part already has the waterfall's flags; the rest get RAIN on the route (the waterfall's 0.02 in cut,
       today and the 48 h before) and a RUN OF WARM DAYS (the waterfall's 3 days over 34 F), worded for rock and ice. */
    /* Review of #4305: SHOWERS count as rain (Open-Meteo reports them apart, as rain-on-snow already adds); the warm run must
       END TODAY (a spell that froze hard four days since is not "thin or gone"); and a turf route keeps only its own turf
       line, which already speaks for the thaw. */
    if (kind === "cragmixed" && !iceToo) {
      /* Second review (#4342, #4346): each day's high is read from `days` itself, so a missing day breaks a run instead of
         joining two; FROZEN means this day stays below freezing (< 32 F, as every other frozen-day test here), and then
         the text speaks of what is STILL wet as a glaze -- never "wet rock and dripping ice" on a 17 F day. A drying day
         in between is why it says "anything still wet" rather than promising a glaze (live audit: Canmore, rain at 37 F,
         35 F, then 17 F). And a turf route loses the thaw line only when its own turf line actually showed this day. */
      const wetIdx = accumIdx(fc, before48).concat(accumIdx(fc, day.hours));
      const wet = sum(pick(fc, "rain", wetIdx)) + sum(pick(fc, "showers", wetIdx));
      if (wet > LIMITS.iceRainIn) { const hk = highOf(k), ti = accumIdx(fc, day.hours); add("mixed-rain", "caution", { inch: wet, frozen: hk != null && hk < 32, rainToday: sum(pick(fc, "rain", ti)) + sum(pick(fc, "showers", ti)) > 0.005 }); }
      const turfLine = flags.some(function (f) { return f.key === "mixed-not-frozen"; });
      if (warmRun >= LIMITS.iceWarmDays && !turfLine) add("mixed-thaw", "caution", { days: warmRun, over: LIMITS.iceWarmHigh });
    }
    if (thunder && thunder.likely) add("thunder", "warn", { likely: true, at: thunder.at });
    return { flags, start: null, softAt: null, thunder, read: { wind: gust, newSnow: Math.max(snow24, snowToday) } };
  }

  // ── Summer kinds: glacier, alpine ice/mixed, alpine rock, scramble ──
  const snowLegs = hasSnowLegs(kind, ctx.terrain);
  /* NO REFREEZE, NO SNOW DEADLINE. With the snow unfrozen all night there is no frozen window to be
     back down in: softensAt() would return the first daylight hour, and a start counted back from it
     read "be back down by 8:00 AM, when the snow starts to soften" beside a warning that it starts
     soft (Easton Glacier, live, 2026-10-07). So that day gets no snow-anchored start at all. */
  let noFreeze = false;
  if (snowLegs && ctx.snowFt != null) {
    const fh = freezeHours(fc, day, ctx.snowFt);
    softAt = softensAt(fc, day, ctx.snowFt);
    // "Bridges" only where the party is on a glacier (bridgeWord): a snow climb, a snow scramble or a snowy rock approach has none.
    if (fh === 0) { add("no-refreeze", "warn", { ft: ctx.snowFt, glacier: bridgeWord(kind, ctx.terrain) }); noFreeze = true; }
  }
  if (ctx.highFt != null) {
    const flNight = mn(pick(fc, "freezing_level_height", day.night)), flDay = mx(pick(fc, "freezing_level_height", dayIdx));
    if (snowLegs && flNight != null && flNight > ctx.highFt) add("fl-above-night", "warn");
    // `ice`: there is ice above the party to fall (a glacier, an ice line); without it a thaw sheds wet snow and rock.
    else if (snowLegs && flDay != null && flDay > ctx.highFt + 2000) add("fl-above", "caution", { above: flDay - ctx.highFt, ice: kind === "alpineice" || !!bridgeWord(kind, ctx.terrain), atPoint: !!(ctx && ctx.noHeight) });
    const wetPrior = sum(pick(fc, "precipitation", accumIdx(fc, prior(1)))) > 0.02; // counted as the readout counts it (accumIdx)
    const flPrior = mn(pick(fc, "freezing_level_height", prior(1).concat(day.night))); // null = no reading, and null < 9000 is TRUE in JS: it must not become a red flag
    if ((kind === "scramble" || kind === "alpinerock" || ctx.rockToo) && wetPrior && flPrior != null && flPrior < ctx.highFt) add("verglas", "warn");
  }
  if ((kind === "scramble" || kind === "alpinerock" || ctx.rockToo) && rain48 >= LIMITS.wetRock48) add("wet-rock", "caution", { inch: rain48 });
  /* SAME-DAY RAIN on rock. A scramble too (audit 2026-11-26, owner note "...a proper score based on the actual conditions, for
     example rain"): the research table behind these kinds says scrambling leads with WET ROCK, but a scramble only had the
     wet-rock flag for rain in the 48 h BEFORE the day, so a day forecast to pour on the scramble itself flagged nothing. */
  /* ...but not on a day whose precipitation all falls as SNOW (round 6: Longs' Keyhole at a 14 F high read "80% chance of
     rain ... downclimbing wet rock" over 11.5 in of snow). The new-snow flag speaks for that day; a chance with no
     water forecast at all keeps its "no measurable rain" wording. */
  const liquid = sum(pick(fc, "rain", dayIdx)) + sum(pick(fc, "showers", dayIdx)), allSnow = liquid < 0.005 && sum(pick(fc, "snowfall", dayIdx)) > 0;
  /* RAIN ON SNOW AND ICE (owner, 2026-12-09, round 6): alpine ice, glacier and snow routes had no rain flag at all --
     Huntington's South Gully took 0.24" and 0.38" of rain with nothing said while the waterfall 10 km away warned
     "Rain on the ice". Rain only: the precipitation that fell as snow is the new-snow flag's. */
  if (kind === "alpineice" || kind === "glacier" || kind === "snow") {
    const dayRain = sum(pick(fc, "rain", accumIdx(fc, day.hours))) + sum(pick(fc, "showers", accumIdx(fc, day.hours)));
    if (dayRain > LIMITS.rainOnSnow) add("rain-on-snow", "caution", { inch: dayRain, ice: kind === "alpineice", glacier: bridgeWord(kind, ctx.terrain) });
  }
  if (!allSnow && (kind === "alpinerock" || kind === "scramble" || ctx.rockToo)) { const pp = mx(pick(fc, "precipitation_probability", dayIdx)); if (pp != null && pp >= LIMITS.showerProb) add("showers", "caution", Object.assign({ pct: pp, scramble: kind === "scramble" && !ctx.rockToo }, wetSpan(fc, dayIdx))); }
  const newSnow = Math.max(snow24, snowToday);
  if (newSnow >= LIMITS.snowNewWarn) add("new-snow", "warn", { inch: newSnow, scramble: kind === "scramble", atPoint: !!(ctx && ctx.noHeight) });
  else if (newSnow >= LIMITS.snowNewCaution || ((kind === "scramble" || kind === "alpinerock") && newSnow >= 1)) add("new-snow", "caution", { inch: newSnow, scramble: kind === "scramble", atPoint: !!(ctx && ctx.noHeight) });
  /* WIND AT THE SUMMIT'S HEIGHT (back-test 2026-12-02, lib/forecast.js freeAirSeries): the 10 m gust is read over each
     model's smoothed ground, and at Rainier's summit it said 3-14 mph while the free air at that height ran about 39.
     On a peak route the day's wind is the larger of the two (observed gusts at exposed 11-12,000 ft passes were about
     1.0 x the free-air wind). Waterfall ice and crag mixed sit low in a valley, so they keep the 10 m gust.
     WHICH HOURS (accuracy audit 2026-12-02): a peak day starts in the dark -- Rainier's summit pushes leave camp at
     midnight to 2 AM -- so on a peak route the wind is judged from MIDNIGHT TO SUNSET, not daylight alone. Daylight
     alone missed a 63 mph night at Rainier's summit while the readout printed it. The valley kinds keep daylight. */
  const peak = kind !== "waterfall" && kind !== "cragmixed";
  /* ...and not an hour already PAST (review 2026-12-02): at 3:45 PM, Whitney's 2 AM gust raised today's warning for a
     day the climber can only still be out in. Today counts from the current hour on; a day already gone is not shown. */
  const nowS = ctx && typeof ctx.nowSec === "number" ? ctx.nowSec : Date.now() / 1000, dh = day.hours;
  const isToday = dh.length > 0 && h.time[dh[0]] <= nowS && nowS < h.time[dh[dh.length - 1]] + 3600;
  const windIdx = peak ? dh.filter(function (i) { return (day.sunset == null || h.time[i] < day.sunset) && (!isToday || h.time[i] + 3600 > nowS); }) : dayIdx;
  // Today, once its first hours are gone, the flag says "from now to sunset" (review 2026-12-02), and a point with no
  // height says "the map point's height", not the summit's (`ctx.noHeight`).
  const fromNow = peak && isToday && h.time[dh[0]] + 3600 <= nowS, atPoint = !!(ctx && ctx.noHeight);
  const gustW = peak ? mx(pick(fc, "wind_gusts_10m", windIdx)) : gust;
  const free = peak ? mx(pick(fc, "wind_free_air", windIdx)) : null;
  const wind = free != null && (gustW == null || free > gustW) ? free : gustW, aloft = free != null && wind === free && free !== gustW;
  if (wind != null && wind >= LIMITS.gustWarn) add("wind", "warn", { gust: wind, aloft: aloft, dark: peak, fromNow: fromNow, atPoint: atPoint });
  else if (wind != null && wind >= LIMITS.gustCaution) add("wind", "caution", { gust: wind, aloft: aloft, dark: peak, fromNow: fromNow, atPoint: atPoint });
  /* WIND CHILL in the same wind and the same hours (2026-12-02): on a peak route the hour's wind is the larger of the
     10 m wind and the free air at the summit's height, as the wind flag above. Where the free-air wind is the one
     taken, so is the free air's TEMPERATURE at that height (temp_free_air, lib/forecast.js fetchFreeAirMiddle) when it
     was read: the 2 m temperature over a model's ground beside the free air's wind put Rainier's chill at -36 to -39 F,
     where the free air's own pair said -14 to -25 and NWS's wind-chill grid -16 to -25 (audit 2026-12-02). */
  let chill = null, chillAloft = false;
  (peak ? windIdx : day.hours).forEach(function (i) {
    const w10 = h.wind_speed_10m ? h.wind_speed_10m[i] : null, wf = free != null && h.wind_free_air ? h.wind_free_air[i] : null;
    const up = typeof wf === "number" && isFinite(wf) && (w10 == null || wf > w10);
    const tf = up && h.temp_free_air ? h.temp_free_air[i] : null, c = windChillF(typeof tf === "number" && isFinite(tf) ? tf : h.temperature_2m[i], up ? wf : w10);
    if (typeof c === "number" && isFinite(c) && (chill == null || c < chill)) { chill = c; chillAloft = up; }
  });
  if (chill != null && chill <= LIMITS.windChillWarn) add("wind-chill", "warn", { chill: chill, aloft: chillAloft, atPoint: atPoint });
  if (thunder) add("thunder", thunder.likely ? "warn" : "caution", { likely: thunder.likely, at: thunder.at });

  // ── Start time: each kind counts back from its OWN deadline (research, 2026-10-07) ──
  const L = ctx.legs;
  if (L && !L.floor && L.up != null) {
    const cands = [];
    // Snow: back DOWN off the snow before it softens (owner: "going down is more dangerous").
    if (snowLegs && softAt != null && !noFreeze) {
      const need = L.fromCamp ? L.up * (1 + LIMITS.descentShareOfPush) : L.up + (L.down || 0);
      cands.push({ at: softAt - need * 3600, why: "snow" });
    }
    // Thunder: scrambles and glaciers off the summit by noon (or the forecast onset, if earlier);
    // alpine rock starts DOWN (the rappels) before it.
    if (thunder) {
      const noon = noonOf(fc, day), off = Math.min(noon, thunder.at);
      cands.push({ at: off - L.up * 3600, why: kind === "alpinerock" ? "storm-descent" : "storm-summit" });
    }
    /* Sun: be above each height of the face before the sun first reaches the steep ground there.
       Glacier and alpine ice only: on rock and scrambles sun dries and warms. Not after a night that
       never froze, at the snow or anywhere on the route: then nothing is frozen in place to begin
       with, and a deadline would promise a safe window there isn't. */
    /* ...and only where the AIR there goes above freezing that day: the sun sets the hour on a warm
       day, it does not make a cold one warm (Goûter: rockfall rose ~3 h after the air at the top
       passed 0 °C and fell away when it dropped below; Dischma, 20 years of wet-snow slides: air
       temperature mattered, radiation did not). Without this, Liberty Ridge on a 10 °F day read
       "leave camp 7:45 PM" to be past ground the sun lit at sunrise. */
    const sunOn = ctx.sun && isSnowKind(kind) && !noFreeze && !flags.some(function (f) { return f.key === "fl-above-night"; });
    const flMax = mx(pick(fc, "freezing_level_height", dayIdx)), warm = sunOn ? ctx.sun.bands.filter(function (b) { return flMax != null && b.ft <= flMax; }) : [];
    sun = sunOn ? sunClimbStart(warm, ctx.sun.fromFt, ctx.sun.topFt, L.fromCamp ? L.up : L.tech) : null;
    sunCold = !!(sunOn && !sun && sunClimbStart(ctx.sun.bands, ctx.sun.fromFt, ctx.sun.topFt, L.fromCamp ? L.up : L.tech));
    if (sun) cands.push({ at: sun.at - (L.fromCamp ? 0 : L.hike || 0) * 3600, why: "sun", sun: sun });
    /* PRACTICE: back off the snow by midday (LIMITS.snowBackBy). The forecast deadlines above only say how LATE
       a party may start; on a cold, clear day they all fall late (Easton, 2026-10-16: "leave camp by 7:30 AM"),
       and nobody starts a glacier then. Glacier and alpine ice only, and only after a night that froze: with
       nothing frozen there is no frozen window to be back in, and the card says so instead. `forecast` keeps
       the latest start the forecast alone allows, so the card can show both. */
    const forecastStart = cands.length ? cands.slice().sort(function (a, b) { return a.at - b.at; })[0] : null;
    /* ...but on a day the snow never SOFTENS -- the freezing level stays below the snow all day -- the practice is a normal
       pre-dawn start, not an earlier one (owner, 2026-12-09, round 6): Gerber-Sink's freezing level topped out at 4,921 ft
       against a 5,570 ft camp, and a 10-hour push counted back from noon read "leave camp 7:06 PM the evening before"
       for snow that stays frozen all day. Then the start is never before LIMITS.preDawnFloor on the day itself. */
    /* Review of #4250: floor only on a day the freezing level is KNOWN and below the snow (a missing read is not "stays
       frozen", and the card would say it is), and only a start that lands the night before. A push counted back two or
       more days stays as it is, so the card still says "Too long for one push" instead of a 2 AM start nobody can finish. */
    /* Second review (#4259): "known" means EVERY daylight hour was read -- `pick` drops a null hour, so a read missing the
       warm midday hours used to leave only the cold ones to decide it -- and the floor applies only when the push, started
       at the floor, ends that same day. A 20 h push from camp (x1.69 = 34 h) counts back to the night before, but floored
       to 2 AM it would end the next morning: that is a push too long for one day, and it is left as it was. */
    const flRead = pick(fc, "freezing_level_height", dayIdx);
    const frozenAllDay = dayIdx.length > 0 && flRead.length === dayIdx.length && flMax != null && ctx.snowFt != null && flMax < ctx.snowFt;
    if (isSnowKind(kind) && snowLegs && ctx.snowFt != null && !noFreeze && !flags.some(function (f) { return f.key === "fl-above-night"; })) {
      const need = L.fromCamp ? L.up * (1 + LIMITS.descentShareOfPush) : L.up + (L.down || 0), back = backByOf(fc, day);
      let at = back - need * 3600, floored = false;
      if (frozenAllDay) { const fl = preDawnOf(fc, day), dayEnd = dayEndOf(fc, days, k); /* the next local midnight (fourth review): not the last forecast hour, nor the first hour + 24 h */ if (at < fl && fl + need * 3600 <= dayEnd) { at = fl; floored = true; } }
      if (!forecastStart || at < forecastStart.at) cands.push({ at: at, why: "snow-noon", backBy: back, forecast: forecastStart, frozenDay: floored, returnAt: floored ? at + need * 3600 : null });
    }
    if (cands.length) start = cands.sort(function (a, b) { return a.at - b.at; })[0];
  }
  return { flags, start, softAt, thunder, noFreeze, sun, sunCold, read: { wind: wind, newSnow: newSnow } };
}
// The pre-dawn floor on the climbing day itself (LIMITS.preDawnFloor, local clock hour).
/* THE NEXT LOCAL MIDNIGHT after day k (fourth review): the next day's first hour when the forecast has it (right on a
   23 h spring-forward day and a 25 h fall-back one); else this day's own local midnight (its first hour less its local
   hour, so a day the forecast starts mid-afternoon still ends at midnight) plus 24 h. */
function dayEndOf(fc, days, k) {
  const next = days[k + 1];
  if (next && next.hours && next.hours.length) return fc.hourly.time[next.hours[0]];
  const i0 = days[k].hours[0];
  return fc.hourly.time[i0] - localHour(fc, i0) * 3600 + 86400;
}
// The first hour AT OR AFTER the floor, so the spring-forward day (no 2:00 local) floors at 3:00, not at 2 h of real time.
function preDawnOf(fc, day) { const i = day.hours.find(function (j) { return localHour(fc, j) >= LIMITS.preDawnFloor; }); return i != null ? fc.hourly.time[i] : fc.hourly.time[day.hours[0]] + LIMITS.preDawnFloor * 3600; }
function backByOf(fc, day) { const i = day.hours.find(function (j) { return localHour(fc, j) === LIMITS.snowBackBy; }); return i != null ? fc.hourly.time[i] : fc.hourly.time[day.hours[0]] + LIMITS.snowBackBy * 3600; }
function noonOf(fc, day) { const i = day.hours.find(function (j) { return localHour(fc, j) === LIMITS.thunderOffBy; }); return i != null ? fc.hourly.time[i] : fc.hourly.time[day.hours[0]] + LIMITS.thunderOffBy * 3600; }

/* SMOKE AND AIR QUALITY for one local day, from Open-Meteo's air-quality forecast (`air`, unixtime +
   utc_offset_seconds, hourly us_aqi and pm2_5). Returns {max, maxAt, pm} -- the day's WORST hourly US AQI,
   when, and the PM2.5 then -- or null when the forecast has no hour for that day (it runs about 5 days):
   never 0, never "clean". What the number is (open-meteo.com/en/docs/air-quality-api, 2026-10-08): PM
   is a rolling average over the PRECEDING 24 hours, so an hour's AQI lags a smoke plume's arrival and
   its clearing; the grid is ~45 km (global) or ~11 km (Europe) and the cell is chosen at a similar
   elevation, so smoke pooled in one valley, or aloft above the route, is not seen. */
export function airDay(air, date) {
  const h = air && air.hourly; if (!h || !h.time || !h.us_aqi) return null;
  const loc = hoursLocal(air);
  let max = null, at = null;
  h.time.forEach(function (t, i) {
    if (loc[i].date !== date) return;
    const v = h.us_aqi[i];
    if (typeof v === "number" && isFinite(v) && (max == null || v > max)) { max = v; at = i; }
  });
  if (max == null) return null;
  const pm = h.pm2_5 && typeof h.pm2_5[at] === "number" ? h.pm2_5[at] : null;
  return { max: max, at: h.time[at], pm: pm };
}
// The EPA's word for a US AQI.
export function aqiWord(a) { return a <= 50 ? "Good" : a <= 100 ? "Moderate" : a <= 150 ? "Unhealthy for sensitive groups" : a <= 200 ? "Unhealthy" : a <= 300 ? "Very unhealthy" : "Hazardous"; }
// The flag for that day, or null: caution above 100, warning above 150. An unread day is no flag AND no claim.
export function smokeFlag(a) { return a && a.max > LIMITS.aqiCaution ? { key: "smoke", level: a.max > LIMITS.aqiWarn ? "warn" : "caution", v: { aqi: a.max, at: a.at, pm: a.pm } } : null; }

/* WEATHER ALERTS for one local day. `json` is fetchPointAlerts()'s response. An alert's WINDOW is its event
   window, onset (else effective) to `ends` (else `expires`). `ends` wins on purpose: the MESSAGE `expires`
   hours before the event ends when it is due to be reissued (a Blowing Dust Advisory read expires 7:15 AM,
   ends 7 PM, live 2026-10-08), and reading `expires` would drop a live alert hours early.
   What an alert is (not what we infer): it covers a forecast ZONE, which can be far larger than a route and
   span very different heights, and alerts are issued only a day or two ahead -- so none is not an all-clear.
   Returns a list, sorted most severe first; [] means "none active that day", and a null `json` is "not read". */
export function normAlerts(json) {
  const out = [];
  ((json && json.features) || []).forEach(function (f) {
    const p = f && f.properties; if (!p || !p.event) return;
    const t = function (x) { const v = x ? Date.parse(x) : NaN; return isFinite(v) ? v : null; };
    const what = /\*\s*WHAT\.\.\.([\s\S]*?)(?:\n\s*\n|$)/.exec(p.description || "");
    out.push({ id: f.id || p.id || p.event, event: p.event, severity: p.severity || "Unknown", urgency: p.urgency || null, certainty: p.certainty || null,
      start: t(p.onset) != null ? t(p.onset) : t(p.effective), end: t(p.ends) != null ? t(p.ends) : t(p.expires),
      what: what ? what[1].replace(/\s+/g, " ").trim() : null });
  });
  return out;
}
const SEV_RANK = { Extreme: 0, Severe: 1, Moderate: 2, Minor: 3, Unknown: 4 };
// `at` is the forecast (its zone: a day is 23 to 25 hours across a clock change) or, in the guard, a fixed offset in seconds.
export function alertsForDay(alerts, date, at) {
  const next = new Date(Date.parse(date + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
  const fc = typeof at === "object" && at ? at : { utc_offset_seconds: at || 0 };
  const d0 = dayStartMs(fc, date), d1 = dayStartMs(fc, next);
  return (alerts || []).filter(function (a) { return (a.start == null || a.start < d1) && (a.end == null || a.end > d0); })
    .sort(function (a, b) { return (SEV_RANK[a.severity] != null ? SEV_RANK[a.severity] : 4) - (SEV_RANK[b.severity] != null ? SEV_RANK[b.severity] : 4); });
}
// Extreme and Severe alerts are warnings; every other issued alert is a caution (it is an alert because someone issued it).
export function alertLevel(a) { return a.severity === "Extreme" || a.severity === "Severe" ? "warn" : "caution"; }

/* SNOWFALL HISTORY at the forecast point, from the forecast model's own past hours (the card asks for 14
   past days). `today` is the local date the card opens on. A day counts when its snowfall reaches the NWS's
   "measurable" (0.1 in). Returns {lastDate, lastIn, daysAgo, totalIn, days} -- the last measurable day, how
   long ago (0 = today), its depth, the total over the days read -- or {none:true, days} when no day reached
   it, or null with no history at all. MODELLED, not measured: the past hours are the model's analysis, and
   no validated "days since snowfall" cut exists for avalanche or conditions (instability depends on weak
   layers beneath the new snow, days to weeks), so this states the facts and flags nothing. */
/** @returns {{none: true, days: number, totalIn: number, lastDate?: undefined, lastIn?: undefined, daysAgo?: undefined} | {none?: undefined, lastDate: string, lastIn: number, daysAgo: number, totalIn: number, days: number} | null} */
export function snowHistory(fc, today, nowSec) {
  const days = localDays(fc).filter(function (d) { return d.date <= today; });
  if (!days.length || !fc.hourly.snowfall) return null;
  const upto = nowSec != null ? nowSec : Date.now() / 1000;
  let last = null, total = 0, read = 0;
  days.forEach(function (d) {
    const idx = d.hours.filter(function (i) { return fc.hourly.time[i] <= upto; });
    const v = pick(fc, "snowfall", idx);
    if (!v.length) return;
    read++;
    const s = sum(v); total += s;
    if (s >= LIMITS.snowMeasurableIn) last = { date: d.date, inch: s };
  });
  if (!read) return null;
  if (!last) return { none: true, days: read, totalIn: total };
  return { lastDate: last.date, lastIn: last.inch, daysAgo: Math.round((Date.parse(today) - Date.parse(last.date)) / 864e5), totalIn: total, days: read };
}
/* SNOW LEVEL on a day with precipitation: where it falls as snow. The forecast gives the freezing level
   (the 0 C height); snow accumulates a few hundred to ~1500 ft BELOW it (NWS-cited studies: 500 to 1500 ft;
   heavier precipitation lowers it more), so the range is the freezing level over the wet hours less those
   offsets. A rule of thumb with a stated range, not a forecast of the snow line. null on a dry day. */
/** @returns {{flLo: number, flHi: number, snowLo: number, snowHi: number, wetHours: number} | null} */
export function snowLevel(fc, day) {
  const wet = day.hours.filter(function (i) { return typeof fc.hourly.precipitation[i] === "number" && fc.hourly.precipitation[i] > 0; });
  const fl = pick(fc, "freezing_level_height", wet);
  if (!fl.length) return null;
  const lo = mn(fl), hi = mx(fl);
  return { flLo: lo, flHi: hi, snowLo: Math.max(0, lo - LIMITS.snowLevelBelowFt[1]), snowHi: Math.max(0, hi - LIMITS.snowLevelBelowFt[0]), wetHours: wet.length };
}
/* FOG HOURS: daylight hours the model's visibility is under 1 km (the meteorological fog definition).
   Visibility must be METRES here: the fetch converts it (lib/forecast.js visibilityInMetres), because the
   request's inch units return it in feet. Returns {hours, first} or null. A model diagnostic from humidity,
   cloud and aerosol: nothing published verifies it in mountain terrain, and no whiteout standard exists, so
   it is a caution that says so, never a whiteout forecast, and no fog hour is not a clear day. */
export function fogHours(fc, day) {
  const h = fc.hourly; if (!h.visibility) return null;
  const idx = day.hours.filter(function (i) { return (!h.is_day || h.is_day[i] === 1) && typeof h.visibility[i] === "number" && h.visibility[i] < LIMITS.fogM; });
  if (!idx.length) return null;
  return { hours: idx.length, first: h.time[idx[0]] };
}

/* HOW MUCH AND WHEN, not only how likely (owner's note, 2026-10-28: "it usually says a percentage, but not an
   expected amount of rain"). Over the hours `idx`: the total precipitation (inch, liquid, snow melted in), the
   number of wet hours, and the span from the start of the first wet hour to the end of the last (unix s:
   precipitation[i] is the hour ENDING at time[i]). Mountain-Forecast and the NWS hourly graph print the amount
   beside the chance; a chance alone cannot tell a passing shower from a soaking. */
export function wetSpan(fc, idx) {
  const h = fc.hourly, P = h.precipitation || [], wet = idx.filter(function (i) { return typeof P[i] === "number" && P[i] > 0; });
  const t = function (i) { return typeof h.time[i] === "number" ? h.time[i] : Date.parse(h.time[i]) / 1000; };
  return { inch: sum(pick(fc, "precipitation", idx)), hrs: wet.length, from: wet.length ? t(wet[0]) - 3600 : null, to: wet.length ? t(wet[wet.length - 1]) : null };
}

/* A DAY'S RAIN HOURS, counted the way the crag score (lib/conditionsScore.js) and the forecast panel count them
   (2026-11-26 accuracy audit): precipitation[i] and snowfall[i] are the hour ENDING at time[i], so the local-midnight
   value is the PREVIOUS evening's. `idx` is one local day's hour indices, in order: its own midnight value leaves,
   and the next day's midnight value joins. Counted by stamp, the alpine card and the panel under it on one tab could
   print two different totals for the same day. */
export function accumIdx(fc, idx) {
  if (!idx.length) return idx;
  const loc = hoursLocal(fc), out = idx.filter(function (i) { return loc[i].hr !== 0; }), nx = idx[idx.length - 1] + 1;
  if (nx < loc.length && loc[nx].hr === 0) out.push(nx);
  return out;
}

// What the day looks like at the forecast's height, for the card's readout (canonical units).
/** @returns {{hi: number | null, lo: number | null, flLo: number | null, flHi: number, flMean: number | null, gust: number | null, gustDay: number | null, free: number | null, snow: number, liquid: number | null, precip: number, precipHrs: number, precipFrom: number | null, precipTo: number | null, popMax: number | null}} flHi is null only where flLo is (the readers test flLo first) */
export function daySummary(fc, day) {
  const h = fc.hourly, dayIdx = day.hours.filter(function (i) { return !h.is_day || h.is_day[i] === 1; });
  const t = pick(fc, "temperature_2m", day.hours), fl = pick(fc, "freezing_level_height", day.hours), acc = accumIdx(fc, day.hours), w = wetSpan(fc, acc);
  return { hi: mx(t), lo: mn(t), flLo: mn(fl), flHi: mx(fl), flMean: fl.length ? sum(fl) / fl.length : null, gust: mx(pick(fc, "wind_gusts_10m", day.hours)), free: mx(pick(fc, "wind_free_air", day.hours)), gustDay: mx(pick(fc, "wind_gusts_10m", dayIdx)),
    snow: sum(pick(fc, "snowfall", acc)), liquid: h.rain || h.showers ? sum(pick(fc, "rain", acc)) + sum(pick(fc, "showers", acc)) : null, precip: w.inch, precipHrs: w.hrs, precipFrom: w.from, precipTo: w.to, popMax: mx(pick(fc, "precipitation_probability", day.hours)) };
}

/* THE CLIMBER'S OWN TEMPERATURE RANGE, compared with a day's forecast at the route's height. This is
   NOT a flag and NOT a score: no published temperature range exists for alpine, ice or mixed (the
   guidance is qualitative; the one hazard with a number, a thaw, is already iceWarmNight and friends),
   so a range is only ever the climber's own, and it adds one plain sentence. Nothing here reaches
   dayFlags, a level, a count on the day tab or a start time. `range` is [lo, hi] in F, `hi`/`lo` are
   the day's highest and lowest forecast temperatures (daySummary). Null when any is missing. */
export function rangeNote(range, hi, lo) {
  if (!range || range.length !== 2 || hi == null || lo == null) return null;
  const r0 = range[0], r1 = range[1];
  if (hi < r0) return { rel: "below" };
  if (lo > r1) return { rel: "above" };
  if (lo >= r0 && hi <= r1) return { rel: "within" };
  return { rel: lo < r0 && hi > r1 ? "both" : lo < r0 ? "partly-below" : "partly-above" };
}

// The local date "now" falls on, in the forecast's own timezone -- the first day the card offers.
export function todayOf(fc, nowMs) {
  return localAt(fc, (nowMs != null ? nowMs : Date.now()) / 1000).date;
}

/* A WHOLE-DAY ROW publishes ONE car-to-car time and no split (188 rows measured 2026-10-08: 81 alpine,
   58 scrambling, 47 mountaineering, 2 ice). It used to get no start at all, and the card said the Plan
   tab's estimate was "only a minimum" -- which a published total is not.
   A start can be counted back from the total alone where every deadline the kind has needs only the way
   UP and the whole day: a scramble or an alpine rock route (the thunder noon, and the snow where there
   is some, which needs up + down = the total itself). The way up is then WHOLE_DAY_UP_SHARE of the day, an
   assumption the card says out loud. Glaciers and alpine ice are left without a start: their sun
   deadline counts the walk in and the climb separately, and a total cannot give it.
   Checked against the guide starts stored on 151 of these rows: noon minus the way up at the MEDIAN
   share (0.72) lands on the guide's own start at the median (0 h apart; the middle 80% run from 1.0 h
   later to 1.6 h earlier); at 0.8 the start is a median 1.0 h earlier, and earlier than the guide's on
   85% of rows. Early is the safe error. */
export function wholeDayLegs(totalHrs, kind) {
  if (typeof totalHrs !== "number" || !(totalHrs > 0) || (kind !== "scramble" && kind !== "alpinerock")) return null;
  const up = totalHrs * LIMITS.wholeDayUpShare;
  return { up, down: totalHrs - up, total: totalHrs };
}

/* The snow elevation the party must get back below in time: the highest camp on the route, else
   halfway between the trailhead pin and the high point, else halfway up its gain from the high point.
   Halfway is an assumption, and the card says which it used.
   The TRAILHEAD comes first (2026-11-23) because the stored gain is the whole outing's climbing: every
   up-and-down on the approach is in it, so on a long approach half of it reaches below the trailhead
   (Jack Mountain North Ridge read "No overnight freeze at 1,643 ft", under a 9,066 ft summit). A pin at
   or above the high point is not a trailhead to measure from, and falls through to the gain. */
function trailheadPinFt(route) {
  const ws = route && Array.isArray(route.waypoints) ? route.waypoints : [];
  for (const w of ws) {
    const k = w ? String(w.type || "").trim().toLowerCase() : "";
    if (k !== "trailhead" && k !== "trailhead/pass") continue;                           // the two spellings WP_TYPE_MAP reads as Trailhead
    const ft = w.elev != null ? +w.elev : w.elevM != null ? w.elevM * FT_PER_M : null;   // feet, else metres (lib/camps.js campElevFt)
    return ft != null && isFinite(ft) ? ft : null;                                    // the FIRST trailhead, as lib/camps.js reads it
  }
  return null;
}
export function snowFloorFt(route, campFt) {
  if (campFt != null) return { ft: Math.round(campFt), basis: "camp" };
  const hp = route && route.highPointFt, gain = route && route.gainM != null ? route.gainM * FT_PER_M : null;
  const th = trailheadPinFt(route);
  if (hp != null && th != null && th < hp) return { ft: Math.round((th + hp) / 2), basis: "trailhead" };
  if (hp != null && gain != null && gain > 0) return { ft: Math.round(hp - gain / 2), basis: "halfway" };
  return null;
}
