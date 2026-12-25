// check:alpine-conditions — the alpine Conditions tab says what each discipline's OWN conditions
// mean, counts its start time back from the Planner's own estimate, and never claims what it did not
// read.
//
// The owner's decisions (2026-10-07): alpine, mountaineering, scrambling, ice and mixed routes get a
// Conditions tab of FLAGS, never stars; the start time gets a party back DOWN off the snow before it
// softens ("going down is more dangerous"); and each discipline is checked against what is published
// online, because they disagree on which direction a number is bad in. A cold clear night is good
// for a glacier and bad for a scramble; a thaw ruins waterfall ice and builds snow-ice on a turf
// route. One flag set for all five would tell one of them the opposite of the truth, so this guard
// holds each kind to its own set:
//   1. KIND      — every route is read as the right kind (waterfall vs alpine ice, crag vs alpine mixed,
//                  and the trad-on-a-peak route the page calls "alpine").
//   2. GLACIER   — refreeze and the softening hour read off the freezing level at the snow's height;
//                  the start is that hour minus up AND down (or the summit leg x 1.69 from camp); a
//                  Planner estimate that is only a floor gives NO start, because it would be too late.
//   3. SCRAMBLE  — thunder anchors the start (off the summit by noon, or the onset if earlier); a cold
//                  wet night is VERGLAS, and there is no refreeze flag at all on snow-free rock.
//   4. ROCK      — showers and storms anchor the start of the DESCENT.
//   5. ICE/MIXED — waterfall ice reads the temperature HISTORY (warm nights, warm runs, rain, the ice
//                  not in yet) and never gets a start time; crag mixed reads weeks of freeze, never a
//                  warm-spell flag.
//   6. WORDS     — every flag words itself in the climber's units, and carries no display text of its own.
//   7. REACH     — the tab is offered on these disciplines and not on crags, the stars never mount on
//                  them, the weather panel moved off Safety for them, and a failed forecast says so.
//   8. LIVE READS — avalanche danger, snow on the ground and recent outcomes: off season, no rating,
//                  outside every zone and a failed read are four answers and none is "Low"; the snow
//                  station is the nearest within 30 km and says how far and how much lower; outcomes
//                  are the last 60 days of Summit / Attempt / Turned around reports, nothing inferred,
//                  and every discipline on this tab can log a Turned around. The season is read at the
//                  TOP of the climb, with snowfall, and says it is a guide, not a forecast.
//                  A day the forecast MODELS disagree on gets a caution; one model is no comparison.
//   9. SUN AND SHADE — the terrain's shadow on the route's OWN pins (summit, base, highest camp), a
//                  line per kind on what the sun does there, steep-and-sunlit ground only where snow or
//                  ice is in play.
//  10. SUN ON THE FACE — glacier and alpine ice count the start back from the first sun on the steep
//                  ground of the face (owner: "do what you recommend", research 2026-10-08): be above
//                  each height before the sun reaches it, no lag; never on rock or a scramble, never
//                  after a night that did not freeze; and the card says what it could not read.
//  11. WHOLE-DAY ROWS — a route that publishes ONE car-to-car time is counted back from that total only
//                  for a scramble or alpine rock route (the way up taken as wholeDayUpShare of it, said
//                  out loud); a glacier or alpine ice row, or a multi-day one, keeps NO start and is no
//                  longer called "only a minimum".
// Thresholds and their research live in docs/guards/honesty-claims.md.
import { blankComments } from "./lib/blank-comments.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { readAppFile } from "./lib/guard-sources.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// flagText (the words every flag prints) moved to the shared lib in PR67; the wording checks read both.
const FLAG_WORDS = fs.readFileSync(path.join(ROOT, "lib", "alpineConditionsShared.js"), "utf8");
const require_ = createRequire(import.meta.url);
const ENTRY = `
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import RouteDetail from ${JSON.stringify(path.join(ROOT, "RouteDetail.jsx"))};
export * from ${JSON.stringify(path.join(ROOT, "lib", "alpineConditions.js"))};
export { flagText, forecastPoint, KIND_LABEL } from ${JSON.stringify(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"))};
export { backupCandidates, dryWeek, drierPeaks } from ${JSON.stringify(path.join(ROOT, "lib", "backupPeaks.js"))};
export { planTimes } from ${JSON.stringify(path.join(ROOT, "lib", "planTimes.js"))};
export { CRAG_SCORE_DISCIPLINES, monthlyClimate } from ${JSON.stringify(path.join(ROOT, "lib", "conditionsScore.js"))};
export { fetchDryWeeks, fetchAlpineClimate, nwsHeightShiftF, visibilityInMetres, heightRead, shiftToHeight, freeAirSeries, freeAirMiddle, onHours, trueHeightUrl, atTrueHeight, frozenToSnow, capSnowToWater, snowCapRatio, zoneLocalTimes, NBM_TOP_M } from ${JSON.stringify(path.join(ROOT, "lib", "forecast.js"))};
export { clockOf } from ${JSON.stringify(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"))};
export { __set_UNITS, tickTypesFor, NONCOMPLETION_TICKS } from ${JSON.stringify(path.join(ROOT, "ClimbMatchCore.jsx"))};
export { inGeometry, zoneFor, avyReading, DANGER_NAME } from ${JSON.stringify(path.join(ROOT, "lib", "avalanche.js"))};
export { nearestStation, snowReading } from ${JSON.stringify(path.join(ROOT, "lib", "snotel.js"))};
export { kmBetween } from ${JSON.stringify(path.join(ROOT, "lib", "geo.js"))};
export { recentOutcomes, reportFreshness, sunPins, sunFace } from ${JSON.stringify(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"))};
const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const noop = () => {};
export function render(route, tab) {
  return renderToStaticMarkup(React.createElement(QueryClientProvider, { client: qc },
    React.createElement(RouteDetail, { route, initialSubTab: tab, onBack: noop, onSubTab: noop,
      contribs: [], myReports: [], connections: [], comments: {}, hzVotes: {}, sunReports: {},
      gearEdits: {}, diffRatings: {}, crewsForRoute: [], myStars: {}, presence: null })));
}
`;
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-alpcond-")), "bundle.cjs");
await build({ stdin: { contents: ENTRY, resolveDir: ROOT, loader: "js" }, bundle: true, format: "cjs", platform: "node", jsx: "automatic", loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" }, outfile: out, logLevel: "error" });
const A = require_(out);

let fail = 0, ran = 0;
const eq = (label, got, want) => {
  const good = JSON.stringify(got) === JSON.stringify(want);
  ran++; if (!good) fail++;
  console.log(`  ${good ? "ok  " : "FAIL"} ${label}${good ? "" : `  got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`);
};

/* A synthetic Open-Meteo response in the units the card asks for: UTC, sunrise 06:00, sunset 18:00,
   21 days (14 past + today + 6). `at(dayIndex, hour)` gives each field; day 14 is "today". */
const DAY0 = Date.UTC(2026, 0, 1) / 1000;
function forecast(at) {
  const time = [], H = { temperature_2m: [], precipitation: [], rain: [], showers: [], snowfall: [], weather_code: [], cape: [], freezing_level_height: [], wind_speed_10m: [], wind_gusts_10m: [], cloud_cover: [], precipitation_probability: [], is_day: [] };
  for (let d = 0; d < 21; d++) for (let h = 0; h < 24; h++) {
    const v = Object.assign({ t: 25, fl: 5000, p: 0, rain: 0, showers: 0, snow: 0, code: 0, cape: 0, wind: 5, gust: 10, pp: 0 }, at(d, h));
    time.push(DAY0 + (d * 24 + h) * 3600);
    H.temperature_2m.push(v.t); H.precipitation.push(v.p + v.rain + v.showers); H.rain.push(v.rain); H.showers.push(v.showers); H.snowfall.push(v.snow);
    H.weather_code.push(v.code); H.cape.push(v.cape); H.freezing_level_height.push(v.fl); H.wind_speed_10m.push(v.wind); H.wind_gusts_10m.push(v.gust);
    H.cloud_cover.push(0); H.precipitation_probability.push(v.pp); H.is_day.push(h >= 6 && h < 18 ? 1 : 0);
  }
  const daily = { time: [], sunrise: [], sunset: [] };
  for (let d = 0; d < 21; d++) { daily.time.push(DAY0 + d * 86400); daily.sunrise.push(DAY0 + d * 86400 + 6 * 3600); daily.sunset.push(DAY0 + d * 86400 + 18 * 3600); }
  return { utc_offset_seconds: 0, hourly: Object.assign({ time }, H), daily };
}
const T = 14, clock = (s) => (s - DAY0) / 3600 - T * 24; // hours from today's midnight
const run = (fc, ctx) => { const days = A.localDays(fc); return A.dayFlags(fc, days, T, ctx); };
const keys = (r) => r.flags.map((f) => f.key + ":" + f.level);
const has = (r, k) => r.flags.some((f) => f.key === k);
const LEGS = { up: 6, down: 4, fromCamp: false, floor: false };

console.log("1. KIND — each route is read as its own discipline");
const k = (route, terrain, disc) => A.condKind(route, terrain || {}, disc);
eq("roadside WI4 on a crag is WATERFALL ice", k({ discipline: "ice", grade: "WI4" }), "waterfall");
eq("AI3 is ALPINE ice", k({ discipline: "ice", grade: "AI3" }), "alpineice");
eq("WI3 with snow in its grade is ALPINE ice", k({ discipline: "ice", grade: "WI3 Steep Snow" }), "alpineice");
eq("WI4 filed on a PEAK is alpine ice", k({ discipline: "ice", grade: "WI4", _dbArea: { areaType: "peak" } }), "alpineice");
eq("a 2-pitch M7 is CRAG mixed", k({ discipline: "mixed", grade: "M7", pitches: 2 }), "cragmixed");
eq("a 5-pitch M6 with no snow in its grade (Asteroid Alley) is ALPINE mixed", k({ discipline: "mixed", grade: "M6", pitches: 5 }), "alpineice");
eq("mountaineering is GLACIER & snow", k({ discipline: "mountaineering" }, { snow: "unknown" }), "glacier");
eq("...unless its own text says no snow, when it is read as a scramble", k({ discipline: "mountaineering" }, { snow: "no" }), "scramble");
eq("scrambling is SCRAMBLING", k({ discipline: "scrambling" }), "scramble");
eq("a trad route the page calls alpine (it climbs a peak) is ALPINE ROCK", k({ discipline: "trad" }, {}, "alpine"), "alpinerock");
eq("an ALPINE route graded AI is alpine ice, not rock (Chair Peak N Face, AI2)", k({ discipline: "alpine", grade: "AI2" }, {}, "alpine"), "alpineice");
eq("...and one graded WI (Triple Couloirs, WI3)", k({ discipline: "alpine", grade: "WI3" }, {}, "alpine"), "alpineice");
eq("...while an alpine rock grade stays alpine rock", k({ discipline: "alpine", grade: "5.8" }, {}, "alpine"), "alpinerock");
eq("a GLACIATED alpine route (El Dorado East Ridge: Inspiration Glacier, then 5.7) keeps the GLACIER card", k({ discipline: "alpine", grade: "5.7" }, { glacier: "yes", snow: "yes" }, "alpine"), "glacier");
eq("...but an alpine route with snow and NO glacier stays alpine rock (snow legs only)", k({ discipline: "alpine", grade: "5.7" }, { glacier: "no", snow: "yes" }, "alpine"), "alpinerock");
eq("...and a glaciated alpine route graded AI/WI is still alpine ice", k({ discipline: "alpine", grade: "AI3" }, { glacier: "yes" }, "alpine"), "alpineice");
/* GLACIER WARNINGS ONLY WHERE THERE IS A GLACIER (owner, 2026-11-23). The reviewed facts (routes.glacier_travel,
   routes.snow_in_season, read by lib/terrain.js as glacierTravel / snowInSeason) decide the kind, not the
   discipline alone. WA audit: 130 of 409 glacier-card routes had no glacier travel, 72 of them dry in season. */
eq("mountaineering reviewed NO glacier, snow in season (Mount Adams South Climb) is a SNOW CLIMB, not a glacier", k({ discipline: "mountaineering" }, { glacierTravel: "no", glacier: "no", snow: "yes", snowInSeason: "yes" }), "snow");
eq("...reviewed no glacier with the snow not settled is still a snow climb (the freeze may matter; bridges do not)", k({ discipline: "mountaineering" }, { glacierTravel: "no", glacier: "no", snow: "unknown", snowInSeason: "unknown" }), "snow");
eq("...reviewed DRY on a normal day (a Class 2 walk-up) is read as a scramble: no snow card at all", k({ discipline: "mountaineering" }, { glacierTravel: "no", glacier: "no", snow: "yes", snowInSeason: "no" }), "scramble");
eq("...reviewed glacier travel is the glacier card", k({ discipline: "mountaineering" }, { glacierTravel: "yes", glacier: "yes", snow: "yes", snowInSeason: "yes" }), "glacier");
eq("...a glacier word in text nobody reviewed keeps the glacier card (the careful reading)", k({ discipline: "mountaineering" }, { glacierTravel: "likely", glacier: "yes", snow: "yes" }), "glacier");
eq("a SCRAMBLE reviewed as crossing a crevassed glacier (Jack Mountain North Ridge) gets the GLACIER card", k({ discipline: "scrambling" }, { glacierTravel: "yes", glacier: "yes", snow: "yes", snowInSeason: "yes" }), "glacier");
eq("...but a glacier WORD in an unreviewed scramble's text does not promote it", k({ discipline: "scrambling" }, { glacierTravel: "likely", glacier: "yes", snow: "yes" }), "scramble");
/* Owner, 2026-11-24: a route REVIEWED snowy whose glacier stayed unsure keeps the glacier card, "any snow bridges".
   Live: Forbidden East Ridge (alpine, text reads as rock) showed no snow logic at all. Both columns null = nobody
   looked = untouched. */
{
  const held = { glacierTravel: "no", glacier: "no", snow: "yes", snowInSeason: "yes", glacierReviewed: null, snowReviewed: "yes" };
  const never = { glacierTravel: "no", glacier: "no", snow: "no", snowInSeason: "no", glacierReviewed: null, snowReviewed: null };
  eq("an ALPINE route reviewed snowy with its glacier held unsure (Forbidden East Ridge) gets the glacier card", k({ discipline: "alpine", grade: "5.8" }, held, "alpine"), "glacier");
  eq("...a SCRAMBLE in the same state too", k({ discipline: "scrambling" }, held), "glacier");
  eq("...and its bridges are 'any snow bridges', never stated, even though its text reads as rock", A.bridgeWord("glacier", held), "maybe");
  eq("...an alpine route nobody reviewed (both columns null) stays alpine rock", k({ discipline: "alpine", grade: "5.8" }, never, "alpine"), "alpinerock");
  eq("...a route REVIEWED no glacier stays off the card even when snowy", k({ discipline: "alpine", grade: "5.8" }, Object.assign({}, held, { glacierReviewed: "no" }), "alpine"), "alpinerock");
  const { routeTerrain } = await import(pathToFileURL(path.join(ROOT, "lib", "terrain.js")).href);
  eq("routeTerrain hands condKind the two reviewed columns on their own", [routeTerrain({ id: "x", discipline: "alpine", grade: "5.8", snow_in_season: "yes" }).snowReviewed, routeTerrain({ id: "x", discipline: "alpine", grade: "5.8", snow_in_season: "yes" }).glacierReviewed, routeTerrain({ id: "x", discipline: "alpine", glacier_travel: "no" }).glacierReviewed], ["yes", null, "no"]);
  // A SCRAMBLE IS NOT RULED OUT OF AVALANCHE TERRAIN BY SILENCE (owner, 2026-12-09, round 6): Borah's SW Ridge lost its
  // Avalanche section on no evidence. Silent text -> "unknown" (the section stays); a REVIEWED dry season, or the route's
  // own "no avalanche terrain", is the evidence for "no". `snow` itself is unchanged.
  const silent = routeTerrain({ id: "x", discipline: "scrambling", grade: "3rd", description: "Follow the ridge over Chicken Out Ridge to the summit." });
  const reviewedDry = routeTerrain({ id: "x", discipline: "scrambling", grade: "3rd", snow_in_season: "no", description: "Follow the ridge to the summit." });
  eq("a scramble whose text is silent about snow keeps avalanche 'unknown' (the section stays), while its snow reading stays 'no'; a reviewed dry season says 'no'",
    [silent.avalanche, silent.snow, reviewedDry.avalanche], ["unknown", "no", "no"]);
  // CRAG MIXED facts (owner, 2026-12-09): turf from the route's own text, an ice part from a WI grade.
  eq("routeTerrain reads TURF from the route's text and an ICE part from a WI grade",
    [routeTerrain({ id: "x", discipline: "mixed", grade: "M5", description: "Frozen turf and moss up the corner." }).turf, routeTerrain({ id: "x", discipline: "mixed", grade: "M7", description: "Bolted limestone drytooling." }).turf, routeTerrain({ id: "x", discipline: "mixed", grade: "WI4 M5" }).iceGrade, routeTerrain({ id: "x", discipline: "mixed", grade: "M7" }).iceGrade],
    [true, false, true, false]);
  // REVIEW OF #4250: the WI part can sit in ice_grade, and a DENIAL of turf is not turf.
  eq("...a WI grade in the ICE grade column counts, and 'no turf' / 'turf-free' is not turf",
    [routeTerrain({ id: "x", discipline: "mixed", grade: "M5", ice_grade: "WI4" }).iceGrade, routeTerrain({ id: "x", discipline: "mixed", grade: "M5", iceGrade: "WI3" }).iceGrade,
      routeTerrain({ id: "x", discipline: "mixed", grade: "M6", description: "Bolted limestone, no turf." }).turf, routeTerrain({ id: "x", discipline: "mixed", grade: "M6", description: "A turf-free dry-tooling crag." }).turf],
    [true, true, false, false]);
  // SECOND REVIEW (#4259): more denials, and an AFFIRMATION that used to be stripped ("never free of frozen moss").
  const tf = (d) => routeTerrain({ id: "x", discipline: "mixed", grade: "M6", description: d }).turf;
  eq("...'little turf', 'not a turf route', 'turfless' are not turf; 'never free of frozen moss' IS",
    [tf("Bolted limestone; there is little turf."), tf("This is not a turf route."), tf("A turfless crag."), tf("The upper corner is never free of frozen moss.")],
    [false, false, false, true]);
  // THIRD REVIEW (#4266): a mention is read with the words just before it, not stripped by one regex.
  eq("...'free of turf', 'lacking turf', 'not much turf', 'hardly any turf' are not turf; 'a little frozen turf' and plain 'turf on the top pitch' ARE",
    [tf("Bolted limestone, completely free of turf."), tf("Bolted line lacking turf."), tf("There is not much turf."), tf("Hardly any turf left."), tf("Mostly rock with a little frozen turf in the top groove."), tf("Thin ice and turf on the top pitch.")],
    [false, false, false, false, true, true]);
  // REAL TEXT (2026-12-09 census of the 32 crag-mixed routes that mention it): a NAME is not evidence, "turfy" is turf.
  // REVIEW OF #4315: the name is removed WHEREVER the text repeats it; "turfed" and "turfs" are turf.
  // Second review (#4342): a ONE-word name is not stripped (it would take real words with it), and the strip keeps to whole words.
  eq("...a route NAMED 'Turf' whose text says 'steep frozen turf' IS turf; a route named 'A' keeps the denial in 'lacking turf'",
    [routeTerrain({ id: "x", discipline: "mixed", grade: "M6", name: "Turf", description: "Pitch 2 climbs steep frozen turf to the anchors." }).turf,
      routeTerrain({ id: "x", discipline: "mixed", grade: "M6", name: "A", description: "A bolted line lacking turf." }).turf],
    [true, false]);
  // Review of #4357: a HYPHENATED name and a name ENDING IN PUNCTUATION are stripped where the text repeats them.
  // Review of #4364: the name matches as the title writes it -- case-sensitive, ’ or ', its trailing "!" optional, a space or a
  // hyphen -- so "Frozen-Turf" does not strip "frozen-turf steps".
  eq("...'Turf’s Up is...' (curly, no '!') and 'Turf Builder is...' (space) are the names, not turf; a route named 'Frozen-Turf' that 'climbs frozen-turf steps' IS turf",
    [routeTerrain({ id: "x", discipline: "mixed", grade: "M6", name: "Turf's Up!", description: "Turf’s Up is a bolted dry-tooling line." }).turf,
      routeTerrain({ id: "x", discipline: "mixed", grade: "M7", name: "Turf-Builder", description: "Turf Builder is a bolted M7 on limestone." }).turf,
      routeTerrain({ id: "x", discipline: "mixed", grade: "M5", name: "Frozen-Turf", description: "Pitch 2 climbs frozen-turf steps to the anchor." }).turf],
    [false, false, true]);
  eq("...'Turf-Builder' and 'Turf's Up!', each repeated in its own text, are not turf",
    [routeTerrain({ id: "x", discipline: "mixed", grade: "M7", name: "Turf-Builder", description: "Turf-Builder is a bolted M7 on limestone." }).turf,
      routeTerrain({ id: "x", discipline: "mixed", grade: "M6", name: "Turf's Up!", description: "Turf's Up! is a bolted dry-tooling line." }).turf],
    [false, false]);
  eq("...'Turf Wars is a steep bolted line' (the name repeated in the text) is not turf; 'the turfed corner' and 'the turfs above' ARE",
    [routeTerrain({ id: "x", discipline: "mixed", grade: "M5+", name: "Turf Wars", description: "Turf Wars is a steep bolted dry-tooling line." }).turf, tf("Climb the turfed corner to the ledge."), tf("Swing into the turfs above.")],
    [false, true, true]);
  eq("...a route NAMED 'Turf Wars' with no turf in its text is not turf; 'rocky and turfy sections' IS",
    [routeTerrain({ id: "x", discipline: "mixed", grade: "M5+", name: "Turf Wars", description: "Steep dry-tooling on bolts." }).turf, tf("Take the ramp, passing a few rocky and turfy sections, to the snowfield.")],
    [false, true]);
  // FOURTH REVIEW (#4271): words that are not denials, denied denials, and "turf" followed by a separate word.
  eq("...'not only turf', 'not all turf', 'barely frozen turf', 'not without turf', 'no lack of frozen moss', 'turf less frozen', 'turf free of snow' all NAME turf",
    [tf("The crux is not only turf but thin ice."), tf("It is not all turf."), tf("Thin ice over barely frozen turf."), tf("Not without turf, either."), tf("There is no lack of frozen moss."), tf("Thin ice over turf less frozen than below."), tf("The turf free of snow by March.")],
    [true, true, true, true, true, true, true]);
}
/* SNOW-FREE FROM A DATE (owner, 2026-11-24): Forbidden West Ridge's couloir is a snow climb until it melts out,
   then parties take the Cat Scratch gullies. routes.snow_free_from (0532) makes the card read the route as dry from
   that date to 31 October, and as stored before it. */
{
  const { routeTerrain, snowFreeOn } = await import(pathToFileURL(path.join(ROOT, "lib", "terrain.js")).href);
  const fwr = { id: "x", discipline: "alpine", grade: "5.6", glacier_travel: "yes", snow_in_season: "yes", snow_free_from: "08-15" };
  const july = routeTerrain(fwr, { on: new Date(2026, 6, 10) }), sept = routeTerrain(fwr, { on: new Date(2026, 8, 5) }), nov = routeTerrain(fwr, { on: new Date(2026, 10, 3) });
  eq("FORBIDDEN WEST RIDGE in July (couloir in) is the glacier card", k(fwr, july, "alpine"), "glacier");
  eq("...in September (Cat Scratch gullies, snow-free from mid-August) it is alpine rock with no snow legs", [k(fwr, sept, "alpine"), A.hasSnowLegs(k(fwr, sept, "alpine"), sept), A.bridgeWord(k(fwr, sept, "alpine"), sept)], ["alpinerock", false, false]);
  eq("...from November the stored answers apply again", k(fwr, nov, "alpine"), "glacier");
  eq("...the date itself is the first dry day", [snowFreeOn(fwr, new Date(2026, 7, 14)).out, snowFreeOn(fwr, new Date(2026, 7, 15)).out, snowFreeOn(fwr, null).label], [false, true, "mid-August"]);
  eq("...without a date (gear, packing) routeTerrain reads the whole season, as before", routeTerrain(fwr).snowInSeason, "yes");
  eq("...a malformed or missing date is no date", [snowFreeOn({ snow_free_from: "Aug" }, new Date()), snowFreeOn({}, new Date())], [null, null]);
  const early = { id: "y", discipline: "mountaineering", glacier_travel: "no", snow_in_season: "yes", snow_free_from: "07-01" };
  eq("a walk-up holding snow THROUGH JUNE is a snow climb in June and a scramble in August", [k(early, routeTerrain(early, { on: new Date(2026, 5, 20) })), k(early, routeTerrain(early, { on: new Date(2026, 7, 1) }))], ["snow", "scramble"]);
  const card = fs.readFileSync(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"), "utf8");
  eq("the card reads the terrain AS OF TODAY", /routeTerrain\(route, \{ on: /.test(card), true);
}
eq("an alpine route reviewed NO glacier is alpine rock even when its text names one", k({ discipline: "alpine", grade: "5.7" }, { glacierTravel: "no", glacier: "no", snow: "yes" }, "alpine"), "alpinerock");
eq("the snow climb carries the snow legs and the snow timing; it is one of the snow kinds", [A.hasSnowLegs("snow", {}), A.isSnowKind("snow"), A.isSnowKind("glacier"), A.isSnowKind("alpineice"), A.isSnowKind("scramble")], [true, true, true, true, false]);
eq("a sport route gets no alpine kind", k({ discipline: "sport" }, {}, "sport"), null);
eq("the alpine set and the crag score's set are DISJOINT", A.ALPINE_COND_DISCIPLINES.filter((d) => A.CRAG_SCORE_DISCIPLINES.includes(d)), []);

console.log("\n2. GLACIER — refreeze, the softening hour, and a start that gets you DOWN in time");
// Night FL 5,000 ft (snow at 7,000 frozen); from sunrise it climbs 1,000 ft/hour: 8,000 at 09:00.
const thaw = (d, h) => ({ fl: h >= 6 ? 5000 + 1000 * (h - 6) : 5000 });
const gl = run(forecast(thaw), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS });
eq("a cold night is NOT flagged as a missing refreeze", has(gl, "no-refreeze"), false);
eq("the snow at 7,000 ft softens at the first daylight hour the freezing level passes it (09:00)", clock(gl.softAt), 9);
eq("start = softening - (6 h up + 4 h down) = 23:00 the night before", gl.start && [clock(gl.start.at), gl.start.why], [-1, "snow"]);
const camp = run(forecast(thaw), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: { up: 6, down: 4, fromCamp: true, floor: false } });
eq("from high camp: start = softening - 6 h x (1 + 0.69) (the way back to camp, not to the car)", camp.start && Math.round(clock(camp.start.at) * 100) / 100, Math.round((9 - 6 * (1 + A.LIMITS.descentShareOfPush)) * 100) / 100);
const floorR = run(forecast(thaw), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: { up: 6, down: 4, fromCamp: false, floor: true } });
eq("a Planner estimate that is only a FLOOR gives NO start (counting back from a minimum is too late)", floorR.start, null);
const warm = run(forecast(() => ({ fl: 9000 })), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS });
eq("a night with the freezing level above the snow is flagged: no refreeze (warn)", keys(warm).includes("no-refreeze:warn"), true);
eq("...and that day gets NO snow-anchored start: there is no frozen window to be back down in", [warm.start, warm.noFreeze], [null, true]);
const nfText = (kind, terrain) => { const r = run(forecast(() => ({ fl: 9000 })), { kind, terrain, highFt: 10000, snowFt: 7000, legs: LEGS }); const f = r.flags.find((x) => x.key === "no-refreeze"); return f ? A.flagText(f) : null; };
eq("'bridges are weak' only where there may be a glacier: yes on a glacier, no on a snow scramble with none", [/bridges/.test(nfText("glacier", { snow: "yes", glacier: "yes" }) || ""), /bridges/.test(nfText("scramble", { snow: "yes", glacier: "no" }) || "x bridges")], [true, false]);
/* Owner, 2026-11-23: "we don't want to be giving warnings about snow bridges etc when there's usually not those
   when people typically climb that route". Bridges are STATED only on reviewed glacier travel, said as "any snow
   bridges" where nothing is settled, and never mentioned on a route reviewed as having no glacier. */
{
  const GL = /bridge|crevasse|serac|ice fall/i;
  const yes = { glacierTravel: "yes", glacier: "yes", snow: "yes", snowInSeason: "yes" }, none = { glacierTravel: "no", glacier: "no", snow: "yes", snowInSeason: "yes" }, open = { glacierTravel: "unknown", glacier: "unknown", snow: "unknown", snowInSeason: "unknown" }, word = { glacierTravel: "likely", glacier: "yes", snow: "yes", snowInSeason: "yes" };
  eq("no-refreeze on reviewed glacier travel STATES the bridges", nfText("glacier", yes), "No overnight freeze at 7,000 ft — the snow starts soft and bridges are weak");
  eq("...on a glacier card with nothing settled it says 'any snow bridges'", [nfText("glacier", open), nfText("glacier", word)], Array(2).fill("No overnight freeze at 7,000 ft — the snow starts soft; any snow bridges are weak"));
  eq("...on a SNOW CLIMB it is worded for snow and never names a bridge", nfText("snow", none), "No overnight freeze at 7,000 ft — the snow starts soft: slow steps and wet slides on steep slopes");
  eq("...nor on any kind whose route was reviewed as having NO glacier, the old glacier card included", ["glacier", "snow", "alpineice", "scramble", "alpinerock"].filter((kd) => GL.test(nfText(kd, none) || "")), []);
  eq("...alpine ice, a scramble and alpine rock name bridges only on evidence: reviewed yes states it, a word in the text says 'any', nothing says nothing", ["alpineice", "scramble", "alpinerock"].map((kd) => [nfText(kd, yes), nfText(kd, word), nfText(kd, Object.assign({}, open, { snow: "yes", snowInSeason: "yes" }))].map((s) => /and bridges are weak/.test(s) ? "stated" : /any snow bridges/.test(s) ? "any" : "none").join("/")), Array(3).fill("stated/any/none"));
  const flText = (kind, terrain) => { const r = run(forecast((d, h) => ({ fl: h >= 6 ? 13000 : 5000 })), { kind, terrain, highFt: 10000, snowFt: 7000, legs: LEGS }); const f = r.flags.find((x) => x.key === "fl-above"); return f ? A.flagText(f) : null; };
  eq("a warm afternoon above the summit: 'rock and ice fall' where there is ice above (glacier, alpine ice), 'wet snow slides and rockfall' on a snow climb", [flText("glacier", yes), flText("alpineice", none), flText("snow", none)].map((s) => /rock and ice fall$/.test(s || "") ? "ice" : /wet snow slides and rockfall$/.test(s || "") ? "snow" : s), ["ice", "ice", "snow"]);
  const dryWalkUp = run(forecast(() => ({ fl: 12000 })), { kind: A.condKind({ discipline: "mountaineering" }, { glacierTravel: "no", glacier: "no", snow: "yes", snowInSeason: "no" }), terrain: { glacierTravel: "no", glacier: "no", snow: "yes", snowInSeason: "no" }, highFt: 10000, snowFt: 7000, legs: LEGS });
  eq("a MOUNTAINEERING walk-up reviewed dry in season gets NO freeze or freezing-level flags (it had all three)", ["fl-above-night", "fl-above", "no-refreeze"].filter((x) => has(dryWalkUp, x)), []);
  const snowNoon = run(forecast(() => ({ fl: 4000 })), { kind: "snow", terrain: none, highFt: 10000, snowFt: 7000, legs: LEGS });
  eq("a snow climb on a frozen night still starts early: back off the snow by noon, like a glacier", snowNoon.start && [clock(snowNoon.start.at), snowNoon.start.why], [2, "snow-noon"]);
  const { routeTerrain } = await import(pathToFileURL(path.join(ROOT, "lib", "terrain.js")).href);
  const named = { discipline: "mountaineering", grade: "Class 2", beta: "Fine views of the glacier across the valley; carry a picket for the steep snow." };
  eq("routeTerrain: the reviewed column wins over the text, both ways and in both spellings; unreviewed text with a glacier word is only 'likely'", [routeTerrain(Object.assign({ glacier_travel: "no" }, named)).glacierTravel, routeTerrain(Object.assign({ glacierTravel: "no" }, named)).glacier, routeTerrain(Object.assign({ glacier_travel: "yes" }, { discipline: "scrambling", grade: "Class 3" })).glacierTravel, routeTerrain(named).glacierTravel, routeTerrain(Object.assign({ glacier_travel: "maybe" }, named)).glacierTravel], ["no", "no", "yes", "likely", "likely"]);
  eq("routeTerrain: a reviewed snow_in_season is the answer; reviewed glacier travel is never dry", [routeTerrain(Object.assign({ snow_in_season: "no" }, named, { glacier_travel: "no" })).snowInSeason, routeTerrain({ discipline: "mountaineering", snow_in_season: "yes", glacier_travel: "no" }).snowInSeason, routeTerrain({ discipline: "mountaineering", snow_in_season: "no", glacier_travel: "yes" }).snowInSeason], ["no", "yes", "yes"]);
  const card = readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"));
  eq("the card has a title and a what-a-forecast-cannot-see line for the snow climb, with no bridge in it", [/snow: "Snow climb"/.test(readAppFile(path.join(ROOT, "lib", "alpineConditionsShared.js"))), /snow: "A forecast can’t see how firm the snow is[^"]*"/.test(card), GL.test((/snow: "(A forecast can’t see[^"]*)"/.exec(card) || [])[1] || "bridge")], [true, true, false]);
  eq("...and its midday sentence does not speak of bridges on a snow climb, states them only on reviewed glacier travel, and says 'any snow bridges' where nothing is settled", /kind === "snow" \? ": parties on snow climbs start early and plan to be off the snow by midday[^"]*softens it" : bridges === "yes" \? ": parties on glaciers[^"]*weakens the bridges" : ": parties on glacier and snow routes[^"]*weakens any snow bridges"/.test(card), true);
  /* Review, 2026-11-23: the no-refreeze FLAG was hedged on an unsettled route while three sentences beside it
     still stated bridges as fact (the what-a-forecast-cannot-see line, the midday reason, the serac caveat). */
  eq("...the glacier card on an unsettled route does not state bridges or seracs as fact anywhere: its cannot-see line says 'any snow bridges', and the serac caveat needs reviewed glacier travel", [/const bridges = bridgeWord\(kind, terrain\)/.test(card), /kind === "glacier" && bridges !== "yes" \? BLIND_GLACIER_OPEN : BLIND\[kind\]/.test(card), /BLIND_GLACIER_OPEN = "[^"]*whether any snow bridges are open[^"]*"/.test(card), /kind === "glacier" && bridges === "yes" \? " No timing reduces serac fall\." : ""/.test(card)], [true, true, true, true]);
  eq("...and the day's flags are rebuilt when the reviewed facts change (an approved edit can change the wording without changing the kind)", /faceSun, terrain && terrain\.glacierTravel, terrain && terrain\.snowInSeason\]/.test(card), true);
}
eq("...and the card says why, instead of a start beside a warning that the snow starts soft", /day\.noFreeze && floor\)[\s\S]{0,200}didn’t freeze overnight at[\s\S]{0,80}no frozen window to be back down in/.test(readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"))), true);
const hot = run(forecast(() => ({ fl: 12000 })), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS });
eq("the freezing level above the SUMMIT all night is its own warning", has(hot, "fl-above-night"), true);
/* Owner, 2026-11-12: the freezing-level and refreeze flags only matter where a normal summit day crosses snow or
   a glacier. A rock route whose text mentions only early-season snow (reviewed: snowInSeason "no") gets none. */
const dryRock = { snow: "yes", glacier: "no", snowInSeason: "no" };
const hotDry = run(forecast(() => ({ fl: 12000 })), { kind: "alpinerock", terrain: dryRock, highFt: 10000, snowFt: 7000, legs: LEGS });
eq("an alpine rock route dry in peak season gets NO freezing-level or refreeze flags", ["fl-above-night", "fl-above", "no-refreeze"].filter((x) => has(hotDry, x)), []);
const warmDayDry = run(forecast((d, h) => ({ fl: h >= 6 ? 13000 : 5000 })), { kind: "scramble", terrain: dryRock, highFt: 10000, snowFt: 7000, legs: LEGS });
eq("...nor a dry-in-season scramble on a warm afternoon", has(warmDayDry, "fl-above"), false);
const hotSnowRock = run(forecast(() => ({ fl: 12000 })), { kind: "alpinerock", terrain: { snow: "yes", glacier: "no", snowInSeason: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS });
eq("...while one that crosses snow in season keeps them", [has(hotSnowRock, "fl-above-night"), has(hotSnowRock, "no-refreeze")], [true, true]);
eq("'unsure' (no snowInSeason mark) keeps the snow legs; a dry mark never touches glacier or alpine ice", [A.hasSnowLegs("alpinerock", { snow: "yes" }), A.hasSnowLegs("alpinerock", dryRock), A.hasSnowLegs("glacier", dryRock), A.hasSnowLegs("alpineice", dryRock)], [true, false, true, true]);
{
  const { routeTerrain } = await import(pathToFileURL(path.join(ROOT, "lib", "terrain.js")).href);
  /* The dry review lives ON THE ROW now (routes.snow_in_season, 0490), which is the copy a climber can correct.
     The 2026-11-12 id list stays as a FROZEN FALLBACK for a row that carries no answer (an offline copy saved
     before 0490, a row a load has not reached): removing it brought the freeze flags back on exactly those rows. */
  const { SNOW_DRY_IN_SEASON } = await import(pathToFileURL(path.join(ROOT, "lib", "snowInSeasonDry.js")).href);
  const anyDry = [...SNOW_DRY_IN_SEASON][0];
  const lingering = { discipline: "alpine", grade: "5.9", beta: "The approach gully holds snow into July; carry an ice axe early season." };
  eq("routeTerrain: a reviewed-dry route reads snowInSeason 'no'; an unreviewed one follows snow", [routeTerrain(Object.assign({ snow_in_season: "no" }, lingering)).snowInSeason, routeTerrain(Object.assign({ id: "zz_not_reviewed" }, lingering)).snowInSeason], ["no", "yes"]);
  eq("...a row with NO answer of its own (saved before 0490) still reads the 2026-11-12 review; the row's own answer wins over the list", [routeTerrain(Object.assign({ id: anyDry }, lingering)).snowInSeason, routeTerrain(Object.assign({ id: anyDry, snow_in_season: "yes" }, lingering)).snowInSeason], ["no", "yes"]);
  const snowOf = (beta) => routeTerrain({ discipline: "alpine", grade: "5.9", beta }).snow;
  eq("'névé' is a word, not a substring: 'never', 'whenever', 'Nineveh' are not snow; 'névé' and 'neve' are", ["You never need a rack.", "Whenever it rains.", "Nineveh", "Firm névé to the col.", "Hard neve."].map((s) => snowOf(s) === "yes"), [false, false, false, true, true]);
  eq("...and a route whose own text shows a glacier, with the glacier question NOT settled, is never read dry", routeTerrain({ discipline: "alpine", snow_in_season: "no", beta: "Cross the glacier to the col." }).snowInSeason, "yes");
}
const frozen = run(forecast(() => ({ fl: 4000 })), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS });
eq("snow that never thaws has no softening hour, so the forecast sets no start...", [frozen.softAt, frozen.start && frozen.start.forecast], [null, null]);
/* PRACTICE (owner, 2026-10-16: Easton read "leave camp by 7:30 AM" on a cold Saturday, "no one leaves camp at
   7:30am"). Glacier and alpine-ice parties start in the dark to be off the snow by about midday (guided Easton
   summit days leave high camp 2-5 AM), so a frozen night gives a start that has the party back by noon. */
eq("...but a glacier on a frozen night still gets one: back off the snow by NOON, 12:00 - (6 h up + 4 h down) = 02:00", frozen.start && [clock(frozen.start.at), frozen.start.why, clock(frozen.start.backBy)], [2, "snow-noon", 12]);
const eastonCold = run(forecast(() => ({ fl: 4000 })), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10781, snowFt: 6000, legs: { up: 5, down: 3, fromCamp: true, floor: false } });
eq("Easton's shape, from high camp on a cold day: back to camp by noon after 5 h up x 1.69 -> leave camp 03:33, not mid-morning", eastonCold.start && [Math.round(clock(eastonCold.start.at) * 100) / 100, eastonCold.start.why], [Math.round((12 - 5 * (1 + A.LIMITS.descentShareOfPush)) * 100) / 100, "snow-noon"]);
eq("when the forecast's snow deadline is EARLIER than noon it still decides (23:00 the night before beats 02:00)", gl.start && gl.start.why, "snow");
// A LONG WINTER PUSH on a day the snow never softens (owner, 2026-12-09, round 6): Gerber-Sink, 10 h up from camp, read
// "leave camp 7:06 PM the evening before". On a day the freezing level stays below the snow the start is floored at
// LIMITS.preDawnFloor (2 AM) on the day itself, and says so; on a day it thaws the noon rule stands.
{
  const longLegs = { up: 10, down: 0, fromCamp: true, floor: false };
  const winter = run(forecast(() => ({ fl: 4000 })), { kind: "alpineice", terrain: {}, highFt: 8840, snowFt: 5570, legs: longLegs });
  const thawing = run(forecast((d, h) => ({ fl: h >= 11 && h < 17 ? 7000 : 4000 })), { kind: "alpineice", terrain: {}, highFt: 8840, snowFt: 5570, legs: longLegs });
  eq("a 10 h winter push on snow that never softens starts at the 2 AM floor ON THE DAY, marked frozenDay; a thawing day still counts back from noon (the evening before)",
    [winter.start && clock(winter.start.at), winter.start && winter.start.frozenDay, !!(thawing.start && thawing.start.frozenDay), thawing.start && thawing.start.at < winter.start.at],
    [A.LIMITS.preDawnFloor, true, false, true]);
  // REVIEW OF #4250: a push counted back TWO days stays as it is ("Too long for one push"), never a 2 AM start nobody can
  // finish; a day with no freezing-level read is not "stays frozen", so it is not floored either; a floored start says
  // when the party is back.
  const twoDay = run(forecast(() => ({ fl: 4000 })), { kind: "alpineice", terrain: {}, highFt: 8840, snowFt: 5570, legs: { up: 30, down: 0, fromCamp: true, floor: false } });
  const noFl = run(forecast((d, h) => ({ fl: h >= 6 && h < 20 ? null : 4000 })), { kind: "alpineice", terrain: {}, highFt: 8840, snowFt: 5570, legs: longLegs });
  eq("...but a push counted back 2+ days is NOT floored, and a day with no freezing-level read is not floored either; a floored start carries its return time",
    [!!(twoDay.start && twoDay.start.frozenDay), !!(noFl.start && noFl.start.frozenDay), winter.start && winter.start.returnAt === winter.start.at + 10 * (1 + A.LIMITS.descentShareOfPush) * 3600],
    [false, false, true]);
  // SECOND REVIEW (#4259): a 20 h push from camp (x1.69 = 34 h) counts back to the night before, but from 2 AM it would end
  // the NEXT morning -- not floored; a read missing only the warm midday hours is not "frozen all day" either.
  const twentyH = run(forecast(() => ({ fl: 4000 })), { kind: "alpineice", terrain: {}, highFt: 8840, snowFt: 5570, legs: { up: 20, down: 0, fromCamp: true, floor: false } });
  const midGap = run(forecast((d, h) => ({ fl: h >= 11 && h < 16 ? null : 4000 })), { kind: "alpineice", terrain: {}, highFt: 8840, snowFt: 5570, legs: longLegs });
  eq("...a push that would not end the same day from 2 AM is NOT floored, nor is a day whose midday freezing level is missing; the floored winter push is back the SAME evening, ~6:54 PM (2 AM + 10 h x 1.69)",
    [!!(twentyH.start && twentyH.start.frozenDay), !!(midGap.start && midGap.start.frozenDay), winter.start && Math.round(clock(winter.start.returnAt) * 10) / 10],
    [false, false, Math.round((A.LIMITS.preDawnFloor + 10 * (1 + A.LIMITS.descentShareOfPush)) * 10) / 10]);
  // ...and on a forecast's LAST day, cut off before midnight, the same push is still floored (third review): the day ends
  // at its start + 24 h, not at its last forecast hour.
  {
    const cut = forecast(() => ({ fl: 4000 })), days = A.localDays(cut), k = days.length - 1, last = days[k];
    const short = Object.assign({}, last, { hours: last.hours.filter((i) => ((cut.hourly.time[i] - DAY0) / 3600) % 24 < 17) });
    const r = A.dayFlags(cut, Object.assign([], days, { [k]: short }), k, { kind: "alpineice", terrain: {}, highFt: 8840, snowFt: 5570, legs: longLegs });
    eq("...a forecast's last day cut off at 5 PM still floors a push that fits the day", !!(r.start && r.start.frozenDay), true);
  }
}
const nfPractice = run(forecast(() => ({ fl: 9000 })), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS });
eq("no practice start after a night that never froze: no frozen window to be back in", nfPractice.start, null);
const scPractice = run(forecast(() => ({ fl: 4000 })), { kind: "scramble", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS });
eq("the noon rule is glacier and alpine ice only: a snowy scramble on a cold day gets none", scPractice.start, null);
const iceP = run(forecast(() => ({ fl: 4000 })), { kind: "alpineice", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS });
eq("...and alpine ice gets it too", iceP.start && iceP.start.why, "snow-noon");
const cardSrc = readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"));
eq("the card says WHY the noon start, and shows the later start the forecast alone allows", /why === "snow-noon"[\s\S]{0,700}plan to be off the snow by midday[\s\S]{0,900}The forecast alone would allow a start as late as/.test(cardSrc), true);
eq("the day strip says every section below is for that day", /every section below is for this day[\s\S]{0,200}role="group" aria-label="Day"/.test(cardSrc), true);
/* Not sticky: #appscroll is overflow:auto yet grows to its content, so a sticky strip binds to a box that never
   scrolls and rides away with the page (measured live 2026-10-21). Each day section steps the day instead. */
eq("...and is NOT sticky (it cannot stick inside #appscroll)", /aria-live="polite"[^\n]*every section below/.test(cardSrc) && !/position: "sticky"/.test(cardSrc), true);
eq("every day section's heading carries the ‹ › day step: alerts, hour by hour, snowfall, air", ["WEATHER ALERTS", "HOUR BY HOUR", "SNOWFALL & SNOW LEVEL", "AIR QUALITY"].every((t) => new RegExp('<DayHead title="' + t + '" dayLabel=\\{dayLabel\\} nav=\\{nav\\} />').test(cardSrc)), true);
eq("...each passed the one shared nav, so every section moves the SAME day", (cardSrc.match(/nav=\{nav\}/g) || []).length >= 8, true);
/* Owner, 2026-10-24: "we have hour by hour, but not day to day ... change the day above each section". The flags
   card and Sun and shade step the day from their own heading too, and DAY BY DAY lists all seven days. */
eq("the flags card and Sun and shade carry the ‹ › day step in their own heading", /<DayHead title=\{"CONDITIONS · "[^\n]*nav=\{nav\} \/>/.test(cardSrc) && /<DayHead title="SUN AND SHADE" dayLabel=\{dayLabel\} nav=\{nav\} \/>/.test(cardSrc) && /<SunShadeSection [^\n]*nav=\{nav\} \/>/.test(cardSrc), true);
eq("DAY BY DAY renders every forecast day, each a button that opens it in every section", /<DayByDay days=\{days\} di=\{di\} pick=\{setDayI\}/.test(cardSrc) && /function DayByDay(?:<[^>]*>)?\([\s\S]{0,1400}DAY BY DAY[\s\S]{0,300}days\.map\([\s\S]{0,2000}onClick=\{function \(\) \{ pick\(i\); \}\} aria-pressed=\{on\}/.test(cardSrc), true);
eq("...and its start is the start box's own: none on a minimum estimate or past a one-day push", /startOn && !legs\.floor && d\.start && d\.daysEarly < 2/.test(cardSrc), true);
eq("...and a missing neighbour day is a DISABLED button with a name, never a gap", /disabled=\{!n\} aria-label=\{n \? dir \+ " day: " \+ n\.name : "No "/.test(cardSrc), true);
/* WHERE THE SNOW IS ASSUMED TO START (2026-11-23). The stored gain is the whole outing's climbing, so half
   of it can reach below the trailhead on a long approach: Jack Mountain North Ridge read "No overnight
   freeze at 1,643 ft". With a trailhead pin the midpoint is taken between the pin and the high point. */
const JACK = { highPointFt: 9066, gainM: 14846 / 3.28084, waypoints: [{ type: "Trailhead", elev: 1900 }, { type: "Summit", elev: 9066 }] };
eq("the snow floor is halfway between the TRAILHEAD pin and the high point, not half the outing's gain", A.snowFloorFt(JACK, null), { ft: 5483, basis: "trailhead" });
eq("...a trailhead pin in metres is converted, and the source's 'trailhead/pass' spelling counts", A.snowFloorFt({ highPointFt: 9000, gainM: 3000, waypoints: [{ type: "trailhead/pass", elevM: 1000 }] }, null), { ft: 6140, basis: "trailhead" });
eq("...a high camp still wins over both", A.snowFloorFt(JACK, 6200), { ft: 6200, basis: "camp" });
eq("...no trailhead pin, or one with no height, falls back to half the gain and says so", [A.snowFloorFt({ highPointFt: 9000, gainM: 4000 / 3.28084 }, null), A.snowFloorFt({ highPointFt: 9000, gainM: 4000 / 3.28084, waypoints: [{ type: "Trailhead" }] }, null)], [{ ft: 7000, basis: "halfway" }, { ft: 7000, basis: "halfway" }]);
eq("...a 'trailhead' at or above the high point is not measured from", A.snowFloorFt({ highPointFt: 9000, gainM: 4000 / 3.28084, waypoints: [{ type: "Trailhead", elev: 9400 }] }, null).basis, "halfway");
eq("...and the card names which assumption it used", /floor\.basis === "trailhead" \? " Snow is assumed to reach down to " \+ uElev\(floor\.ft\) \+ ", halfway between the trailhead and the top\."/.test(cardSrc), true);

console.log("\n3. SCRAMBLE — thunder sets the deadline; cold and wet is verglas, not a refreeze");
const storm = run(forecast((d, h) => (d === T && h === 14 ? { code: 95 } : {})), { kind: "scramble", terrain: { snow: "no" }, highFt: 8000, snowFt: null, legs: { up: 4, down: 3, fromCamp: false, floor: false } });
eq("a thunderstorm code in the afternoon is a warning", keys(storm).includes("thunder:warn"), true);
eq("...and the start gets the party off the summit by NOON: 12:00 - 4 h up = 08:00", storm.start && [clock(storm.start.at), storm.start.why], [8, "storm-summit"]);
const early = run(forecast((d, h) => (d === T && h === 10 ? { code: 96 } : {})), { kind: "scramble", terrain: { snow: "no" }, highFt: 8000, snowFt: null, legs: { up: 4, down: 3, fromCamp: false, floor: false } });
eq("a storm forecast from 10:00 moves the deadline EARLIER than noon: start 06:00", early.start && clock(early.start.at), 6);
const cape = run(forecast((d, h) => (d === T && h === 13 ? { cape: 600, pp: 40 } : {})), { kind: "scramble", terrain: { snow: "no" }, highFt: 8000, legs: LEGS });
eq("CAPE over the cut WITH rain in the air reads 'possible' (caution), never 'forecast'", keys(cape).includes("thunder:caution"), true);
const dryCape = run(forecast((d, h) => (d === T && h === 13 ? { cape: 600 } : {})), { kind: "scramble", terrain: { snow: "no" }, highFt: 8000, legs: LEGS });
eq("...and CAPE alone, with nothing falling, is no thunder flag", has(dryCape, "thunder"), false);
const verg = run(forecast((d, h) => (d === T - 1 && h === 15 ? { p: 0.1, fl: 6000 } : { fl: 6000 })), { kind: "scramble", terrain: { snow: "no" }, highFt: 8000, legs: LEGS });
eq("wet yesterday and below freezing on the route overnight is VERGLAS (warn)", keys(verg).includes("verglas:warn"), true);
const noFl = forecast((d, h) => (d === T - 1 && h === 15 ? { p: 0.1 } : {}));
noFl.hourly.freezing_level_height = noFl.hourly.freezing_level_height.map(() => null);
eq("wet yesterday with NO freezing-level reading raises no verglas flag (null < 8000 is true in JS)", keys(run(noFl, { kind: "scramble", terrain: { snow: "no" }, highFt: 8000, legs: LEGS })).some((k) => k.startsWith("verglas")), false);
const warmScr = run(forecast(() => ({ fl: 12000 })), { kind: "scramble", terrain: { snow: "no" }, highFt: 8000, snowFt: 6000, legs: LEGS });
eq("a snow-free scramble gets NO refreeze or softening flag, however warm the night", [has(warmScr, "no-refreeze"), warmScr.softAt], [false, null]);
const wet = run(forecast((d, h) => (d === T - 1 && h === 12 ? { rain: 0.3, fl: 12000 } : { fl: 12000 })), { kind: "scramble", terrain: { snow: "no" }, highFt: 8000, legs: LEGS });
eq("rain in the last two days is a wet-rock caution", keys(wet).includes("wet-rock:caution"), true);
// Review of #4357: SHOWERS in the 48 h before are rain too.
const wetShowers = run(forecast((d, h) => (d === T - 1 && h === 12 ? { showers: 0.3, fl: 12000 } : { fl: 12000 })), { kind: "scramble", terrain: { snow: "no" }, highFt: 8000, legs: LEGS });
eq("...and so are SHOWERS in the last two days", keys(wetShowers).includes("wet-rock:caution"), true);
const snowed = run(forecast((d, h) => (d === T && h === 3 ? { snow: 2 } : {})), { kind: "scramble", terrain: { snow: "no" }, highFt: 8000, legs: LEGS });
eq("an inch or more of new snow on a scramble is flagged (it becomes a winter climb)", has(snowed, "new-snow"), true);

console.log("\n4. ALPINE ROCK — showers and storms anchor the start of the DESCENT");
const shw = run(forecast((d, h) => (d === T && h >= 12 && h < 16 ? { pp: 50, fl: 12000 } : { fl: 12000 })), { kind: "alpinerock", terrain: { snow: "no" }, highFt: 8000, legs: LEGS });
eq("a 50% afternoon chance of rain is a showers caution", keys(shw).includes("showers:caution"), true);
// A SCRAMBLE IN THE RAIN (audit 2026-11-26): scrambling leads with wet rock, but only the 48 h BEFORE the day was read.
{
  const scw = forecast((d, h) => (d === T && h >= 12 && h < 16 ? { pp: 60, rain: 0.1, fl: 12000 } : { fl: 12000 }));
  const sf = run(scw, { kind: "scramble", terrain: { snow: "no" }, highFt: 8000, legs: LEGS }).flags.find((f) => f.key === "showers");
  eq("a scramble on a day forecast to rain gets the showers caution too", !!sf && sf.level === "caution", true);
  eq("...worded for a scramble: downclimbing, not rappelling", sf ? /downclimbing wet rock/.test(A.flagText(sf, scw)) && !/rappelling/.test(A.flagText(sf, scw)) : false, true);
}
// THE AMOUNT, NOT ONLY THE CHANCE (owner's note, 2026-10-28: "it usually says a percentage, but not an expected amount of rain").
{
  const wetFc = forecast((d, h) => (d === T && h >= 13 && h < 16 ? { pp: 60, rain: 0.04, fl: 12000 } : { fl: 12000 }));
  const fs1 = run(wetFc, { kind: "alpinerock", terrain: { snow: "no" }, highFt: 8000, legs: LEGS }).flags.find((f) => f.key === "showers");
  eq("the showers flag carries the day's AMOUNT, its wet hours and their window", fs1 && [Math.round(fs1.v.inch * 100) / 100, fs1.v.hrs, fs1.v.to - fs1.v.from], [0.12, 3, 3 * 3600]);
  const txt = fs1 ? A.flagText(fs1, wetFc) : "";
  eq("...and says it in words: chance, amount, hours and window", /^60% chance of rain, about 0\.12" over 3 h \(\d+ (AM|PM)–\d+ (AM|PM)\)/.test(txt), true);
  const dry = run(forecast((d, h) => (d === T && h >= 12 && h < 16 ? { pp: 50, fl: 12000 } : { fl: 12000 })), { kind: "alpinerock", terrain: { snow: "no" }, highFt: 8000, legs: LEGS }).flags.find((f) => f.key === "showers");
  eq("...a chance with no measurable rain says so instead of an amount", dry ? /no measurable rain/.test(A.flagText(dry, wetFc)) : false, true);
  // ROUND 6: a day whose precipitation is ALL snow is not "a chance of rain" on wet rock; new snow speaks for it.
  const allSnow = run(forecast((d, h) => (d === T && h >= 10 && h < 16 ? { pp: 80, snow: 2, fl: 3000 } : { fl: 3000 })), { kind: "alpinerock", terrain: { snow: "no" }, highFt: 8000, legs: LEGS });
  eq("a day of snow with no rain has NO showers ('chance of rain') flag, and does have new snow", [has(allSnow, "showers"), has(allSnow, "new-snow")], [false, true]);
  const days = A.localDays(wetFc), sm = A.daySummary(wetFc, days[T]);
  eq("the day summary carries the total, wet hours, window and peak chance DAY BY DAY prints", [Math.round(sm.precip * 100) / 100, sm.precipHrs, sm.precipTo - sm.precipFrom, sm.popMax], [0.12, 3, 3 * 3600, 60]);
  const card = readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"));
  eq("DAY BY DAY prints the rain amount with its hours, window and chance beneath", /<span style=\{lbl\}>\{s\.snow \? "Precipitation" : "Rain"\}<\/span>/.test(card) && /s\.popMax \? "hourly chance up to " \+ Math\.round\(s\.popMax\) \+ "%"/.test(card), true);
}
const rstorm = run(forecast((d, h) => (d === T && h === 15 ? { code: 95, fl: 12000 } : { fl: 12000 })), { kind: "alpinerock", terrain: { snow: "no" }, highFt: 8000, legs: LEGS });
eq("a storm day's start is anchored to starting DOWN, not to the summit", rstorm.start && rstorm.start.why, "storm-descent");

console.log("\n5. ICE and MIXED — the temperature HISTORY, and no start time");
const warmNights = run(forecast((d, h) => ({ t: h < 6 || h >= 18 ? 36 : 40 })), { kind: "waterfall", terrain: {}, highFt: 6000, legs: LEGS });
eq("waterfall ice: a night above freezing is a warning", keys(warmNights).includes("ice-warm-night:warn"), true);
eq("...a run of 3+ days above freezing is a warning (undercut pillars)", keys(warmNights).includes("ice-warm-run:warn"), true);
eq("...waterfall ice gets NO start time and NO snow-softening flag, ever", [warmNights.start, has(warmNights, "no-refreeze"), warmNights.softAt], [null, false, null]);
const notIn = run(forecast((d, h) => ({ t: d >= T - 7 ? 38 : 20 })), { kind: "waterfall", terrain: {}, highFt: 6000, legs: LEGS });
eq("...a week without freezing days says the ice may not be in", has(notIn, "ice-not-in"), true);
const iceRain = run(forecast((d, h) => (d === T - 1 && h === 12 ? { rain: 0.2, t: 34 } : {})), { kind: "waterfall", terrain: {}, highFt: 6000, legs: LEGS });
eq("...rain on the ice is a warning", keys(iceRain).includes("ice-rain:warn"), true);
const steady = run(forecast(() => ({ t: 20 })), { kind: "waterfall", terrain: {}, highFt: 6000, legs: LEGS });
eq("...a steady cold spell raises no ice flag at all", steady.flags.length, 0);
// Review of #4357: the waterfall's warm run must END THIS DAY (a spell that froze hard since does not warn), and the count
// stops at a week (14 warm past days read "7 days", not "15").
{
  const oldSpell = run(forecast((d, h) => (d >= T - 6 && d <= T - 4 ? { t: 40 } : { t: 15 })), { kind: "waterfall", terrain: {}, highFt: 6000, legs: LEGS });
  const allWarm = run(forecast(() => ({ t: 40 })), { kind: "waterfall", terrain: {}, highFt: 6000, legs: LEGS });
  const wr = allWarm.flags.find((f) => f.key === "ice-warm-run");
  eq("...a warm spell that froze hard since raises no ice-warm-run; a fortnight of warm days reads 7 in a row, not 15",
    [has(oldSpell, "ice-warm-run"), wr && wr.v.days], [false, 7]);
  // Review of #4364: only a HARD freeze (a high below 32 F) ends the count; a 33-34 F day between warm ones does not.
  const notHard = run(forecast((d, h) => (d === T ? { t: 34 } : d >= T - 4 ? { t: 40 } : { t: 25 })), { kind: "waterfall", terrain: {}, highFt: 6000, legs: LEGS });
  const notHardM = run(forecast((d, h) => (d === T ? { t: 33 } : d >= T - 4 ? { t: 45 } : { t: 25 })), { kind: "cragmixed", terrain: {}, highFt: 6000, legs: LEGS });
  const nw = notHard.flags.find((f) => f.key === "ice-warm-run");
  eq("...a 34 F day after four warm ones still warns (4 warm days since the last hard freeze), on the waterfall and the crag mixed line alike",
    [nw && nw.v.days, has(notHardM, "mixed-thaw"), !!nw && /in the past week, with no hard freeze since/.test(A.flagText(nw))], [4, true, true]);
}
const thawMixed = run(forecast((d, h) => ({ t: d % 3 === 0 ? 38 : 25 })), { kind: "cragmixed", terrain: { turf: true }, highFt: 6000, legs: LEGS });
eq("crag mixed ON TURF: too few frozen days in the last two weeks is a caution", has(thawMixed, "mixed-not-frozen"), true);
// ROUND 6 RULES (owner, 2026-12-09): the turf line only where the route names turf; a WI part brings the waterfall's flags.
{
  const thawNoTurf = run(forecast((d, h) => ({ t: d % 3 === 0 ? 38 : 25 })), { kind: "cragmixed", terrain: {}, highFt: 6000, legs: LEGS });
  eq("...but bolted dry-tooling with NO turf named gets no turf line", has(thawNoTurf, "mixed-not-frozen"), false);
  const warmMixedWI = run(forecast((d, h) => (d >= T - 3 ? { t: 40 } : { t: 20 })), { kind: "cragmixed", terrain: { iceGrade: true }, highFt: 6000, legs: LEGS });
  const warmMixedM = run(forecast((d, h) => (d >= T - 3 ? { t: 40 } : { t: 20 })), { kind: "cragmixed", terrain: {}, highFt: 6000, legs: LEGS });
  // EVERY CRAG MIXED LINE (owner, 2026-12-09): an M-only line, no turf, gets RAIN and a RUN OF WARM DAYS, worded for rock
  // and ice; a WI line gets the waterfall's own flags instead (no doubling); a cold, dry week says nothing.
  {
    const rainyM = run(forecast((d, h) => (d === T && h >= 10 && h < 13 ? { rain: 0.1, t: 36 } : { t: 25 })), { kind: "cragmixed", terrain: {}, highFt: 6000, legs: LEGS });
    const coldDry = run(forecast(() => ({ t: 20 })), { kind: "cragmixed", terrain: {}, highFt: 6000, legs: LEGS });
    const fl = (r, key) => r.flags.find((f) => f.key === key);
    eq("an M-only crag mixed line with no turf gets 'mixed-thaw' after 3 warm days and 'mixed-rain' on rain; a WI line gets the waterfall's instead; a cold dry week gets neither",
      [has(warmMixedM, "mixed-thaw"), has(warmMixedWI, "mixed-thaw"), has(rainyM, "mixed-rain"), has(coldDry, "mixed-rain") || has(coldDry, "mixed-thaw")], [true, false, true, false]);
    eq("...worded for rock and ice, never turf", [/frozen in place/.test(A.flagText(fl(warmMixedM, "mixed-thaw") || { key: "x" })), /turf/i.test(A.flagText(fl(rainyM, "mixed-rain") || { key: "x" }))], [true, false]);
    // REVIEW OF #4305: SHOWERS are rain; the warm run must reach TODAY; a turf route keeps only its turf line.
    const showery = run(forecast((d, h) => (d === T && h >= 10 && h < 13 ? { showers: 0.1, t: 36 } : { t: 25 })), { kind: "cragmixed", terrain: {}, highFt: 6000, legs: LEGS });
    const warmThenFrozen = run(forecast((d, h) => (d >= T - 6 && d <= T - 4 ? { t: 40 } : { t: 15 })), { kind: "cragmixed", terrain: {}, highFt: 6000, legs: LEGS });
    // Second review (#4342): a turf route loses the thaw line only when its OWN turf line showed. A fortnight mostly frozen
    // keeps the turf line quiet, so 4 warm days must still raise mixed-thaw; 7 warm days out of 14 raise the turf line,
    // and then the thaw line stays away.
    const warmTurf = run(forecast((d, h) => (d >= T - 3 ? { t: 40 } : { t: 20 })), { kind: "cragmixed", terrain: { turf: true }, highFt: 6000, legs: LEGS });
    const longWarmTurf = run(forecast((d, h) => (d >= T - 6 ? { t: 40 } : { t: 20 })), { kind: "cragmixed", terrain: { turf: true }, highFt: 6000, legs: LEGS });
    eq("...SHOWERS raise mixed-rain; a warm spell that froze hard since does NOT raise mixed-thaw; a turf route whose turf line is quiet still gets the thaw line, one whose turf line shows does not",
      [has(showery, "mixed-rain"), has(warmThenFrozen, "mixed-thaw"), has(warmTurf, "mixed-thaw"), has(longWarmTurf, "mixed-not-frozen"), has(longWarmTurf, "mixed-thaw")], [true, false, true, true, false]);
    // Second review (#4346) + live audit: the FROZEN wording needs this day below 32 F (32 itself is not), and says
    // "anything still wet has frozen" -- true after a drying day too, so the drying day is frozen wording, never "wet rock"
    // on a 17-25 F day (Canmore read "wet rock and dripping ice" at a 17 F high). Freezing rain on the day is frozen too.
    const glazeOf = (fn) => { const r = run(forecast(fn), { kind: "cragmixed", terrain: {}, highFt: 6000, legs: LEGS }); const f = fl(r, "mixed-rain"); return f ? !!f.v.frozen : null; };
    eq("...frozen wording: rain then a frozen day yes; a 32 F day no; rain, a warm drying day, then frozen yes ('anything still wet'); freezing rain on the frozen day yes",
      [glazeOf((d, h) => (d === T - 1 && h >= 10 && h < 13 ? { rain: 0.1, t: 36 } : d === T ? { t: 17 } : { t: 25 })),
        glazeOf((d, h) => (d === T - 1 && h >= 10 && h < 13 ? { rain: 0.1, t: 36 } : d === T ? { t: 32 } : { t: 25 })),
        glazeOf((d, h) => (d === T - 2 && h >= 10 && h < 13 ? { rain: 0.1, t: 36 } : d === T - 1 ? { t: 48 } : d === T ? { t: 25 } : { t: 25 })),
        glazeOf((d, h) => (d === T && h >= 10 && h < 13 ? { rain: 0.05, t: 30 } : d === T ? { t: 28 } : { t: 25 }))],
      [true, false, true, true]);
    // Review of #4364: "rain on the day freezes where it lands" only when rain falls ON this day.
    const textOf = (fn) => { const r = run(forecast(fn), { kind: "cragmixed", terrain: {}, highFt: 6000, legs: LEGS }); const f = fl(r, "mixed-rain"); return f ? A.flagText(f) : ""; };
    eq("...the freezing-rain clause shows only when rain falls on this frozen day, not after a dry one",
      [/freezes where it lands/.test(textOf((d, h) => (d === T - 2 && h >= 10 && h < 13 ? { rain: 0.1, t: 36 } : d === T ? { t: 17 } : { t: 25 }))),
        /freezes where it lands/.test(textOf((d, h) => (d === T && h >= 10 && h < 13 ? { rain: 0.05, t: 30 } : d === T ? { t: 28 } : { t: 25 })))],
      [false, true]);
    // LIVE AUDIT (2026-12-09): rain the day before, then a day frozen solid (Canmore, 17 F) is a GLAZE, not wet rock.
    const rainThenFreeze = run(forecast((d, h) => (d === T - 1 && h >= 10 && h < 13 ? { rain: 0.1, t: 36 } : d === T ? { t: 17 } : { t: 25 })), { kind: "cragmixed", terrain: {}, highFt: 6000, legs: LEGS });
    const rf = fl(rainThenFreeze, "mixed-rain");
    eq("...rain before a day that stays frozen says a GLAZE of ice, not wet rock; a thawed rain day still says wet rock",
      [!!rf && /glaze of ice/.test(A.flagText(rf)) && !/wet rock/.test(A.flagText(rf)), /wet rock/.test(A.flagText(fl(rainyM, "mixed-rain") || { key: "x" }))], [true, true]);
  }
  eq("crag mixed with a WI part gets the waterfall's thaw flags; an M-only line does not",
    [warmMixedWI.flags.some((f) => /^ice-/.test(f.key)), warmMixedM.flags.some((f) => /^ice-/.test(f.key))], [true, false]);
  const rainy = (kind, terrain) => run(forecast((d, h) => (d === T && h >= 10 && h < 14 ? { rain: 0.05, fl: 9000 } : { fl: 9000 })), { kind, terrain, highFt: 8000, snowFt: 6000, legs: LEGS });
  const rAI = rainy("alpineice", {}), rSnow = rainy("snow", { glacierTravel: "no", glacier: "no" }), rGl = rainy("glacier", { glacierTravel: "yes" }), rRock = rainy("alpinerock", { snow: "no" });
  eq("rain on alpine ice, a snow climb and a glacier is a RAIN-ON-SNOW caution; alpine rock keeps its own showers flag instead",
    [has(rAI, "rain-on-snow"), has(rSnow, "rain-on-snow"), has(rGl, "rain-on-snow"), has(rRock, "rain-on-snow")], [true, true, true, false]);
  const ft = (r) => { const f = r.flags.find((x) => x.key === "rain-on-snow"); return f ? A.flagText(f) : ""; };
  eq("...worded for the ice on ice, and naming bridges only on reviewed glacier travel",
    [/rots the ice/.test(ft(rAI)), /bridge/.test(ft(rSnow)), /bridges weaken/.test(ft(rGl))], [true, false, true]);
}
eq("...and a thaw is NEVER a warm-spell warning on mixed (thaw-freeze builds snow-ice)", thawMixed.flags.filter((f) => /^ice-/.test(f.key)).length, 0);
eq("...and crag mixed gets no start time", thawMixed.start, null);

console.log("\n6. WORDS — wind, wind chill, and every flag in the climber's units");
const gusty = run(forecast((d, h) => (d === T && h === 12 ? { gust: 55 } : {})), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS });
eq("gusts of 55 mph at the summit are a warning", keys(gusty).includes("wind:warn"), true);
const breezy = run(forecast((d, h) => (d === T && h === 12 ? { gust: 35 } : {})), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS });
eq("...35 mph is a caution", keys(breezy).includes("wind:caution"), true);
{
  // WIND AT THE SUMMIT'S HEIGHT (back-test 2026-12-02): a calm 10 m gust under 39 mph of free air at the summit is a caution, said as such.
  const withFree = (fc, mph) => { fc.hourly.wind_free_air = fc.hourly.time.map(() => mph); return fc; };
  const aloft = run(withFree(forecast(() => ({ gust: 12 })), 39), { kind: "glacier", terrain: { snow: "yes" }, highFt: 14410, snowFt: 9000, legs: LEGS });
  const wf = aloft.flags.find((f) => f.key === "wind");
  eq("free-air wind of 39 mph at the summit over a 12 mph 10 m gust flags a caution, worded as the wind at the summit's height", [wf && wf.level, wf && wf.v.aloft, wf && /Wind at the summit's height to 39 mph/.test(A.flagText(wf))], ["caution", true, true]);
  const icy = run(withFree(forecast(() => ({ gust: 12 })), 39), { kind: "waterfall", terrain: {}, highFt: 5000, snowFt: null, legs: LEGS });
  eq("...but waterfall ice, low in its valley, keeps the 10 m gust", has(icy, "wind"), false);
  const gustier = run(withFree(forecast((d, h) => (d === T && h === 12 ? { gust: 55 } : {})), 20), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS });
  const wg = gustier.flags.find((f) => f.key === "wind");
  eq("...and a 10 m gust stronger than the free air still leads, worded as a gust", [wg && wg.level, wg && wg.v.aloft], ["warn", false]);
}
eq("NWS wind chill: 0 F in a 30 mph wind is -26 F", Math.round(A.windChillF(0, 30)), -26);
const chill = run(forecast((d, h) => (d === T && h === 7 ? { t: 0, wind: 30 } : {})), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS });
eq("...and that wind chill is a frostbite warning", keys(chill).includes("wind-chill:warn"), true);
{
  // WIND CHILL IN THE SUMMIT-HEIGHT WIND (2026-12-02): 5 F in a 5 mph 10 m wind is -5 F (no flag); in 40 mph of free air it is -22 F.
  const cold = () => forecast(() => ({ t: 5, wind: 5 }));
  const withFree = (fc, mph) => { fc.hourly.wind_free_air = fc.hourly.time.map(() => mph); return fc; };
  const ctx = { kind: "glacier", terrain: { snow: "yes" }, highFt: 14410, snowFt: 9000, legs: LEGS };
  const calm = run(cold(), ctx), aloftChill = run(withFree(cold(), 40), ctx), wc = aloftChill.flags.find((f) => f.key === "wind-chill");
  eq("a peak's wind chill reads the stronger summit-height wind: no flag in the 10 m wind alone, a frostbite warning in 40 mph of free air, worded so",
    [has(calm, "wind-chill"), wc && wc.level, wc && wc.v.aloft, wc && Math.round(wc.v.chill), wc && /in the wind at the summit's height/.test(A.flagText(wc))], [false, "warn", true, -22, true]);
  eq("...but waterfall ice, low in its valley, keeps the 10 m wind", has(run(withFree(cold(), 40), { kind: "waterfall", terrain: {}, highFt: 5000, snowFt: null, legs: LEGS }), "wind-chill"), false);
  const hbh = readAppFile(path.join(ROOT, "src", "components", "HourByHour.tsx"));
  eq("...and the hour boxes chill in the same wind, gated the same way (aloft off on waterfall ice and crag mixed)",
    [/fa = aloft \? v\("wind_free_air", i\) : null, cw = fa != null && \(w == null \|\| fa > w\) \? fa : w, tf = cw === fa && fa != null \? v\("temp_free_air", i\) : null, wc = t != null && cw != null \? windChillF\(tf != null \? tf : t, cw\) : null/.test(hbh),
      /aloft=\{kind !== "waterfall" && kind !== "cragmixed"\}/.test(readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx")))], [true, true]);
  // REVIEW ROUND 2 (2026-12-02): the free air's own TEMPERATURE goes with its wind -- 20 F in 40 mph is about -1 F, no flag.
  const warmAloft = withFree(cold(), 40); warmAloft.hourly.temp_free_air = warmAloft.hourly.time.map(() => 20);
  eq("...and where the free-air wind is taken, so is the free air's temperature (20 F in 40 mph: no frostbite flag; the 2 m 5 F gave -22 F)",
    [has(run(warmAloft, ctx), "wind-chill"), Math.round(A.windChillF(20, 40))], [false, -1]);
  eq("...and the hour boxes pair them the same way, and colour an hour by the summit-height wind too",
    [/tf = cw === fa && fa != null \? v\("temp_free_air", i\) : null/.test(hbh), /g = fa != null && \(g0 == null \|\| fa > g0\) \? fa : g0/.test(hbh)], [true, true]);
}
{
  // WHICH HOURS (accuracy audit 2026-12-02): a peak day starts in the dark. 60 mph of free air at 2 AM flags a peak, said
  // as "between midnight and sunset"; the same at 8 PM (after sunset) does not; a valley kind keeps daylight.
  const atHour = (hr, mph) => { const fc = forecast(() => ({ gust: 10 })); fc.hourly.wind_free_air = fc.hourly.time.map((_, i) => (i === T * 24 + hr ? mph : 5)); return fc; };
  const glc = { kind: "glacier", terrain: { snow: "yes" }, highFt: 14410, snowFt: 9000, legs: LEGS };
  const night = run(atHour(2, 60), glc), nf = night.flags.find((f) => f.key === "wind");
  eq("a 60 mph summit-height wind at 2 AM is a peak's wind WARNING, worded as midnight to sunset",
    [nf && nf.level, nf && nf.v.dark, nf && /between midnight and sunset/.test(A.flagText(nf))], ["warn", true, true]);
  eq("...but at 8 PM, after sunset, it flags nothing", has(run(atHour(20, 60), glc), "wind"), false);
  const wfNight = run(forecast((d, h) => (d === T && h === 2 ? { gust: 55 } : {})), { kind: "waterfall", terrain: {}, highFt: 5000, snowFt: null, legs: LEGS });
  eq("...and waterfall ice, low in a valley, still judges its gusts in daylight only", has(wfNight, "wind"), false);
  // TODAY, NOT THE HOURS ALREADY GONE (review 2026-12-02: Whitney warned at 3:45 PM over a 2 AM gust).
  const fc2 = atHour(2, 60), at = (hr) => fc2.hourly.time[T * 24 + hr], d2 = A.localDays(fc2);
  eq("...and on TODAY an hour already past does not raise it: the 2 AM wind flags at 1 AM, not at 3 PM",
    [!!A.dayFlags(fc2, d2, T, { ...glc, nowSec: at(1) }).flags.find((f) => f.key === "wind"), !!A.dayFlags(fc2, d2, T, { ...glc, nowSec: at(15) }).flags.find((f) => f.key === "wind")], [true, false]);
  const late = A.dayFlags(atHour(2, 60), d2, T, { ...glc, nowSec: at(1) - 3600 * 0 });
  const fcG = forecast(() => ({ gust: 10 })); fcG.hourly.wind_free_air = fcG.hourly.time.map((_, i) => (i === T * 24 + 10 ? 45 : 5));
  const wNow = A.dayFlags(fcG, A.localDays(fcG), T, { ...glc, nowSec: fcG.hourly.time[T * 24 + 4] }).flags.find((f) => f.key === "wind");
  const wPt = A.dayFlags(fcG, A.localDays(fcG), T, { ...glc, noHeight: true }).flags.find((f) => f.key === "wind");
  eq("...once today's first hours are gone the flag says FROM NOW to sunset; with no height it is the MAP POINT's height, not the summit's",
    [!!late, wNow && /from now to sunset/.test(A.flagText(wNow)), wNow && /midnight/.test(A.flagText(wNow)), wPt && /^Wind at the map point's height/.test(A.flagText(wPt))], [true, true, false, true]);
  eq("...and Hour by hour starts at midnight on a peak, where that wind is judged, and at 3 AM in a valley", /localHour\(fc, i\) >= \(aloft \? 0 : 3\)/.test(readAppFile(path.join(ROOT, "src", "components", "HourByHour.tsx"))), true);
}
const all = [gl, camp, warm, hot, storm, cape, verg, wet, snowed, shw, warmNights, notIn, iceRain, thawMixed, gusty, chill].flatMap((r) => r.flags);
eq("no flag carries display text of its own (values only)", all.filter((f) => f.text != null || typeof f.v !== "object").length, 0);
const KEYS = [...new Set(all.map((f) => f.key))];
eq("ANCHOR: the fixtures reach at least 14 different flags", KEYS.length >= 14, true);
for (const units of ["imperial", "metric"]) {
  A.__set_UNITS(units);
  const bad = all.filter((f) => { const t = A.flagText(f); return !t || /undefined|NaN|null/.test(t) || t === f.key; });
  eq(`every flag words itself (${units}): no undefined, NaN or raw key`, bad.map((f) => f.key), []);
  const unitsWrong = all.filter((f) => { const t = A.flagText(f); return units === "metric" ? /\bft\b|mph|"|°F/.test(t) : /\bkm\/h\b| cm\b| mm\b/.test(t); });
  eq(`...and in ${units} units only`, unitsWrong.map((f) => f.key + ": " + A.flagText(f)), []);
}
A.__set_UNITS("imperial");

console.log("\n7. REACH — the tab, the stars, the weather panel, and a failed read");
const BASE = { id: "probe_alp", name: "Probe", grade: "Class 3", gradeSystem: "yds", distKm: 8, gainM: 1200, lossM: 1200, highPointFt: 9000, mountainId: "probe_area",
  _dbArea: { id: "probe_area", name: "Probe Peak", areaType: "peak", region: "Washington", lat: 47.5, lng: -121.5, elevation: 9000 } };
const tabBar = (html) => (html.match(/>(Overview|Plan|Conditions|Reports|Send Reports|Safety|Partners|Photos)</g) || []).map((x) => x.slice(1, -1));
for (const disc of ["mountaineering", "scrambling", "alpine", "ice", "mixed"]) {
  const html = A.render(Object.assign({}, BASE, { discipline: disc, grade: disc === "ice" ? "WI4" : disc === "mixed" ? "M5" : BASE.grade }), "forecast");
  eq(`${disc}: the Conditions tab is offered and its card mounts (no stars)`, [tabBar(html).includes("Conditions"), /CONDITIONS · /.test(html), /CONDITIONS SCORE/.test(html)], [true, true, false]);
}
const sportHtml = A.render(Object.assign({}, BASE, { discipline: "sport", grade: "5.10a" }), "forecast");
eq("a sport route keeps the STAR score, not the alpine flags", [/CONDITIONS SCORE/.test(sportHtml), /CONDITIONS · /.test(sportHtml)], [true, false]);
// AID (owner, 2026-12-02 round 6, wired 2026-12-09): a big wall mounts the alpine-rock FLAGS card, crag aid the STAR score.
const aidBigHtml = A.render(Object.assign({}, BASE, { discipline: "aid", grade: "A2", pitches: 12, _dbArea: Object.assign({}, BASE._dbArea, { areaType: "crag" }) }), "forecast"); // crag-typed, so only pitches can make it a big wall (review of #4379)
const aidCragHtml = A.render(Object.assign({}, BASE, { discipline: "aid", grade: "C1", pitches: 1, _dbArea: Object.assign({}, BASE._dbArea, { areaType: "crag" }) }), "forecast");
// Review of #4379: a legacy {discipline:"rock", style:"Aid"} row is aid by catOf, and aidCard reads that category.
eq("...aidCard takes the CATEGORY: a rock route catOf calls aid gets a card, and a non-aid category none",
  [A.aidCard({ discipline: "rock", style: "Aid", pitches: 1 }, "aid"), A.aidCard({ discipline: "rock", style: "Aid", pitches: 12 }, "aid"), A.aidCard({ discipline: "aid", pitches: 1 }, "trad")],
  ["crag", "alpine", null]);
eq("aid: a big wall (12 pitches) mounts the alpine FLAGS card, a one-pitch aid route at a crag the STAR score",
  [/CONDITIONS · /.test(aidBigHtml), /CONDITIONS SCORE/.test(aidBigHtml), /CONDITIONS · /.test(aidCragHtml), /CONDITIONS SCORE/.test(aidCragHtml)], [true, false, false, true]);
// A crag route has no trailhead-to-summit line, so its forecast is ONE point at the crag (owner, 2026-10-14),
// even when it carries pins -- a parking pin is not where you climb.
// The area is typed a CRAG: trad filed on a PEAK is alpine by catOf's rule, and would rightly keep its key points.
const cragPinned = A.render(Object.assign({}, BASE, { discipline: "trad", grade: "5.9", _dbArea: Object.assign({}, BASE._dbArea, { name: "Probe Crag", areaType: "crag" }), waypoints: [{ type: "Trailhead", name: "Lot", lat: 47.4, lng: -121.4, elev: 2000 }, { type: "Summit", name: "Top", lat: 47.5, lng: -121.5, elev: 9000 }] }), "forecast");
eq("a crag route's forecast is headed 'at the crag', not 'at key points', and forecasts none of its pins", [/Forecast at the crag/.test(cragPinned), /Forecast at key points/.test(cragPinned), />Lot · /.test(cragPinned), />Top · /.test(cragPinned)], [true, false, false, false]);
const alpPinned = A.render(Object.assign({}, BASE, { discipline: "alpine", grade: "5.6" }), "forecast");
eq("...while an alpine route keeps 'Forecast at key points'", /Forecast at key points/.test(alpPinned), true);
const safetyAlp = A.render(Object.assign({}, BASE, { discipline: "mountaineering" }), "safety");
const safetyHike = A.render(Object.assign({}, BASE, { discipline: "hiking" }), "safety");
/* 2026-11-11 the owner took the forecast back OFF Safety where the Conditions tab already carries it
   ("Forecast at key points should be removed from safety tab since it's already on the conditions tab.
   Same with WEATHER & MOUNTAIN FORECASTS"), superseding 2026-10-24's "at the top of safety tab". A route
   with no Conditions tab kept it on Safety until 2026-12-02, when EVERY route
   got the tab (owner): weather now lives once, on Conditions, for a hike or an aid line as well. */
eq("the weather panel stays off Safety on an alpine route (its Conditions tab carries it)", [/Weather &amp; mountain forecasts/.test(safetyAlp), /Forecast at key points/.test(safetyAlp)], [false, false]);
eq("...and off Safety on a hike too, which has a Conditions tab since the merge", /Weather &amp; mountain forecasts/.test(safetyHike), false);
eq("...where the hike's Conditions tab carries it instead", /Weather &amp; mountain forecasts/.test(A.render(Object.assign({}, BASE, { discipline: "hiking" }), "forecast")), true);
const fcHtml = A.render(Object.assign({}, BASE, { discipline: "mountaineering", waypoints: [] }), "forecast");
eq("a route with NO waypoints still gets a weather panel (its area's point), not 'No forecast yet'", /No forecast yet/.test(fcHtml), false);
const noLoc = A.render(Object.assign({}, BASE, { discipline: "mountaineering", _dbArea: Object.assign({}, BASE._dbArea, { lat: null, lng: null }) }), "forecast");
eq("a route with no location at all says so, rather than loading forever", /neither it nor the area it is on has a location/.test(noLoc), true);
const card = readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"));
eq("a failed forecast shows NO flags and says it is not a reading of the conditions", /wx && wx\.error\) return[\s\S]{0,300}This is not a reading of the conditions/.test(card), true);
eq("a day with no flags never says 'safe' or 'good' — it says nothing flagged it", /Nothing in the forecast flags this day\./.test(card) && !/>\s*(Safe|Good to go)/i.test(card), true);
eq("every kind states what a forecast cannot see", Object.keys(A.KIND_LABEL).every((kk) => new RegExp(kk + ": \"A forecast can’t see").test(card)), true);

console.log("\n8. LIVE READS — avalanche danger, snow on the ground, recent outcomes");
// A zone 1x1 degree with a hole in the middle, as the avalanche map layer sends its polygons ([lng, lat]).
const RING = [[-122, 47], [-121, 47], [-121, 48], [-122, 48], [-122, 47]], HOLE = [[-121.6, 47.4], [-121.4, 47.4], [-121.4, 47.6], [-121.6, 47.6], [-121.6, 47.4]];
const ZONE = { id: 1, type: "Feature", properties: { name: "Probe Zone", center_id: "PRB", off_season: false, danger_level: 2, link: "https://example.org/forecast" }, geometry: { type: "Polygon", coordinates: [RING, HOLE] } };
const FAR = { id: 2, type: "Feature", properties: { name: "Far Zone", center_id: "FAR" }, geometry: { type: "MultiPolygon", coordinates: [[[[-100, 40], [-99, 40], [-99, 41], [-100, 41], [-100, 40]]]] } };
eq("a route inside a zone's polygon is in that zone", A.inGeometry(47.2, -121.8, ZONE.geometry), true);
eq("...a point in a zone's HOLE is not (later rings are holes)", A.inGeometry(47.5, -121.5, ZONE.geometry), false);
eq("...and a MultiPolygon zone is read part by part", A.inGeometry(40.5, -99.5, FAR.geometry), true);
eq("zoneFor picks the zone the route is in, and none when it is in none", [A.zoneFor({ features: [FAR, ZONE] }, 47.2, -121.8)?.id, A.zoneFor({ features: [FAR, ZONE] }, 60, -150)], [1, null]);
const prod = (u, m, l) => ({ danger: [{ valid_day: "current", upper: u, middle: m, lower: l }, { valid_day: "tomorrow", upper: 1, middle: 1, lower: 1 }] });
const avB = A.avyReading(ZONE, prod(3, 2, 1));
eq("bands: today's three elevation bands are read, and the headline is the HIGHEST of them", [avB.kind, avB.max, avB.today], ["bands", 3, { upper: 3, middle: 2, lower: 1 }]);
eq("outside every zone is 'outside', with no rating", A.avyReading(null, null), { kind: "outside" });
const off = A.avyReading({ properties: { name: "Probe Zone", off_season: true, danger_level: -1 } }, null);
eq("off season is 'off', never a rating", [off.kind, off.max], ["off", undefined]);
const none = A.avyReading({ properties: { name: "Probe Zone", off_season: false, danger_level: -1 } }, prod(null, null, null));
eq("in season with no band or overall rating is 'none' — never an empty set read as Low", [none.kind, none.max], ["none", undefined]);
const ov = A.avyReading(ZONE, prod(null, null, null));
eq("in season with no bands but an overall rating reads that rating ('overall')", [ov.kind, ov.max], ["overall", 2]);
const junk = A.avyReading({ properties: { off_season: false, danger_level: -1 } }, prod(0, -1, 9));
eq("a band value outside 1-5 is no rating, not a number to show", [junk.kind, junk.max], ["none", undefined]);
const zn = (props) => A.avyReading({ properties: Object.assign({ off_season: true, danger_level: -1 }, props) }, null).zone;
eq("a zone named after its forecasting centre is not printed (no source names on screen); a place name is", [zn({ name: "CAIC zone", center_id: "CAIC", center: "Colorado Avalanche Information Center" }), zn({ name: "Bridgeport Avalanche Center", center_id: "BAC", center: "Bridgeport Avalanche Center" }), zn({ name: "West Slopes North", center_id: "NWAC", center: "Northwest Avalanche Center" })], [null, null, "West Slopes North"]);
eq("the danger scale's names are the published five", [1, 2, 3, 4, 5].map((d) => A.DANGER_NAME[d]), ["Low", "Moderate", "Considerable", "High", "Extreme"]);
const STNS = [{ id: "near", name: "Near", elevFt: 3500, lat: 47.0, lng: -121.0 }, { id: "far", name: "Far", elevFt: 5000, lat: 47.4, lng: -121.0 }];
eq("the snow station is the NEAREST one", A.nearestStation(STNS, 47.05, -121.0, 30)?.id, "near");
eq("...and no station within 30 km gives none, rather than one from another range", A.nearestStation(STNS, 47.75, -121.0, 30), null);
eq("great-circle distance: one degree of latitude is 111 km", Math.round(A.kmBetween(47, -121, 48, -121)), 111);
const vals = [10, 10, 12, 12, 14, 14, 15, 18].map((v, i) => ({ date: "2026-01-0" + (i + 1), value: v }));
eq("snow on the ground: the latest depth, and its change over a day and a week", A.snowReading(vals), { date: "2026-01-08", depth: 18, d24: 3, d7: 8 });
eq("...one report gives a depth and NO change (not a change of zero)", A.snowReading(vals.slice(-1)), { date: "2026-01-08", depth: 18, d24: null, d7: null });
eq("...and a station with no reports gives no reading", A.snowReading([]), null);
const NOW = Date.UTC(2026, 9, 7, 12), ago = (n) => new Date(NOW - n * 864e5).toISOString().slice(0, 10);
const acts = [{ tickType: "Attempt", date: ago(59) }, { tickType: "Summit", date: ago(3) }, { tickType: "Turned around", date: ago(10) }, { tickType: "Summit", date: ago(61) }, { tickType: "Redpoint", date: ago(1) }, { tickType: "Conditions", date: ago(1) }, { date: ago(1) }, { tickType: "Summit", date: "last spring" }];
eq("recent outcomes: Summit / Attempt / Turned around from the last 60 days, newest first, nothing else", A.recentOutcomes(acts, NOW).map((a) => a.tickType), ["Summit", "Turned around", "Attempt"]);
const noTA = A.ALPINE_COND_DISCIPLINES.filter((d) => { const t = A.tickTypesFor({ discipline: d, grade: d === "ice" ? "WI3" : d === "mixed" ? "M4" : "5.6" }); return !t.includes("Summit") || !t.includes("Turned around"); });
eq("every discipline on this tab can log a Summit AND a Turned around", noTA, []);
eq("...and a Turned around is not a send", A.NONCOMPLETION_TICKS.includes("Turned around"), true);
const strip = (h) => h.replace(/<!-- -->/g, "");
const today = new Date().toISOString().slice(0, 10);
const withOut = strip(A.render(Object.assign({}, BASE, { discipline: "mountaineering", activity: [{ id: "o1", user: "A", date: today, tickType: "Turned around", outcomeReasons: ["Weather"], outcomeNote: "Whiteout at the saddle" }, { id: "o2", user: "B", date: today, tickType: "Summit" }] }), "forecast"));
eq("a route with outcome reports shows them, with the reason and the note", [/Recent outcomes/.test(withOut), /1 of 2 reports in the last 60 days summited\./.test(withOut), /Turned around<\/b> — Weather: Whiteout at the saddle/.test(withOut)], [true, true, true]);
const glHtml = strip(A.render(Object.assign({}, BASE, { discipline: "mountaineering" }), "forecast"));
eq("...and one with none has no outcomes section at all (not 'no one summited')", /Recent outcomes|0 of /.test(glHtml), false);
eq("a snow route mounts the avalanche AND snow sections", [/Avalanche today/.test(glHtml), /Snow on the ground/.test(glHtml)], [true, true]);
// Evidence, not silence, rules a scramble out of avalanche terrain (owner, 2026-12-09, round 6): here a REVIEWED dry season.
const dryScr = strip(A.render(Object.assign({}, BASE, { discipline: "scrambling", snowInSeason: "no" }), "forecast"));
eq("a scramble whose own data rules avalanche terrain out gets snow but no avalanche section", [/Avalanche today/.test(dryScr), /Snow on the ground/.test(dryScr)], [false, true]);
const silentScr = strip(A.render(Object.assign({}, BASE, { discipline: "scrambling" }), "forecast"));
eq("...while a scramble whose data says nothing about snow KEEPS the avalanche section", /Avalanche today/.test(silentScr), true);
eq("a failed avalanche read says it is not a rating", /st\.error\) return[\s\S]{0,300}Couldn’t load the avalanche forecast\. This is not a rating\./.test(card), true);
eq("...off season, no rating and outside every zone each say 'That is not a rating'", (card.match(/That is not a rating/g) || []).length, 3);
eq("a failed snow-station read says it says nothing about the snow", /st\.error\) return[\s\S]{0,300}Couldn’t load the snow station\. This says nothing about the snow\./.test(card), true);
eq("the snow station's distance AND height below the climb are worded every time", /" away at " \+ uElev\(s\.elevFt\)[\s\S]{0,120}below the top of this climb/.test(card), true);
// SEASON AT THE TOP. A year of synthetic archive days: snow falls only in January.
const ARCH = { daily: { time: [], temperature_2m_max: [], temperature_2m_min: [], precipitation_sum: [], snowfall_sum: [] } };
for (let t = Date.UTC(2025, 0, 1); t < Date.UTC(2026, 0, 1); t += 864e5) { const d = new Date(t); ARCH.daily.time.push(d.toISOString().slice(0, 10)); ARCH.daily.temperature_2m_max.push(30); ARCH.daily.temperature_2m_min.push(20); ARCH.daily.precipitation_sum.push(0.1); ARCH.daily.snowfall_sum.push(d.getUTCMonth() === 0 ? 0.5 : 0); }
const climSnow = A.monthlyClimate(ARCH), climCrag = A.monthlyClimate({ daily: Object.assign({}, ARCH.daily, { snowfall_sum: undefined }) });
eq("the season reading carries each month's snowfall when it was asked for (January 0.5 in/day = 15.5 in)", climSnow && [Math.round(climSnow.months[0].snow * 10) / 10, climSnow.months[6].snow], [15.5, 0]);
eq("...and a crag's reading, which never asks, has no snow key at all (its output is unchanged)", climCrag && "snow" in climCrag.months[0], false);
const realFetch = globalThis.fetch; const asked = [];
globalThis.fetch = (u) => { asked.push(String(u)); return Promise.reject(new Error("probe")); };
await A.fetchAlpineClimate(48.7768, -121.8144, 10781).catch(() => null);
await A.fetchAlpineClimate(48.7768, -121.8144, null).catch(() => null);
globalThis.fetch = realFetch;
eq("the season is read at the TOP of the climb: 10,781 ft asks the archive for 3,286 m, with snowfall", [/&elevation=3286&/.test(asked[0] || ""), /snowfall_sum/.test(asked[0] || "")], [true, true]);
eq("...and with no height on file it asks for none, rather than inventing one", /elevation=/.test(asked[1] || "elevation="), false);
eq("a snow route mounts the season section", /Climate at the top/.test(glHtml), true);
eq("a failed climate read says it says nothing about the season", /st\.error\) return[\s\S]{0,300}Couldn’t load the climate\. This says nothing about the season\./.test(card), true);
eq("...and the season says where it was read and that it is a guide, not a forecast", /"Averages for " \+ m\.years \+ " at "[\s\S]{0,160}a guide to the season, not a forecast\./.test(card), true);
// DRY DAYS (climbable.day audit, 2026-12-24). 0.1 in is a wet day, 0.09 a dry one; the share is of the month's own days.
const DRYA = { daily: Object.assign({}, ARCH.daily, { precipitation_sum: ARCH.daily.time.map((t) => (+t.slice(5, 7) === 7 ? 0.09 : +t.slice(8) <= 14 && t.slice(5, 7) === "02" ? 0 : 0.1)) }) };
eq("a month's dry share counts days UNDER 0.1 in", (() => { const m = A.monthlyClimate(DRYA).months; return [m[6].dryPct, Math.round(m[1].dryPct), m[0].dryPct]; })(), [100, 50, 0]);
// DRIER PEAKS NEARBY: which peaks, which days, and the order.
const pk = (id, dLat, x) => Object.assign({ id, name: id, lat: 48 + dLat, lng: -121, elevation_ft: 8000, disciplines: ["alpine"] }, x);
eq("a backup is a mountain climb 12 to 60 mi off, one per neighbourhood, nearest first",
  A.backupCandidates({ lat: 48, lng: -121 }, [pk("far", 1), pk("b", 0.5), pk("too-near", 0.1), pk("a", 0.2), pk("beside-a", 0.21), pk("boulder", 0.8, { disciplines: ["bouldering"] })]).map((p) => p.id), ["a", "b"]);
const wk = (at) => { const time = [], precipitation = []; for (let i = 0; i < 168; i++) { time.push(Date.UTC(2026, 0, 5) / 1000 + i * 3600); precipitation.push(at[i] === undefined ? 0 : at[i]); } return { utc_offset_seconds: 0, hourly: { time, precipitation } }; };
eq("rain stamped at midnight belongs to the evening before", A.dryWeek(wk({ 24: 0.2 })).days.map((d) => d.dry), [false, true, true, true, true, true, true]);
eq("a missing hour is no reading, never a dry day", A.dryWeek(wk({ 30: null })), null);
const W = (dry, inch) => ({ dry, inch, days: [] });
eq("only peaks with MORE dry days are listed: dry days, then less rain, then nearer",
  A.drierPeaks(W(3, 1), [{ id: "same", mi: 1, week: W(3, 0) }, { id: "gap", mi: 1, week: null }, { id: "c", mi: 9, week: W(5, 1) }, { id: "b", mi: 8, week: W(5, 1) }, { id: "a", mi: 50, week: W(5, 0.2) }, { id: "top", mi: 60, week: W(7, 0) }]).map((r) => r.id), ["top", "a", "b", "c"]);
globalThis.fetch = (u) => { asked.push(String(u)); return Promise.resolve({ ok: true, json: () => Promise.resolve([wk({})]) }); };
const short = await A.fetchDryWeeks([{ lat: 48, lng: -121, elevFt: 9000 }, { lat: 48.5, lng: -120, elevFt: null }]).then(() => "ok", () => "refused");
globalThis.fetch = realFetch;
eq("a height not on file is asked as nan, and fewer answers than points is refused, not lined up wrong", [/elevation=2743,nan&/.test(asked[asked.length - 1]), short], [true, "refused"]);
eq("a failed comparison says nothing about the weather", /Couldn’t compare the peaks\. This says nothing about their weather\./.test(card), true);
// MODELS DISAGREE. One day, three of the six models, every hour the same value per model (three: the range is untrimmed).
const SPD = (gusts, highs, fls) => {
  const time = [], H = { time }, t0 = Date.UTC(2026, 0, 15) / 1000;
  for (let i = 0; i <= 24; i++) time.push(t0 + i * 3600); // to the NEXT midnight: that hour's rain is this day's (accumIdx)
  ["gfs_seamless", "icon_seamless", "ecmwf_ifs"].forEach((m, j) => { H["wind_gusts_10m_" + m] = time.map(() => gusts[j]); H["temperature_2m_" + m] = time.map(() => highs[j]); H["freezing_level_height_" + m] = time.map(() => fls[j]); });
  return { utc_offset_seconds: 0, hourly: H };
};
const msA = A.modelSpread(SPD([20, 30, 65], [30, 32, 31], [8000, 8500, null]), "2026-01-15");
eq("models 45 mph apart on the day's top gust flag it (the freezing level is compared across the two that send one)", msA && [msA.over, msA.fl], [["gust"], [8000, 8500]]);
const msB = A.modelSpread(SPD([20, 25, 30], [30, 44, 31], [6000, 9500, null]), "2026-01-15");
eq("...as do highs 14 F apart and freezing levels 3,500 ft apart", msB && msB.over, ["high", "fl"]);
const msC = A.modelSpread(SPD([20, 25, 30], [30, 32, 31], [8000, 8500, null]), "2026-01-15");
eq("...and ordinary disagreement (gusts 10 mph apart) flags nothing", msC && msC.over, []);
{
  // RAIN totals (2026-10-28): Baker's models split 0.04" to 1.56" on one day while NWS sat at 0.06": the amount we print is one model's.
  const rainy = (per) => { const s = SPD([20, 25, 30], [30, 32, 31], [8000, 8500, 8200]); ["gfs_seamless", "icon_seamless", "ecmwf_ifs"].forEach((m, j) => { s.hourly["precipitation_" + m] = s.hourly.time.map(() => per[j] / 24); }); return s; };
  const r1 = A.modelSpread(rainy([0.04, 0.9, 1.56]), "2026-01-15"), r2 = A.modelSpread(rainy([1.2, 1.5, 1.8]), "2026-01-15"), r3 = A.modelSpread(rainy([0.05, 0.1, 0.3]), "2026-01-15");
  eq("models 0.04\"-1.56\" apart on the day's rain flag it; 1.2\"-1.8\" (all wet) and 0.05\"-0.3\" (all light) do not", [r1 && r1.over, r2 && r2.over, r3 && r3.over], [["rain"], [], []]);
  // A wet day against a dry one, under the 0.5" gap; and the amount the CARD PRINTS joins the comparison (catalog audit 2026-10-29: Mount Adams 0.29" shown, 0.00-0.09" from the three models).
  const r4 = A.modelSpread(rainy([0, 0.1, 0.25]), "2026-01-15"), r5 = A.modelSpread(rainy([0, 0.05, 0.09]), "2026-01-15", null, 0.29), r6 = A.modelSpread(rainy([0, 0.05, 0.09]), "2026-01-15");
  eq("0\"-0.25\" (a wet day and a dry one) flags; the shown 0.29\" beside models at 0-0.09\" flags; the models alone at 0-0.09\" do not", [r4 && r4.over, r5 && r5.over, r5 && r5.rain, r6 && r6.over], [["rain"], ["rain"], [0, 0.29], []]);
  eq("the card passes the amount it prints into the comparison -- and its printed high and gust", /const ds = daySummary\(fc, d\), ms = sp \? modelSpread\(sp, d\.date, null, \{ rain: ds\.precip, high: ds\.hi, gust: ds\.gust, topFt: /.test(readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"))), true);
  // THE PRINTED HIGH (2026-11-26 accuracy audit): at Rainier the card printed 13-19 F over six models at -5 to 12 F, every day, with no flag.
  {
    const hiS = SPD([20, 22, 24], [6, 8, 12], [8000, 8500, null]);
    const hOk = A.modelSpread(hiS, "2026-01-15", null, { high: 10 }), hOff = A.modelSpread(hiS, "2026-01-15", null, { high: 19 }), gOff = A.modelSpread(SPD([20, 22, 24], [8, 9, 10], [8000, 8500, null]), "2026-01-15", null, { gust: 60 });
    eq("a printed high inside the models' range adds nothing; one 7 F above the warmest flags 'high'; a printed 60 mph gust over models at 20-24 flags 'gust'", [hOk && hOk.over, hOff && hOff.over, hOff && hOff.high, gOff && gOff.over], [[], ["high"], [6, 19], ["gust"]]);
    eq("...and a bare number still means the rain total (the crag card's call)", A.modelSpread(rainy([0, 0.05, 0.09]), "2026-01-15", null, 0.29).over, ["rain"]);
  }
  // ONE DAY BOUNDARY FOR RAIN: precipitation[t] is the hour ENDING at t, so local midnight's value is the evening before's.
  {
    const s = SPD([20, 20, 20], [30, 30, 30], [8000, 8000, 8000]);
    ["gfs_seamless", "icon_seamless", "ecmwf_ifs"].forEach((m) => { s.hourly["precipitation_" + m] = s.hourly.time.map((_, i) => (i === 0 ? 1 : i === 24 ? 0.4 : 0)); });
    const day = A.modelDays(s, "2026-01-15");
    eq("the models table counts the NEXT midnight's rain on this day and its own midnight's on the day before", day.map((r) => r.rain), [0.4, 0.4, 0.4]);
    const fcM = { utc_offset_seconds: 0, hourly: { time: s.hourly.time, precipitation: s.hourly.time.map((_, i) => (i === 0 ? 1 : i === 24 ? 0.4 : 0)), temperature_2m: s.hourly.time.map(() => 30) } };
    const dd = A.localDays(fcM);
    eq("...and the card's own day total counts it the same way (daySummary)", A.daySummary(fcM, dd[0]).precip, 0.4);
  }
  eq("...and the flag states the range", /rain 0\.04"–1\.56"/.test(A.flagText({ key: "models-disagree", level: "caution", v: r1 })), true);
  eq("...from a spread read that asks for precipitation, and rain and showers apart from it (each model's RAIN, 2026-12-16)", /export function fetchAlpineSpread[\s\S]{0,700}freezing_level_height,precipitation,snowfall,rain,showers&models=/.test(fs.readFileSync(path.join(ROOT, "lib", "forecast.js"), "utf8")), true);
}
{
  // SIX MODELS (Windy audit 2026-11-25): with four or more answering, one model alone off on its own is an outlier,
  // not a split -- the range drops the single highest and lowest. Baker 2026-11-30: one model at 64 mph, four at ~20.
  const SIX = ["ecmwf_ifs", "ecmwf_aifs025_single", "gfs_seamless", "icon_seamless", "gem_seamless", "ukmo_seamless"];
  const six = (gusts, rain) => {
    const time = [], H = { time }, t0 = Date.UTC(2026, 0, 15) / 1000;
    for (let i = 0; i <= 24; i++) time.push(t0 + i * 3600); // to the NEXT midnight: that hour's rain is this day's (accumIdx)
    SIX.forEach((m, j) => { H["temperature_2m_" + m] = time.map((_, i) => 30 + (i === 12 ? 2 : 0)); H["precipitation_" + m] = time.map(() => rain[j] / 24); if (gusts[j] != null) H["wind_gusts_10m_" + m] = time.map(() => gusts[j]); });
    return { utc_offset_seconds: 0, hourly: H };
  };
  const lone = A.modelSpread(six([19, null, 20, 21, 20, 64], [0.1, 0.1, 0.1, 0.1, 0.1, 0.1]), "2026-01-15");
  const split = A.modelSpread(six([15, null, 40, 45, 73, 77], [0.1, 0.1, 0.1, 0.1, 0.1, 0.1]), "2026-01-15");
  const wetDry = A.modelSpread(six([20, null, 20, 20, 20, 20], [0, 0, 0.01, 0.3, 0.4, 0.5]), "2026-01-15"), oneWet = A.modelSpread(six([20, null, 20, 20, 20, 20], [0, 0, 0, 0, 0.01, 0.5]), "2026-01-15");
  eq("one model's 64 mph against four at ~20 flags nothing; 40-73 mph across the middle four does", [lone && lone.over, split && split.over, split && split.gust], [[], ["gust"], [40, 73]]);
  eq("...and rain: two dry models against three wet ones flags, one wet model against five dry does not", [wetDry && wetDry.over, oneWet && oneWet.over], [["rain"], []]);
  const rows = A.modelDays(six([15, null, 40, 45, 73, 77], [0, 0, 0.01, 0.3, 0.4, 0.5]), "2026-01-15");
  eq("the FORECAST MODELS table gets one row per model, in order, with a model's missing gusts as null (never 0)", [rows.map((r) => r.model), rows[1].gust, rows[0].hi, rows[0].lo, rows[5].rain.toFixed(2), rows[0].fl], [SIX, null, 32, 30, "0.50", null]);
  // WINDY RE-AUDIT (2026-11-26): the table's MIDDLE row and its dimmed cells are the trim the flag is judged on.
  const md = A.modelMiddle(rows);
  eq("the middle row is the trimmed range, and the model the trim set aside at each end is named (and only with 4+ answering)", [md.gust.range, md.gust.out, md.rain.out.length, A.modelMiddle(rows.slice(0, 3)).hi.out], [[40, 73], ["ecmwf_ifs", "ukmo_seamless"], 1, []]);
  {
    // A freezing-level split far below the top is not counted (audit 2026-12-02: Borah at 2,300 and 6,900 ft against 12,662).
    const flSp = (lvls, topFt) => { const s = six([20, null, 20, 20, 20, 20], [0, 0, 0, 0, 0, 0]); SIX.forEach((m, j) => { s.hourly["freezing_level_height_" + m] = s.hourly.time.map(() => lvls[j]); }); return A.modelSpread(s, "2026-01-15", null, { topFt }); };
    const far = flSp([null, null, 2300, 6900, null, null], 12662), near = flSp([null, null, 6000, 10000, null, null], 12662);
    eq("a freezing-level split with both ends 3,000 ft or more below the top is not counted; one near the top still is", [!!far && (far.fl != null), !!far && far.over.includes("fl"), !!near && near.over.includes("fl")], [true, false, true]);
  }
  eq("an alpine route graded only by class is read as a walk-up: scramble, snow (couloir / snow in season), glacier where one is reviewed; a 5.x alpine route stays alpine rock (audit 2026-12-02, Borah SW Ridge)",
    [A.condKind({ discipline: "alpine", grade: "3rd", name: "Southwest Ridge" }, null), A.condKind({ discipline: "alpine", grade: "4th", name: "North Couloir" }, null), A.condKind({ discipline: "alpine", grade: "3rd", name: "East Face" }, { snowInSeason: "yes" }), A.condKind({ discipline: "alpine", grade: "3rd", name: "Lyell Glacier" }, { glacierTravel: "yes" }), A.condKind({ discipline: "alpine", grade: "5.6", name: "East Ridge" }, null)],
    ["scramble", "snow", "snow", "glacier", "alpinerock"]);
  eq("the panel's hour labels follow the point's real clock across a clock change (Open-Meteo labels every hour at the offset in force when asked; 2026-11-01 in Washington)",
    A.zoneLocalTimes({ timezone: "America/Los_Angeles", utc_offset_seconds: -28800, hourly: { time: ["2026-10-31T23:00", "2026-11-01T00:00", "2026-11-01T01:00", "2026-11-01T02:00"] } }).hourly.time,
    ["2026-11-01T00:00", "2026-11-01T01:00", "2026-11-01T01:00", "2026-11-01T02:00"]);
  const tied = A.modelMiddle(A.modelDays(six([20, null, 20, 20, 20, 20], [0, 0, 0, 0, 0, 0]), "2026-01-15"));
  eq("...and a model is dimmed only when it lies OUTSIDE the middle: six dry models, or five equal gusts, dim none (review 2026-12-02)", [tied.rain.out, tied.gust.out], [[], []]);
  {
    const sixS = six([15, null, 40, 45, 73, 77], [0, 0, 0.01, 0.3, 0.4, 0.5]);
    SIX.forEach((m, j) => { sixS.hourly["snowfall_" + m] = sixS.hourly.time.map((_, i) => (j === 5 && i >= 1 && i <= 3 ? 1 : 0)); });
    const mh = A.modelHours(sixS, "2026-01-15", 3), uk = mh.rows.find((r) => r.model === "ukmo_seamless"), ai = mh.rows.find((r) => r.model === "ecmwf_aifs025_single");
    eq("BY HOUR: eight 3-hour steps across the day, each model's gust its highest in the step, the snow that FELL in the first step (stamps 1-3 AM), AIFS's missing gust null",
      [mh.slots.length, mh.slots.map((s) => s.hr).join(","), uk.cells[0].gust, Math.round(uk.cells[0].snow * 100) / 100, uk.cells[1].snow, ai.cells[0].gust], [8, "0,3,6,9,12,15,18,21", 77, Math.round(3 * A.snowCapRatio(30) / 7 * 100) / 100, 0, null]);
    // RAIN vs SNOW (owner 2026-12-16): `rain` stays the total the spread is judged on; `liquid` is what fell AS rain.
    SIX.forEach((m, j) => { if (j !== 1) { sixS.hourly["rain_" + m] = sixS.hourly.time.map((_, i) => (j === 5 ? 0 : 0.01)); sixS.hourly["showers_" + m] = sixS.hourly.time.map(() => 0); } });
    const lq = A.modelDays(sixS, "2026-01-15"), hq = A.modelHours(sixS, "2026-01-15", 3);
    eq("RAIN apart from SNOW: a model's rain + showers is its own liquid (24 x 0.01 = 0.24), an all-snow model's is 0 while its total stays 0.50, a model with no rain series is null (never 0), and the by-hour step sums the hours that FELL in it",
      [lq[0].liquid.toFixed(2), lq[5].liquid, lq[5].rain.toFixed(2), lq[1].liquid, hq.rows[0].cells[0].liquid.toFixed(2)], ["0.24", 0, "0.50", null, "0.03"]);
    const fcL = { utc_offset_seconds: 0, hourly: { time: sixS.hourly.time, precipitation: sixS.hourly.time.map(() => 0.02), rain: sixS.hourly.time.map(() => 0.005), showers: sixS.hourly.time.map(() => 0.005), snowfall: sixS.hourly.time.map(() => 0.1), temperature_2m: sixS.hourly.time.map(() => 30) } };
    eq("...and the card's own day says the same: liquid is rain + showers, null when the read had neither", [A.daySummary(fcL, A.localDays(fcL)[0]).liquid.toFixed(2), A.daySummary({ ...fcL, hourly: { ...fcL.hourly, rain: undefined, showers: undefined } }, A.localDays(fcL)[0]).liquid], ["0.24", null]);
    eq("...and the day's new snow reaches the table's row, at the card's cold-scaled ratio (3 in at 7:1 and 30 F is 4.4)", Math.round(A.modelDays(sixS, "2026-01-15").find((r) => r.model === "ukmo_seamless").snow * 100) / 100, Math.round(3 * A.snowCapRatio(30) / 7 * 100) / 100);
  }
  const fmSrc = readAppFile(path.join(ROOT, "src", "components", "ForecastModels.tsx"));
  eq("RAIN and SNOW are told apart in the table: a drop and 'rain', a snowflake and 'snow', 'precip' where a model does not split them, and the middle row says it counts both as water",
    [/line\("drop", C\.blue, uPrecip\(wetAmt\) \+ \(split \? " rain" : " precip"\)/.test(fmSrc), /line\("snowflake", C\.text, uSnowfall\(snow as number\) \+ " snow"/.test(fmSrc), /"rain \+ snow, as water"/.test(fmSrc), /liquid: s\.liquid/.test(readAppFile(path.join(ROOT, "src", "components", "ForecastBox.tsx")))], [true, true, true, true]);
  eq("gusts in the table are coloured by the FLAGS' own limits, not new numbers", /g >= LIMITS\.gustWarn \? C\.red : g >= LIMITS\.gustCaution \? C\.amber/.test(fmSrc), true);
  eq("both cards hand the table the day by the hour and the columns the flag says split", [/hours=\{m \? modelHours\(m, day\.date, 3\) : null\}[^\n]{0,120} split=\{atMid \? \[\] : \(function \(\) \{ const f = day\.flags\.find\(function \(x\) \{ return x\.key === "models-disagree"; \}\)/.test(readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"))), /hours=\{sp\?modelHours\(sp,day\.date,3\):null\}[^\n]{0,120} split=\{/.test(readAppFile(path.join(ROOT, "RouteDetail.jsx")))], [true, true]);
  // HOW SURE (plan PR 4, 2026-12-02): the ensembles' members, read into P10/P50/P90 and a level in words.
  {
    const ENS = (n, f) => {
      const time = [], H = { time }, t0 = Date.UTC(2026, 0, 15) / 1000;
      for (let i = 0; i <= 24; i++) time.push(t0 + i * 3600);
      for (let k = 1; k <= n; k++) { const sfx = "member" + String(k).padStart(2, "0") + "_ecmwf_ifs025_ensemble", v = f(k); H["temperature_2m_" + sfx] = time.map(() => v.t); H["wind_gusts_10m_" + sfx] = time.map(() => v.g); H["precipitation_" + sfx] = time.map((_, i) => (i === 0 ? v.p0 || 0 : v.p)); }
      return { utc_offset_seconds: 0, hourly: H };
    };
    const wide = A.ensembleDay(ENS(20, (k) => ({ t: 20 + k, g: 2 * k, p: k <= 10 ? 0.01 : 0 })), "2026-01-15");
    eq("a wide spread is LOW confidence, and says why: highs 21-40 F, gusts 2-40 mph, half the runs wet (P10/P90 by interpolation, read from the members)",
      wide && [wide.n, wide.hi.map((x) => +x.toFixed(1)), wide.gust.map((x) => +x.toFixed(1)), wide.wet, wide.level, wide.why], [20, [22.9, 30.5, 38.1], [5.8, 21, 36.2], 50, "low", ["high", "gust", "rain"]]);
    const tight = A.ensembleDay(ENS(20, (k) => ({ t: 30 + (k % 3), g: 10 + (k % 3), p: 0, p0: 5 })), "2026-01-15");
    eq("...a tight one is HIGH with no reason given, and the 5 in stamped at the day's own midnight is the evening before's (accumIdx), so no run is wet",
      tight && [tight.level, tight.why, tight.wet], ["high", [], 0]);
    const med = A.ensembleDay(ENS(20, (k) => ({ t: 30 + (k % 3), g: 10 + k, p: k <= 6 ? 0.01 : 0 })), "2026-01-15");
    eq("...the worst of the three decides: gusts 18 mph apart and 30% of runs wet is MEDIUM, naming both", med && [med.level, med.why], ["medium", ["gust", "rain"]]);
    eq("...and fewer than 10 runs, or no ensemble read at all, is no confidence line: null, never 'High'", [A.ensembleDay(ENS(9, () => ({ t: 30, g: 10, p: 0 })), "2026-01-15"), A.ensembleDay(null, "2026-01-15"), A.ensembleDay(ENS(20, () => ({ t: 30, g: 10, p: 0 })), "2026-01-17")], [null, null, null]);
    const fcs = fs.readFileSync(path.join(ROOT, "lib", "forecast.js"), "utf8");
    eq("the ensemble is read beside the six models, at the same height, and a failed read adds nothing (null), never fails the table",
      [/export function fetchAlpineSpread[\s\S]{0,900}const ens = within\(fetchEnsemble\(lat, lng, elevFt\), 10000\);[\s\S]{0,400}j\.ens = e;/.test(fcs), /export const ENSEMBLE_MODELS = \["ecmwf_ifs025", "gfs025"\]/.test(fcs)], [true, true]);
    eq("both cards hand the table the day's ensemble read, and the table SAYS the level in words",
      [/ens=\{m \? ensembleDay\(\(m as \{ ens\?: unknown \}\)\.ens, day\.date\) : null\}/.test(readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"))), /ens=\{sp\?ensembleDay\(\(sp as \{ens\?:unknown\}\)\.ens,day\.date\):null\}/.test(readAppFile(path.join(ROOT, "RouteDetail.jsx"))), /"Confidence: "\}<span style=\{\{ color: tone \}\}>\{name\}<\/span>/.test(fmSrc), /\{ens \? <Confidence e=\{ens\} shown=\{shown\} split=\{split\} mSplit=\{mSplit\} \/> : null\}/.test(fmSrc)], [true, true, true, true]);
    eq("...and each Confidence reason names WHO split: the runs, the six models among themselves, or this forecast off them; a print 3 F outside 8 runs in 10 is never High (review 2026-12-02)",
      [/const sixSplit = \["high", "gust", "rain"\]\.filter\(function \(k\) \{ return split\.indexOf\(k\) >= 0 && mSplit\.indexOf\(k\) >= 0; \}\)/.test(fmSrc), /"The six models split on "/.test(fmSrc), /"This forecast sits off the six models on "/.test(fmSrc), /const RUNS_OFF_F = 3;/.test(fmSrc), /e\.level === "high" && \(sixSplit\.length \|\| offSix\.length \|\| offRuns\) \? "medium"/.test(fmSrc)], [true, true, true, true, true]);
  }
  const fc = fs.readFileSync(path.join(ROOT, "lib", "forecast.js"), "utf8");
  eq("the spread read asks for all six models, ECMWF at 9 km, and names each on screen", [/export const SPREAD_MODELS = \["ecmwf_ifs", "ecmwf_aifs025_single", "gfs_seamless", "icon_seamless", "gem_seamless", "ukmo_seamless"\]/.test(fc), SIX.every((m) => new RegExp("\\b" + m + ": \"").test(fc))], [true, true]);
  eq("both cards draw the FORECAST MODELS table from that read",
    [/const m = atMid \? spMid : sp, where = atMid \? midWhere : topWhere;[\s\S]{0,1500}<ForecastModels head=\{<DayHead title="FORECAST MODELS"[^\n]{0,200}rows=\{m \? modelDays\(m, day\.date\) : \[\]\} state=\{m \? "ok" : \(atMid \? spMidErr : spErr\) \? "error" : "loading"\}/.test(readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"))),
      /sec\("Forecast models",<ForecastModels head=\{<DayHead dayLabel=\{dayName\(day,di\)\}[^\n]{0,400}?\/>\} rows=\{sp\?modelDays\(sp,day\.date\)/.test(fs.readFileSync(path.join(ROOT, "src", "components", "ConditionsScoreCard.tsx"), "utf8"))], [true, true]);
  /* MID-MOUNTAIN (owner 2026-12-16): the models table can be read at the camp or mid-route waypoint the Weather panel
     names, offered only 1,000 ft or more below the top; there the summit's printed row and its "off the models" marks
     are left out (they are the top's), and the note says the flags above are still read at the top. */
  {
    const acc = readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"));
    eq("FORECAST MODELS can be read mid-mountain: the Weather panel's own middle point, a real step down, and the top's row left out there",
      [/forecastPointsOf\(route\.waypoints \|\| \[\], null, false\)\.find\(function \(w\) \{ return w\.role === "Camp" \|\| w\.role === "Midpoint"; \}\)/.test(acc), /export const MID_DROP_FT = 1000;/.test(acc), /kind === "waterfall" \|\| kind === "cragmixed" \? null : forecastMidPoint\(route, pt\)/.test(acc) && !/<ForecastModels[^\n]*\sat=\{/.test(fs.readFileSync(path.join(ROOT, "src", "components", "ConditionsScoreCard.tsx"), "utf8")), /\+m\.elev > pt\.elevFt - MID_DROP_FT/.test(acc),
        /shown=\{atMid \? null : \{/.test(acc), /"Read partway up, not at the top: the flags above are still read at the top/.test(readAppFile(path.join(ROOT, "src", "components", "ForecastModels.tsx"))), /\{"Read at " \+ where \+ "\."\}/.test(readAppFile(path.join(ROOT, "src", "components", "ForecastModels.tsx")))], [true, true, true, true, true, true, true]);
    eq("...and at mid-mountain the Confidence box does not say its ranges are laid around a printed forecast it does not have", /spread" \+ \(shown \? ", laid around this forecast" : ""\)/.test(readAppFile(path.join(ROOT, "src", "components", "ForecastModels.tsx"))), true);
  }
}
{
  // NO STATED HEIGHT (census 2026-10-29: 4,903 of 6,208 alpine-kind routes): the forecast's own ground height stands in, so the summit flags can fire.
  const card = readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"));
  eq("with no stated height, the flags, the hour boxes and the 'Read at' line use the forecast's ground height",
    [/highFt: pt\.elevFt != null \? pt\.elevFt : groundFt\(fc\)/.test(card), /const tops = pt\.elevFt != null \? pt\.elevFt : groundFt\(fc\);/.test(card), /const topWhat = pt\.elevFt != null \? uElev\(pt\.elevFt\) : groundFt\(fc\) != null \?[^\n]{0,120}the ground height at the map point"/.test(card) && /"Read at " \+ \(atMid \? midWhere \+ "[^"]*" \+ topWhere : topWhere\)/.test(card)], [true, true, true]);
  /* ...and the DAY'S READOUT moves with the same switch (owner 2026-12-16: "do mid mountain too"): the card's own forecast read
     at the mid waypoint, its day's summary in the grid, a failed or short read SAID (never the summit's figures under a
     mid-mountain label), and the line under it saying the flags, start and hour by hour stay at the top. */
  eq("the day's readout reads at mid-mountain when picked: its own read, its own day, nothing borrowed from the summit, and the flags said to stay at the top",
    [/fetchAlpineForecast\(mid\.lat, mid\.lng, mid\.elevFt\)/.test(card), /const rs = atMid \? midSum : s;/.test(card), /const readout = !rs \? \[\] : \[/.test(card),
      /Couldn’t load the forecast at mid-mountain/.test(card), /The forecast at mid-mountain doesn’t reach this day/.test(card), /"\. The flags, the start and the hour by hour are still read at "/.test(card),
      /<ReadAtSwitch label="Where this day is read" \{\.\.\.atSw\} \/>/.test(card), /<ReadAtSwitch label="Where the models are read" \{\.\.\.at\} \/>/.test(readAppFile(path.join(ROOT, "src", "components", "ForecastModels.tsx")))], [true, true, true, true, true, true, true, true]);
  const fl = run(forecast(() => ({ fl: 9000 })), { kind: "glacier", terrain: {}, highFt: null, legs: LEGS }), flG = run(forecast(() => ({ fl: 9000 })), { kind: "glacier", terrain: {}, highFt: 8000, legs: LEGS });
  eq("...which matters: a freezing level above the top flags only when a top height is known", [has(fl, "fl-above-night"), has(flG, "fl-above-night")], [false, true]);
}
eq("ONE model answering is no comparison: null, never 'they agree'", A.modelSpread(SPD([20, null, null], [30, null, null], [8000, null, null]), "2026-01-15"), null);
eq("...not even with the printed value beside it: one model and the print are no comparison (review 2026-12-02)", A.modelSpread(SPD([20, null, null], [10, null, null], [8000, null, null]), "2026-01-15", null, { high: 20, gust: 60 }), null);
{
  const lows = A.modelSpread(SPD([20, 21, 22], [30, 31, 32], [8000, 8500, null]), "2026-01-15", null, { low: 45 });
  eq("the LOW is not compared: the models' night lows sit 10-20 F apart on most nights (measured 2026-12-02), it would flag every day", lows && lows.over, []);
  const ms = A.spreadOfRows(A.modelDays(SPD([20, 21, 22], [30, 31, 32], [8000, 8500, null]), "2026-01-15"), null);
  eq("...and spreadOfRows(rows, null) compares the models alone, so the table can tell a split from a printed value off them", ms && ms.over, []);
}
eq("...and a day the spread does not cover is null too", A.modelSpread(SPD([20, 30, 65], [30, 32, 31], [8000, 8500, null]), "2026-01-17"), null); // the fixture runs to 01-16's first hour, so the uncovered day is the 17th
{
  // EACH MODEL'S SNOW AT THE CARD'S RATIO (review 2026-12-02: the table said 1.5 in where the card said 4.8 for the same water).
  const t0 = Date.UTC(2026, 0, 15, 8) / 1000, sp = { timezone: "America/Los_Angeles", utc_offset_seconds: -28800, hourly: { time: Array.from({ length: 24 }, (_, i) => t0 + i * 3600) } };
  sp.hourly.snowfall_ecmwf_ifs025 = sp.hourly.time.map((_, i) => (i === 5 ? 1.4 : 0)); sp.hourly.precipitation_ecmwf_ifs025 = sp.hourly.time.map((_, i) => (i === 5 ? 0.2 : 0)); sp.hourly.temperature_2m_ecmwf_ifs025 = sp.hourly.time.map(() => 10);
  const er = A.modelDays(sp, "2026-01-15", ["ecmwf_ifs025"])[0];
  eq("a model's snow in the table is its own snow water (snowfall / 7) at the card's cold-scaled ratio, not Open-Meteo's fixed 7:1", er && Math.round(er.snow * 10) / 10, Math.round(0.2 * 20 * 10) / 10);
}
{
  // WHO SPLIT (review 2026-12-02): models within 3 F of each other and a print 8 F off them is not "the models disagree".
  const offOnly = A.modelSpread(SPD([20, 21, 22], [11, 12, 14], [8000, 8500, 8200]), "2026-01-15", null, { high: 22 });
  const both = A.modelSpread(SPD([20, 21, 22], [10, 20, 30], [8000, 8500, 8200]), "2026-01-15", null, { high: 22 });
  const tOff = A.flagText({ key: "models-disagree", level: "caution", v: offOnly }), tBoth = A.flagText({ key: "models-disagree", level: "caution", v: both });
  eq("a print off models that AGREE says THIS FORECAST sits off them, not that the models disagree; models that split say so",
    [offOnly && offOnly.over, offOnly && offOnly.models.over, /^This forecast has a high of 22° against the models' 11°–14°/.test(tOff), /disagree/.test(tOff), both && both.models.over, /^Forecast models disagree on this day \(highs 10°–30°\)/.test(tBoth)],
    [["high"], [], true, false, ["high"], true]);
}
{
  // A COULOIR IS NOT A FROZEN WATERFALL (audit 2026-12-02): Gannett's SE Couloir "3rd" and Black Ice Couloir "5.6", both in crag-typed areas.
  const crag = { _dbArea: { type: "crag" } };
  eq("an ice route named a couloir, or graded by class or 5.x with no WI grade, is alpine ice; a WI route in a crag area stays waterfall",
    [A.condKind({ ...crag, name: "SE Couloir", discipline: "ice", grade: "3rd" }), A.condKind({ ...crag, name: "Black Ice", discipline: "ice", grade: "5.6" }), A.condKind({ ...crag, name: "Mummy II", discipline: "ice", grade: "WI3" }), A.condKind({ ...crag, name: "Pillar", discipline: "ice", grade: "WI4 5.8" })],
    ["alpineice", "alpineice", "waterfall", "waterfall"]);
  eq("...and an explicit WI grade wins over a couloir name (review 2026-12-02)", A.condKind({ ...crag, name: "Roadside Couloir", discipline: "ice", grade: "WI3" }), "waterfall");
  // AID (owner, 2026-12-02): a big wall -- commitment IV+, 8+ pitches, or on a peak -- gets the alpine-rock flags; other aid the crag score.
  eq("aid: a big wall (commitment VI / 16 pitches / on a peak / 'VI 5.8 A2') reads ALPINE ROCK; a one-pitch C1 and a 6-pitch A3 with no commitment read CRAG",
    [A.aidCard({ discipline: "aid", commitment: "VI", pitches: 3 }), A.aidCard({ discipline: "aid", grade: "5.7 C3", pitches: 16 }), A.aidCard({ ...crag, discipline: "aid", pitches: 2, _dbArea: { areaType: "peak" } }), A.aidCard({ discipline: "aid", grade: "VI 5.8 A2" }),
      A.aidCard({ ...crag, discipline: "aid", grade: "C1", pitches: 1 }), A.aidCard({ discipline: "aid", grade: "A3", pitches: 6 }), A.aidCard({ discipline: "aid", grade: "A2", pitches: 7 }), A.aidCard({ discipline: "trad", pitches: 20 }),
      A.condKind({ discipline: "aid", pitches: 12 }, {}), A.condKind({ discipline: "aid", pitches: 1 }, {})],
    ["alpine", "alpine", "alpine", "alpine", "crag", "crag", "crag", null, "alpinerock", null]);
  // STALE ZONE DATA: a device's zone rules that disagree with the forecast's own offset NOW give way to that offset.
  const nowS = Math.floor(Date.now() / 3600000) * 3600, stale = { timezone: "America/Los_Angeles", utc_offset_seconds: 3 * 3600, hourly: { time: [nowS - 3600, nowS + 7200] } };
  const want = new Date((nowS + 3 * 3600) * 1000);
  eq("...and every clock follows the forecast's own UTC offset when the device's zone rules disagree with it now (Alberta, older zone data)",
    [A.localAt(stale, nowS).hr, A.localAt(stale, nowS).date], [want.getUTCHours(), want.toISOString().slice(0, 10)]);
  // A DAILY ROW KEYED BY THE FORECAST'S OWN OFFSET (audit 2026-12-02: Alberta's permanent UTC-6, older device zone data).
  const mid = Date.UTC(2026, 11, 3, 6) / 1000, ab = { timezone: "America/Edmonton", utc_offset_seconds: -21600, hourly: { time: Array.from({ length: 48 }, (_, i) => mid + i * 3600) }, daily: { time: [mid, mid + 86400], sunrise: [mid + 15 * 3600, mid + 39 * 3600], sunset: [mid + 23 * 3600, mid + 47 * 3600] } };
  const abD = A.localDays(ab).find((d) => d.date === "2026-12-03");
  eq("...and a daily row's sunrise lands on ITS date by the forecast's own offset, not the device's zone rules", abD && abD.sunrise, mid + 15 * 3600);
}
for (const units of ["imperial", "metric"]) {
  A.__set_UNITS(units);
  const t = A.flagText({ key: "models-disagree", level: "caution", v: msB });
  eq(`the disagreement flag words itself in ${units} units`, [/undefined|NaN|null/.test(t), units === "metric" ? /\bft\b|mph|°F/.test(t) : /km\/h| m\b/.test(t)], [false, false]);
}
A.__set_UNITS("imperial");
eq("the card adds that flag only to a day the models disagree on, from a second read that adds NOTHING when it fails", /fetchAlpineSpread\([\s\S]{0,200}function \(\) \{ if \(live\) \{ setSp\(null\); setSpErr\(true\); \} \}/.test(card) && /if \(ms && ms\.over\.length\) r = /.test(card), true);
eq("a start counted back from STORED legs says they are a fit party's times, so a slower party starts earlier", /P\.legsStored \? "\. Times are this route’s published times for a fit party \(Plan tab\), so a slower party should start earlier\."/.test(card), true);
const code = card.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
eq("no provider is named on screen (comments aside)", code.match(/NWAC|avalanche\.org|SNOTEL|NRCS|CAIC|USDA/g), null);

console.log("\n9. SUN AND SHADE — the terrain's shadow on the route's own pins");
{
  const W = (type, lat, lng, elev) => ({ type, lat, lng, elev });
  const pins = A.sunPins({ waypoints: [W("trailhead", 46.85, -121.73, 5400), W("camp", 46.83, -121.73, 8000), W("camp", 46.82, -121.73, 10000), W("base", 46.81, -121.74, 10200), W("summit", 46.85, -121.76, 14400), W("topout", 46.85, -121.76, 14400), W("summit", "", "", null)] });
  eq("the pins are the route's own: summit, base and the HIGHEST camp — never the trailhead, and a top-out beside a summit is not a second top", pins.map((p) => p.key + "@" + p.lat), ["Summit@46.85", "Base@46.81", "Campsite@46.82"]);
  // A summit pin a pixel off the model's top read first sun 80 min late at Colchuck Peak (2026-10-07).
  eq("only the SUMMIT is read at the terrain's high point beside it; a base or camp keeps its own pixel, where a wall beside it is real shade", pins.map((p) => p.key + ":" + p.top), ["Summit:true", "Base:false", "Campsite:false"]);
  const shadeSrc = fs.readFileSync(path.join(ROOT, "lib", "ShadeMap.jsx"), "utf8");
  eq("...and the map snaps exactly those pins", /return px && p\.top && d \? highestNear\(d\.E, grid\.W, grid\.H, px, Math\.round\(SUMMIT_SNAP_M \/ grid\.pxM\)\) : px;/.test(shadeSrc), true);
  eq("a route with no placed pins has none (the map then falls back to the forecast point, said to be the area's)", A.sunPins({ waypoints: [W("summit", null, null, null)] }), []);
  eq("...and the section tells an area pin from the route's own", /place=\{pins\.length \? "climb" : "area"\}/.test(card), true);
  eq("steep-and-sunlit ground is offered only where snow or ice is in play (not on a dry scramble or rock)", /const steep = kind === "glacier" \|\| kind === "alpineice" \|\| kind === "waterfall" \|\| kind === "cragmixed" \|\| hasSnowLegs\(kind, terrain\);/.test(card), true);
  eq("the terrain is centred on the CLIMB (its base, else its top), not the trailhead", /p\.key === "Base"[\s\S]{0,120}p\.key === "Summit" \|\| p\.key === "Topout"/.test(card), true);
  eq("it reads the SELECTED day's sunrise and sunset, and renders under the forecast", /<SunShadeSection route=\{route\} kind=\{kind\} terrain=\{terrain\} pt=\{pt\} fc=\{fc\} day=\{day\}/.test(card) && /day\.sunrise \* 1000, set = day\.sunset \* 1000/.test(card), true);
  // The section reads day.sunrise, so the card's own day objects must CARRY it: they are rebuilt from
  // localDays() with only the fields the card names, and the first draft dropped these two, which
  // rendered the section for nobody while the line above passed.
  eq("...and the card's day objects carry the sunrise and sunset that line reads", /out\.push\(Object\.assign\(\{ date: d\.date, sum: ds, sunrise: d\.sunrise, sunset: d\.sunset, aqi: aq \}/.test(card), true);
  const fcSrc = fs.readFileSync(path.join(ROOT, "lib", "forecast.js"), "utf8");
  eq("...which the alpine forecast fetch asks for", /export function fetchAlpineForecast[\s\S]{0,1200}daily=sunrise,sunset/.test(fcSrc), true);
  const judge = fs.readFileSync(path.join(ROOT, "lib", "alpineConditions.js"), "utf8");
  eq("the judgement module IMPORTS no terrain: the card reads it and hands over plain numbers", /^import[^\n]*(terrainShade|ShadeMap)/m.test(judge), false);
}

console.log("\n10. SUN ON THE FACE — be above each height of the face before the sun first reaches it");
{
  eq("the climb starts early enough to be above 9,000 ft (3/4 of the way, in a 4 h climb) when the sun reaches it", A.sunClimbStart([{ ft: 9000, at: 1e6 }, { ft: 11000, at: 1 }, { ft: 5000, at: 1 }], 6000, 10000, 4), { at: 1e6 - 3 * 3600, ft: 9000, sunAt: 1e6 });
  eq("...and with nothing to read, or no height to climb, nothing binds", [A.sunClimbStart([], 6000, 10000, 4), A.sunClimbStart([{ ft: 9000, at: 1 }], null, 10000, 4), A.sunClimbStart([{ ft: 9000, at: 1 }], 6000, 10000, 0)], [null, null, null]);
  const M = DAY0 + T * 86400, LEGS2 = { up: 6, down: 4, fromCamp: false, floor: false, tech: 4, hike: 2 };
  const SUN = { bands: [{ ft: 9500, at: M + 7 * 3600 }, { ft: 8000, at: M + 9 * 3600 }], fromFt: 5000, topFt: 10000 };
  const frozen = forecast(() => ({ fl: 5000 })), LEGS3 = Object.assign({}, LEGS2, { down: 1 });
  // A warm day (the freezing level passes 10,000 ft at 11:00) and snow read high (9,800 ft softens at
  // 11:00, so the snow start is 11:00 - 7 h = 04:00): the sun on the face comes first.
  const gs = run(forecast(thaw), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 9800, legs: LEGS3, sun: SUN });
  eq("glacier on a warm day: the SUN decides — above 9,500 ft by 07:00 is a 4 h climb from 01:24 after the 2 h walk in", gs.start && [Math.round(clock(gs.start.at) * 10) / 10, gs.start.why, gs.start.sun.ft], [1.4, "sun", 9500]);
  const gc = run(frozen, { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS2, sun: SUN });
  eq("...but on a day the air at those heights never thaws, the sun sets NO deadline, and says why (the start left is the noon practice one)", [gc.sun, gc.sunCold, gc.start && gc.start.why, gc.start && gc.start.forecast], [null, true, "snow-noon", null]);
  const ga = run(forecast(thaw), { kind: "alpineice", terrain: { snow: "yes" }, highFt: 10000, snowFt: 9800, legs: LEGS3, sun: SUN });
  eq("...and alpine ice the same", ga.start && ga.start.why, "sun");
  const gsn = run(forecast(thaw), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS2, sun: SUN });
  eq("when the SNOW deadline is earlier it decides, and the sun's reading is still handed back to be shown", [gsn.start && gsn.start.why, gsn.sun && gsn.sun.ft], ["snow", 9500]);
  const rk = run(frozen, { kind: "alpinerock", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS2, sun: SUN });
  eq("alpine rock never counts the sun (it dries and warms rock)", [rk.sun, rk.start && rk.start.why], [null, null]);
  const nf = run(forecast(() => ({ fl: 9000 })), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: LEGS2, sun: SUN });
  eq("after a night that never froze there is NO sun deadline: nothing was frozen in place to begin with", [has(nf, "no-refreeze"), nf.sun], [true, null]);
  const cp = run(forecast(thaw), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 9800, legs: { up: 4, down: 3, fromCamp: true, floor: false, tech: 4, hike: 0 }, sun: { bands: [{ ft: 9500, at: M + 7 * 3600 }], fromFt: 8000, topFt: 10000 } });
  eq("from camp, the whole summit leg is the climb and nothing is added for a walk in", cp.start && [Math.round(clock(cp.start.at) * 100) / 100, cp.start.why], [4, "sun"]);
  const fl = run(frozen, { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: { up: 6, down: 4, fromCamp: false, floor: true, tech: 4, hike: 2 }, sun: SUN });
  eq("a Planner estimate that is only a floor still gives no start at all", fl.start, null);

  const Wp = (type, lat, lng, elev) => ({ type, lat, lng, elev });
  const route = (aspect, wps) => ({ aspect, waypoints: wps });
  const f1 = A.sunFace(route("NE", [Wp("trailhead", null, null, 3400), Wp("summit", 47.48, -120.85, 8705)]), "glacier", { campFt: null }, false);
  eq("the face is read from the summit pin and a one-direction aspect, from the trailhead's height", f1 && [f1.deg, f1.fromFt, f1.top.key, f1.ctr.key], [45, 3400, "Summit", "Summit"]);
  eq("...from the highest camp on a multi-day push, its height read even when the pin isn't placed", A.sunFace(route("N", [Wp("camp", null, null, 5000), Wp("camp", 47.49, -120.83, 5570), Wp("summit", 47.48, -120.85, 8705)]), "alpineice", {}, true).fromFt, 5570);
  eq("...and with no camp height, from the trailhead's — lower, so the start errs EARLY", A.sunFace(route("N", [Wp("trailhead", null, null, 3400), Wp("summit", 47.48, -120.85, 8705)]), "alpineice", {}, true).fromFt, 3400);
  eq("an aspect that isn't one direction, a missing summit pin or a missing start height is NAMED, not guessed", [A.sunFace(route("varies", [Wp("trailhead", null, null, 3400), Wp("summit", 47.48, -120.85, 1)]), "glacier", {}, false), A.sunFace(route("NE", [Wp("trailhead", null, null, 3400)]), "glacier", {}, false), A.sunFace(route("NE", [Wp("summit", 47.48, -120.85, 1)]), "glacier", {}, true)], [{ missing: "aspect" }, { missing: "summit" }, { missing: "from" }]);
  const nm = (name) => A.sunFace(Object.assign(route("N", [Wp("trailhead", null, null, 3400), Wp("summit", 47.48, -120.85, 8705)]), { name }), "glacier", {}, false);
  eq("a RIDGE route gets no sun deadline (what sheds off a flank falls away from the crest), but a face, couloir or glacier named beside a ridge does", ["Liberty Ridge", "North Face of the Northwest Ridge", "Southwest Ridge / McAllister Glacier", "Northeast Couloir", "Standard Route"].map((n) => nm(n).missing || "face"), ["ridge", "face", "face", "face", "face"]);
  eq("...and the card says so", /ridge: "it climbs a ridge, and what sheds off either side falls away from the crest"/.test(card), true);
  eq("...and rock, scrambles and waterfall ice get no face at all", ["alpinerock", "scramble", "waterfall"].map((kk) => A.sunFace(route("NE", [Wp("trailhead", null, null, 1), Wp("summit", 1, 1, 2)]), kk, {}, false)), [null, null, null]);

  eq("the card hands the day's face reading to the judgement, and only a COMPUTED one", /sun: fs && fs\.bands \? fs : null/.test(card), true);
  eq("a start the sun decided says so, with the height and the hour", /day\.start\.why === "sun" \?[^\n]*" and be above " \+ uElev\(Math\.ceil\(day\.start\.sun\.ft \/ 50\) \* 50\) \+ " by "[^\n]*when the sun reaches steep ground that sheds onto the line above that height/.test(card), true);
  eq("...and says the line is the fall line from the summit, not a traced route, and reads one flank on a ridge", /The line is the fall line down the " \+ faceDir \+ " side from the summit, not a traced route — on a ridge it reads one flank\./.test(card), true);
  eq("the model's limits are said beside it — no lag counted, shade isn't frozen, cornices, seracs, narrow walls", /no lag is counted/.test(card) && /shade isn’t proof the snow is frozen/.test(card) && /misses cornices, seracs and narrow walls/.test(card), true);
  eq("...and on a glacier REVIEWED as glacier travel, that no timing reduces serac fall", /kind === "glacier" && bridges === "yes" \? " No timing reduces serac fall\." : ""/.test(card), true);
  eq("a night that never froze says the sun gives no deadline", /The sun gives no deadline today: with nothing frozen overnight/.test(card), true);
  eq("...and so does a day too cold for the sun to matter", /day\.sunCold \? "The sun reaches steep ground shedding onto the line, but the air there stays below freezing all day/.test(card), true);
  eq("what the start could not read is said, every time (no aspect, no summit pin, no start height, no terrain)", /This start doesn’t count in sun on the face: /.test(card) && /Couldn’t load the terrain, so this start doesn’t count in sun on the face\./.test(card), true);
  eq("...in the start box itself (after the route's own usual start, when it has one)", /\{startEl\}\{pubStart \?[^\n]*?: null\}\{sunEl\}/.test(card), true);
}

console.log("\n11. WHOLE-DAY ROWS — one published total counts back where the kind allows it, and says the split is assumed");
{
  const r2 = (x) => Math.round(x * 1e6) / 1e6, WL = A.wholeDayLegs;
  const sc = WL(10, "scramble");
  eq("a scramble's whole-day 10 h is 8 h up + 2 h down (the way up is wholeDayUpShare of it)", [r2(sc.up), r2(sc.down), sc.total, A.LIMITS.wholeDayUpShare], [8, 2, 10, 0.8]);
  eq("...and so is alpine rock: neither has a sun deadline that needs the walk in and the climb apart", r2(WL(10, "alpinerock").up), 8);
  eq("a glacier, alpine ice, waterfall ice and crag mixed get NO whole-day legs (their sun deadline needs the split, or they have no start)", ["glacier", "alpineice", "waterfall", "cragmixed", null].map((kk) => WL(10, kk)), [null, null, null, null, null]);
  eq("a total that is not a positive number gives none: 0, -1, null, undefined, a string, NaN", [0, -1, null, undefined, "10", NaN].map((x) => WL(x, "scramble")), [null, null, null, null, null, null]);
  const wdL = { up: sc.up, down: sc.down, fromCamp: false, floor: false, tech: sc.up, hike: 0, wholeDay: sc.total };
  const wst = run(forecast((d, h) => (d === T && h === 14 ? { code: 95 } : {})), { kind: "scramble", terrain: { snow: "no" }, highFt: 8000, snowFt: null, legs: wdL });
  eq("a thunder day on a 10 h scramble: off the summit by NOON, 8 h up -> start 04:00", wst.start && [clock(wst.start.at), wst.start.why], [4, "storm-summit"]);
  const wsn = run(forecast(thaw), { kind: "scramble", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: wdL });
  eq("a snowy 10 h scramble: back down by the softening hour with the WHOLE 10 h (up + down = the total) -> 23:00 the night before", wsn.start && [r2(clock(wsn.start.at)), wsn.start.why], [-1, "snow"]);
  eq("a whole-day row on a glacier still gets NO start (floor), as before", run(forecast(thaw), { kind: "glacier", terrain: { snow: "yes" }, highFt: 10000, snowFt: 7000, legs: { up: 10, down: 0, fromCamp: false, floor: true } }).start, null);
  const pt = A.planTimes({ timing: { totalHrs: 10, recommendedStart: "4:00 AM from the trailhead" }, pitches: 0 });
  eq("the Planner reads a total-only timing as a whole day and its techH IS that total (the number the card splits)", [pt.publishedIsWholeDay, pt.techH], [true, 10]);
  const pk = A.planTimes({ timing: { totalHrs: 10, approachTimeHrs: 3, summitTimeHrs: 4, descentTimeHrs: 3 }, pitches: 0 });
  eq("...and a row with legs is NOT a whole day: it keeps its own legs", pk.publishedIsWholeDay, false);
  eq("the card counts a whole-day row back only on a single day and only where wholeDayLegs allows", /const wd = P\.publishedIsWholeDay && !fromCamp \? wholeDayLegs\(P\.techH, kind\) : null;/.test(card), true);
  eq("...every other whole-day row keeps the floor (no start)", /floor: P\.legsFloor \|\| P\.publishedIsWholeDay/.test(card), true);
  eq("...and says WHY: a whole-day figure is not 'only a minimum'", /P\.publishedIsWholeDay\s*\? \(fromCamp \? "No start time: this climb’s published time is one figure for the whole trip[^"]*"\s*: "No start time: this climb’s published time is one whole-day figure, with no split between the walk in and the climb/.test(card), true);
  eq("...while a row that really is a minimum still says so", /: "No start time: the Plan tab’s estimate for this climb is only a minimum/.test(card), true);
  eq("a start counted back from a whole-day total says the split is ASSUMED, and that it errs early", /legs\.wholeDay \? "\. The route publishes one whole-day time \(" \+ hrs\(legs\.wholeDay\) \+ "\) with no split, so the way up is counted as " \+ Math\.round\(LIMITS\.wholeDayUpShare \* 100\) \+ "% of it: a rule of thumb that errs early\./.test(card), true);
  eq("...and does not print a way-up time the route never published ('(8 h up)')", /\(legs\.wholeDay \? "" : " \(" \+ hrs\(legs\.up\) \+ " up\)"\)/.test(card), true);
}

/* ── 12. HOUR BY HOUR: every box names its OWN period, and the day's gust is one number everywhere ──
   Open-Meteo stamps hour T and means the reading AT T for temperature, wind and the freezing level, but
   the sum/probability/maximum of the hour BEFORE T for rain, snow, chance of precipitation and gusts
   (open-meteo.com/en/docs, 2026-10-08). One shared label would be wrong for half the boxes beside it.
   And the top "Gusts" tile counted DAYLIGHT hours while the summit forecast below it counted all 24
   (Rainier, live, 2026-10-08: 4 vs 13 mph and 17.7 vs 25.1 on two of seven days), so the owner saw two
   numbers for one thing. */
console.log("\n12. HOUR BY HOUR — each box names its own period; the day's gust is stated once, with its window");
{
  const card = readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"));
  const tiles = fs.readFileSync(path.join(ROOT, "lib", "HourTiles.jsx"), "utf8");
  const day = { hours: [0, 1, 2] }, fc = { utc_offset_seconds: 0, hourly: { time: [0, 3600, 7200], temperature_2m: [30, 40, 50], freezing_level_height: [9000, 9000, 9000], wind_gusts_10m: [10, 50, 20], is_day: [1, 0, 1], snowfall: [0, 0, 0], precipitation: [0, 0, 0] } };
  const sm = A.daySummary(fc, day);
  eq("the day's gust counts EVERY hour of the day (the summit forecast's own window): 50, the night hour included", sm.gust, 50);
  eq("...and the daylight maximum is kept beside it, so the card can state both: 20", sm.gustDay, 20);
  eq("the top tile says which window it is and prints the daylight figure under it", /\["Gusts, any hour", rs\.gust != null \? uWind\(rs\.gust\) : "—", rs\.gust != null && rs\.gustDay != null \? "daylight hours: " \+ uWind\(rs\.gustDay\) : null\]/.test(card), true);
  eq("the wind FLAG names the window it is judged on: midnight to sunset on a peak, daylight in a valley", /case "wind": \{ const when = v\.fromNow \? " from now to sunset" : v\.dark \? " between midnight and sunset" : " in daylight"; return v\.aloft \? "Wind at " \+ \(v\.atPoint \? "the map point's" : "the summit's"\) \+ " height to " \+ uWind\(v\.gust\) \+ when : \(v\.atPoint \? "Gusts at the map point to " : v\.dark \? "Summit gusts to " : "Gusts to "\) \+ uWind\(v\.gust\) \+ when; \}/.test(card + FLAG_WORDS), true);
  // ROUND 6 (2026-12-02): a route with NO stored height is read at the map point, and every flag that would name the
  // summit says so instead -- the wind, the wind chill, new snow and the freezing level above it.
  {
    const w = function (key, v) { return A.flagText({ key: key, v: v }); };
    eq("with no stored height the flags name the MAP POINT, not a summit (wind, wind chill, new snow, freezing level)",
      [w("wind", { gust: 60, dark: true, atPoint: true }), w("wind-chill", { chill: -30, aloft: true, atPoint: true }), w("new-snow", { inch: 8, atPoint: true }), w("fl-above", { above: 3000, atPoint: true })].every(function (t) { return /map point/.test(t) && !/summit/.test(t); }), true);
    eq("...and a valley kind's gust names no summit", /summit/i.test(w("wind", { gust: 50, dark: false })), false);
  }
  eq("the hour boxes for gusts and rain/snow carry the hour BEFORE the stamp (spanEnding)", /label="Gusts" when=\{spanEnding\(hr\)\}/.test(card) && /when=\{spanEnding\(hr\)\} value=\{sn != null && sn >= 0\.05/.test(card), true);
  eq("...and temperature, wind and the freezing level carry the reading AT the stamp", /label="Temperature" when=\{"at " \+ clockHr\(hr\)\}/.test(card) && /label="Wind" when=\{"at " \+ clockHr\(hr\)\}/.test(card) && /label="Freezing level" when=\{"at " \+ clockHr\(hr\)\}/.test(card), true);
  eq("the hour before 1 PM is '12–1 PM', and across noon and midnight it names both halves", /11 AM–12 PM/.test(tiles) && /11 PM–12 AM/.test(tiles), true);
  eq("no hour is ever labelled safe", !/label="[^"]*[Ss]afe/.test(card), true);
  eq("the section is mounted for the SELECTED day (keyed, so a new day resets the hour)", /<HourByHour key=\{day\.date\} fc=\{fc\} day=\{day\}/.test(card), true);
  eq("the alpine forecast fetch asks for the wind direction the hour box prints", /export function fetchAlpineForecast[\s\S]{0,900}wind_direction_10m/.test(fs.readFileSync(path.join(ROOT, "lib", "forecast.js"), "utf8")), true);
}

/* ── 13. SMOKE AND AIR QUALITY — the alpine card read none; a smoke day must flag, an unread day must not claim ──
   US AQI bands are the EPA's (101-150 sensitive groups, 151+ everyone). Open-Meteo's US AQI averages PM over
   the PRECEDING 24 h and the grid is ~45 km (11 km in Europe): a number for the area, never for the route. */
console.log("\n13. SMOKE AND AIR QUALITY — flagged on the EPA's bands, never read as clean when it was not read");
{
  const card = readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"));
  const off = -25200, base = Date.UTC(2026, 9, 8, 7, 0, 0) / 1000; // 00:00 local on 2026-10-08 at UTC-7
  const air = (aqis) => ({ utc_offset_seconds: off, hourly: { time: aqis.map((_, i) => base + i * 3600), us_aqi: aqis, pm2_5: aqis.map((a) => a / 3) } });
  const day1 = Array(24).fill(40), day2 = Array(24).fill(60);
  day1[15] = 160; day2[3] = 120;
  const a = air(day1.concat(day2));
  eq("the worst hour of the LOCAL day is found (160 at 3 PM), not the other day's 120", A.airDay(a, "2026-10-08").max, 160);
  eq("...and the next local day reads its own worst (120)", A.airDay(a, "2026-10-09").max, 120);
  eq("a day the forecast does not reach is NULL, not 0 and not 'good'", A.airDay(a, "2026-10-12"), null);
  eq("no series at all is NULL", A.airDay(null, "2026-10-08") === null && A.airDay({ hourly: {} }, "2026-10-08") === null, true);
  eq("AQI 100 flags nothing (the EPA's 'moderate' band)", A.smokeFlag({ max: 100, at: 0, pm: 9 }), null);
  eq("AQI 101-150 is a CAUTION", A.smokeFlag({ max: 120, at: 0, pm: 40 }).level, "caution");
  eq("AQI above 150 is a WARNING", A.smokeFlag({ max: 160, at: 0, pm: 60 }).level, "warn");
  eq("an unread day gets NO flag (no claim either way)", A.smokeFlag(null), null);
  eq("the EPA's word for 101-150 and 151-200", [A.aqiWord(120), A.aqiWord(160)], ["Unhealthy for sensitive groups", "Unhealthy"]);
  eq("the flag says it is the AREA's forecast and what it cannot see", /smoke aloft or pooled in a valley is not seen/.test(card + FLAG_WORDS), true);
  eq("a failed air read says smoke is NOT MEASURED and is not a clean-air reading, with a retry", /Couldn’t load air quality, so smoke is not measured\. This is not a clean-air reading\." onRetry=\{onRetry\}/.test(card), true);
  eq("a day beyond the forecast says smoke is not measured for it", /does not reach this day[^"]*so smoke is not measured for it/.test(card), true);
  eq("the smoke flag joins the day's flags (and so the day chips' dots)", /if \(sf\) r = Object\.assign\(\{\}, r, \{ flags: r\.flags\.concat\(\[sf\]\) \}\);/.test(card), true);
}

/* ── 14. WEATHER ALERTS — the alpine card had none; an alert must land on the right day, and "none" must never be claimed unread ──
   Shapes below are the live response (api.weather.gov/alerts/active, 2026-10-08): a Blowing Dust Advisory had
   expires 07:15 and ends 19:00 the next day -- the MESSAGE expires hours before the EVENT ends, because it is
   due to be reissued. Reading `expires` would drop a live alert hours early. */
console.log("\n14. WEATHER ALERTS — each on the right local day, by its event window; unread is never 'none'");
{
  const card = readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"));
  const fcSrc2 = fs.readFileSync(path.join(ROOT, "lib", "forecast.js"), "utf8");
  const feat = (event, severity, onset, ends, expires, description) => ({ id: "urn:" + event, properties: { event, severity, urgency: "Expected", certainty: "Likely", onset, effective: onset, ends, expires, description } });
  const json = { features: [
    feat("Blowing Dust Advisory", "Moderate", "2026-10-09T12:00:00-07:00", "2026-10-09T19:00:00-07:00", "2026-10-09T07:15:00-07:00", "* WHAT...Patchy blowing dust expected, with\nvisibility dropping to one-quarter mile.\nWinds 15 to 25 mph.\n\n* WHERE...Coulee City"),
    feat("High Wind Warning", "Severe", "2026-10-08T15:00:00-07:00", "2026-10-09T05:00:00-07:00", "2026-10-09T05:00:00-07:00", null),
  ] };
  const al = A.normAlerts(json), off = -25200;
  eq("both alerts are read, and the WHAT line is kept whole across its line breaks, in the issuer's words", al[0].what, "Patchy blowing dust expected, with visibility dropping to one-quarter mile. Winds 15 to 25 mph.");
  eq("an alert with no description has no WHAT (nothing invented)", al[1].what, null);
  eq("the event window ends at `ends`, NOT at the earlier message `expires` (19:00 local, not 07:15)", al[0].end, Date.parse("2026-10-09T19:00:00-07:00"));
  eq("a day the event touches lists it: the dust advisory on 10-09", A.alertsForDay(al, "2026-10-09", off).map((a) => a.event).includes("Blowing Dust Advisory"), true);
  eq("...and a day it does not touch does not: 10-08 has only the wind warning", A.alertsForDay(al, "2026-10-08", off).map((a) => a.event), ["High Wind Warning"]);
  eq("the 07:15 expiry would have missed an afternoon query on 10-09 -- the event window does not", A.alertsForDay(al, "2026-10-09", off).length, 2);
  eq("most severe first", A.alertsForDay(al, "2026-10-09", off)[0].event, "High Wind Warning");
  eq("Severe is a WARNING; Moderate is a CAUTION; Minor and Unknown are cautions", [A.alertLevel({ severity: "Extreme" }), A.alertLevel({ severity: "Severe" }), A.alertLevel({ severity: "Moderate" }), A.alertLevel({ severity: "Minor" }), A.alertLevel({ severity: "Unknown" })], ["warn", "warn", "caution", "caution", "caution"]);
  eq("no alerts and no response are both []", [A.normAlerts({ features: [] }).length, A.normAlerts(null).length], [0, 0]);
  eq("outside the US the fetch resolves {outside:true} (HTTP 400), which the card words as NOT CHECKED", /r\.status === 400\) return \{ outside: true \}/.test(fcSrc2) && /Weather alerts are only checked for places in the United States\. Nothing was checked for this route\./.test(card), true);
  eq("a failed read is 'not measured' with a retry, never 'none'", /Couldn’t load weather alerts, so they are not measured\. This is not a report of none\./.test(card), true);
  eq("a quiet day says none is NOT an all-clear and that an alert covers a zone, not the route", /No alert is not an all-clear/.test(card) && /Alerts cover a whole zone, not just this route/.test(card), true);
  eq("the alerts are cached for minutes, not the session (they are issued and cancelled within the hour)", /ALERT_TTL = 10 \* 60 \* 1000/.test(card), true);
  eq("each alert joins the day's flags, so the day chips show it", /key: "alert", level: alertLevel\(a\)/.test(card), true);
  eq("the card prints the alert's own prose verbatim and says so, in the units issued", /"As issued: " \+ a\.what/.test(card), true);
}

/* ── 15. FOG, SNOWFALL, SNOW LEVEL, STREAM FLOW, REPORT FRESHNESS — each states what it is and what it cannot see ──
   Thresholds are PUBLISHED where they exist (fog = visibility under 1 km; NWS "measurable" snow = 0.1 in; snow
   accumulates 500-1500 ft below the 0 C line) and stated as ours where they do not (steady = under 10% in 3 h).
   Shapes are the live responses (waterservices.usgs.gov, 2026-10-08). */
console.log("\n15. FOG, SNOWFALL, SNOW LEVEL, STREAM FLOW, REPORT FRESHNESS — published cuts, stated limits, nothing read as zero");
{
  const card = readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"));
  const ST = await import(pathToFileURL(path.join(ROOT, "lib", "streams.js")).href);
  const off = 0, t0 = Date.UTC(2026, 9, 1) / 1000;
  const mk = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  /* VISIBILITY ARRIVES IN FEET. The card asks for precipitation_unit=inch, and Open-Meteo then sends every length in
     feet -- visibility included (hourly_units.visibility "ft", live 2026-10-14). The first fixture fed metres with no
     unit, the same assumption as the code, so it passed while a 3,000 ft (914 m) fog hour read as 3 km and never
     flagged. This one is shaped like the live response and goes through the fetch's own conversion. */
  const fcFt = { utc_offset_seconds: off, hourly_units: { visibility: "ft" }, hourly: { time: mk(24 * 8, (i) => t0 + i * 3600), snowfall: mk(24 * 8, (i) => (i === 24 * 2 + 5 ? 0.3 : i === 24 * 6 + 3 ? 0.04 : 0)), precipitation: mk(24 * 8, (i) => (i >= 24 * 7 + 2 && i < 24 * 7 + 5 ? 0.05 : 0)), freezing_level_height: mk(24 * 8, () => 8000), is_day: mk(24 * 8, (i) => (i % 24 >= 7 && i % 24 < 18 ? 1 : 0)), visibility: mk(24 * 8, (i) => (i === 24 * 7 + 9 ? 1312 : i === 24 * 7 + 10 ? 3000 : i === 24 * 7 + 3 ? 328 : 65617)) } };
  const fc = A.visibilityInMetres(fcFt);
  const days = A.localDays(fc), nowS = t0 + 24 * 7 * 3600 + 12 * 3600;
  const sh = A.snowHistory(fc, "2026-10-08", nowS);
  eq("the last MEASURABLE snow day is Oct 3 (0.3 in), not Oct 7's 0.04 in trace", [sh.lastDate, sh.daysAgo, Math.round(sh.lastIn * 10) / 10], ["2026-10-03", 5, 0.3]);
  eq("a trace (<0.1 in/day) does not count", A.snowHistory({ utc_offset_seconds: 0, hourly: { time: fc.hourly.time, snowfall: fc.hourly.snowfall.map((v) => (v === 0.3 ? 0.04 : v)) } }, "2026-10-08", nowS).none, true);
  eq("no snowfall series at all is NULL, not 'none'", A.snowHistory({ utc_offset_seconds: 0, hourly: { time: fc.hourly.time } }, "2026-10-08", nowS), null);
  const sl = A.snowLevel(fc, days[7]);
  eq("snow level = the freezing level over the WET hours less 1500 and 500 ft (8000 -> 6500 to 7500)", [sl.snowLo, sl.snowHi, sl.wetHours], [6500, 7500, 3]);
  eq("a dry day has NO snow level (null), never a number", A.snowLevel(fc, days[3]), null);
  const fg = A.fogHours(fc, days[7]);
  eq("visibility in FEET is converted to metres by the response's own unit: 1,312 ft is 400 m, and the unit now says m", [Math.round(fc.hourly.visibility[24 * 7 + 9]), fc.hourly_units.visibility], [400, "m"]);
  eq("fog counts DAYLIGHT hours under 1 km only: 2 (9 AM at 1,312 ft and 10 AM at 3,000 ft -- 914 m, which read as 3 km unconverted), not the 3 AM one", [fg.hours, fg.first], [2, t0 + (24 * 7 + 9) * 3600]);
  eq("...and converting twice does nothing (the unit is metres after the first)", Math.round(A.visibilityInMetres(fc).hourly.visibility[24 * 7 + 9]), 400);
  eq("a visibility series in a unit the response does not state is DROPPED (not measured), never read as metres", (() => { const j = { hourly: { time: [0], visibility: [3000] } }; A.visibilityInMetres(j); return j.hourly.visibility; })(), undefined);
  eq("...and metres pass through untouched", A.visibilityInMetres({ hourly_units: { visibility: "m" }, hourly: { time: [0], visibility: [3000] } }).hourly.visibility, [3000]);
  eq("the alpine forecast fetch converts its visibility before anything reads it", /export function fetchAlpineForecast[\s\S]{0,4500}return visibilityInMetres\(j\);/.test(fs.readFileSync(path.join(ROOT, "lib", "forecast.js"), "utf8")), true);
  eq("a clear day has no fog hours (null)", A.fogHours(fc, days[3]), null);
  const iv = (vals, q) => ({ value: { timeSeries: [{ variable: { variableCode: [{ value: "00060" }], noDataValue: -999999 }, sourceInfo: { siteName: "TEST RIVER" }, values: [{ value: vals.map((v, i) => ({ value: String(v), qualifiers: q || ["P"], dateTime: new Date(Date.UTC(2026, 9, 7, 23, 0) + i * 3 * 3600e3).toISOString().replace("Z", "").slice(0, 19) + ".000-07:00" })) }] }] } });
  const f = ST.flowReading(iv([100, 100, 110, 130, 200]));
  eq("the trend is read over 3 h against the 10% line: 130 -> 200 is rising", [f.trend, Math.round(f.pct)], ["rising", 54]);
  eq("under 10% reads steady", ST.flowReading(iv([100, 100, 105])).trend, "steady");
  // STAGE is a height above the gauge's own datum: a percent of it means nothing (0.3 ft is 15% of 2 ft and 1.5% of 20 ft).
  const ivStage = (vals) => { const j = iv(vals); j.value.timeSeries[0].variable.variableCode[0].value = "00065"; return j; };
  eq("a WATER LEVEL's trend is read in feet, not percent: +0.3 ft in 3 h on a 20 ft stage is rising (1.5% would have read steady)", [ST.flowReading(ivStage([20, 20.3])).trend, ST.flowReading(ivStage([20, 20.3])).pct], ["rising", null]);
  eq("...and under " + ST.STEADY_STAGE_FT + " ft reads steady however low the stage (0.05 ft on a 0.5 ft stage is 10%)", ST.flowReading(ivStage([0.5, 0.55])).trend, "steady");
  eq("...with the change itself carried for the card to print", Math.round(ST.flowReading(ivStage([20, 20.3])).delta * 100) / 100, 0.3);
  eq("the card prints a stage change in length units with its own steady line, and a discharge change in percent", /f\.kind === "stage" \? \(f\.delta != null \? sgn\(f\.delta\) \+ flowText\(Math\.abs\(f\.delta\), "stage"\)/.test(card) && /"% \(under " \+ STEADY_PCT \+ "% reads steady\)"/.test(card), true);
  eq("a 'now' reading more than 2 h old says how old it is", /when=\{"at " \+ f\.now\.clock \+ \(ageH != null && ageH > 2 \? " \(" \+ Math\.round\(ageH\) \+ " h ago\)" : ""\)\}/.test(card), true);
  eq("gauge names read as people say them: abbreviations spelled out, the state code kept in capitals", [ST.gaugeName("SAUK R AB WHITECHUCK R NR DARRINGTON, WA"), ST.gaugeName("NF NOOKSACK R BL CASCADE CR NR GLACIER, WA"), ST.gaugeName("THUNDER CREEK NEAR NEWHALEM, WA")], ["Sauk River above Whitechuck River near Darrington, WA", "North Fork Nooksack River below Cascade Creek near Glacier, WA", "Thunder Creek near Newhalem, WA"]);
  eq("...and the card prints that name, not a bare title case ('Nr Darrington, Wa')", /gaugeName\(st\.g\.name\) \+ " · "/.test(card) && !/titleCase/.test(card), true);
  eq("the high and low of the 24 h are the series' own", [f.hi.v, f.lo.v], [200, 100]);
  eq("the no-data sentinel (-999999) is not a reading, and an all-sentinel series is NULL, never 0", ST.flowReading(iv([-999999, -999999])), null);
  eq("an ice-affected reading is flagged in plain words (and the card then shows no number)", ST.flowReading(iv([100, 120], ["Ice"])).flags, ["ice-affected"]);
  eq("a provisional reading says so", f.provisional, true);
  eq("times are the GAUGE's own local clock from its stamp, not the viewer's zone", ST.clockOfStamp("2026-10-08T16:00:00.000-07:00"), "4:00 PM");
  eq("no series is NULL", ST.flowReading({ value: { timeSeries: [] } }), null);
  const rdb = "# c\nagency_cd\tsite_no\tstation_nm\tdec_lat_va\tdec_long_va\n5s\t15s\t50s\t16s\t16s\nUSGS\t111\tNEAR RIVER\t46.75\t-122.08\nUSGS\t222\tFAR CREEK\t47.50\t-121.0\n";
  const sites = ST.parseSites(rdb);
  eq("the site list parses past the comments and the width row", sites.map((x) => x.no), ["111", "222"]);
  eq("the nearest gauge is returned only within the limit: 25 km finds 111, 3 km finds nothing", [ST.nearestGauge(sites, 46.78, -122.0, 25).no, ST.nearestGauge(sites, 46.78, -122.0, 3)], ["111", null]);
  eq("an empty site list (the service answers 404 for no gauges) is []", ST.parseSites("").length, 0);
  eq("a card with no gauge says streams are NOT MEASURED and that this is not a report that streams are low", /so stream flow is not measured here\. This is not a report that streams are low\./.test(card), true);
  eq("a failed gauge read is 'not measured' with a retry", /Couldn’t load stream gauges, so stream flow is not measured\./.test(card), true);
  eq("the card states that a gauge is not the crossing, the depth-times-speed range, and early crossing", /different stream from the one you cross/.test(card) && /depth times speed/.test(card) && /cross early/.test(card), true);
  eq("a flagged gauge reading shows NO number", /so no number is shown/.test(card), true);
  eq("no provider is named in the new sections (the gauge's agency never prints)", ["SnowfallSection", "StreamsSection", "AlertsSection"].map((n) => {
    const code = blankComments(fs.readFileSync(path.join(ROOT, "src", "components", n + ".tsx"), "utf8"));
    return code.includes("function " + n) ? (/USGS|Open-Meteo|NWS|SNOTEL/.exec(code) || ["none"])[0] : "ANCHOR LOST";
  }), ["none", "none", "none"]);
  eq("fog is a CAUTION that says the model is unchecked in mountains and no fog hour is not a clear day", /whose accuracy in the mountains is unchecked; no fog hour is not a clear day/.test(card + FLAG_WORDS), true);
  eq("the snow section hands snowLevel the RAW local day (it has `hours`); the card's per-day summary has none and crashed the route page", /const raw = localDays\(fc\)\.find\(function \(d\) \{ return d\.date === day\.date; \}\);[\s\S]{0,120}lvl = raw \? snowLevel\(fc, raw\) : null/.test(card), true);
  eq("...and snowLevel on a day shape WITHOUT hours would throw, which is why it must not be handed one", (() => { try { A.snowLevel(fc, { date: "2026-10-08" }); return false; } catch (e) { return true; } })(), true);
  eq("the snow section says the history is modelled, flags nothing, and that stability depends on the layers beneath", /not measured on the route/.test(card) && /depends on the layers beneath it/.test(card), true);
  // Built in THIS machine's local time, as the card reads today's date from the device: the assertions hold in any zone.
  const now = new Date(2026, 9, 8, 18).getTime();
  const rfr = A.reportFreshness([{ date: "2026-10-03" }, { date: "2026-09-01T10:00" }, { date: "2026-10-07" }, { date: null }, {}], now);
  eq("report freshness: the newest is Oct 7 (1 day ago), 2 of the 3 dated reports are within 14 days", [rfr.daysAgo, rfr.last14, rfr.total], [1, 2, 3]);
  eq("...counted between CALENDAR dates: a report dated today is 'today' at 11:30 PM (it read 'yesterday' from 5 PM in the Pacific), and yesterday's is 1 just after midnight", [A.reportFreshness([{ date: "2026-10-08" }], new Date(2026, 9, 8, 23, 30).getTime()).daysAgo, A.reportFreshness([{ date: "2026-10-07" }], new Date(2026, 9, 8, 0, 15).getTime()).daysAgo], [0, 1]);
  eq("no dated report is NULL (the card then says none is on file), never 'today'", [A.reportFreshness([], now), A.reportFreshness([{ date: null }], now)], [null, null]);
  eq("report freshness with none on file says nothing recent is known, and a failed read is not 'none'", /so nothing recent is known about its conditions/.test(card) && /This is not a report that there are none\./.test(card), true);
}

/* ── 16. TEMPERATURE GAPS — a number is for ONE height, and the screen says whose ──
   Measured 2026-10-14: the NWS grid cell under a summit sits 150-850 m below it (Rainier: cell 3,890 m, pin 4,392 m),
   so its raw temperatures read up to 9 F warmer than the height-adjusted series beside them. The panel lapse-shifts
   them (6.5 C/km, the standard atmosphere) and says so. Open-Meteo against five SNOTEL stations (4,900-11,310 ft,
   121 hours each): bias -3.7 to +1.9 F, typical hourly error 3.3-4.8 F, so no summit-cold bias exists to correct. */
console.log("\n16. TEMPERATURE GAPS — shifted to the pin's height, stated, unknown heights never guessed");
{
  const card = readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"));
  // stitched: the weather panel lives in WeatherPanel.tsx since PR58
  const rd = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
  const cell = { properties: { elevation: { unitCode: "wmoUnit:m", value: 3889.8576 } } };
  const up = A.nwsHeightShiftF(cell, 14411);
  eq("a summit 1,650 ft above its cell reads colder: Rainier 14,411 ft vs the 3,890 m cell is about -5.9 F", Math.round(up * 10) / 10, -5.9);
  eq("a point at the cell's own height shifts nothing", Math.abs(A.nwsHeightShiftF(cell, 3889.8576 * 3.28084)) < 1e-9, true);
  eq("a point BELOW its cell reads warmer (positive shift)", A.nwsHeightShiftF(cell, 3000) > 0, true);
  eq("an unknown point height shifts nothing (never guessed)", [A.nwsHeightShiftF(cell, null), A.nwsHeightShiftF(cell, undefined), A.nwsHeightShiftF(cell, NaN)], [0, 0, 0]);
  eq("an unknown or non-metre cell height shifts nothing", [A.nwsHeightShiftF(null, 9000), A.nwsHeightShiftF({}, 9000), A.nwsHeightShiftF({ properties: { elevation: { unitCode: "wmoUnit:ft", value: 3000 } } }, 9000), A.nwsHeightShiftF({ properties: { elevation: { unitCode: "wmoUnit:m", value: null } } }, 9000)], [0, 0, 0, 0]);
  eq("the weather panel applies the shift to every NWS temperature it reads", /const nwsShift=nwsHeightShiftF\(nwsJson,w\.elev!=null\?w\.elev:omFt\);[\s\S]{0,400}push\(v\.value\*9\/5\+32\+nwsShift\)/.test(rd), true);
  // NBM STOPS COOLING ABOVE 3,500 m (back-test 2026-12-02): read there, cooled by the standard lapse the other models use.
  const hrR = A.heightRead(14410), hrB = A.heightRead(10781);
  eq("Rainier's 14,410 ft is read at 3,500 m and cooled by 6.5 C/km for the 892 m above it (about -10.4 F); Baker's 10,781 ft is read at its own height", [hrR.reqM, Math.round(hrR.shiftF * 10) / 10, hrB.reqM, hrB.shiftF, A.heightRead(null).reqM], [A.NBM_TOP_M, -10.4, 3286, 0, null]);
  const shifted = A.shiftToHeight({ elevation: 3500, hourly: { time: [0], temperature_2m: [20], apparent_temperature: [10], freezing_level_height: [6000] } }, hrR, 14410);
  eq("...every temperature series moves, the freezing level does not, and `elevation` says the summit's height", [Math.round(shifted.hourly.temperature_2m[0] * 10) / 10, Math.round(shifted.hourly.apparent_temperature[0] * 10) / 10, shifted.hourly.freezing_level_height[0], Math.round(shifted.elevation)], [9.6, -0.4, 6000, 4392]);
  const fcSrc = fs.readFileSync(path.join(ROOT, "lib", "forecast.js"), "utf8");
  eq("both forecast reads ask at heightRead's height and shift after the blend", [/export function fetchForecastRaw[\s\S]{0,700}const hr = heightRead\(w\.elev\)[\s\S]{0,2600}then\(blendModels\)\.then\(function \(om\) \{ return side\.then\(function \(s\) \{ if \(!s\.ok && om\) om\.partial = true; atTrueHeight\(om, s\.j\); return zoneLocalTimes\(frozenToSnow\(capSnowToWater\(shiftToHeight\(om, hr, w\.elev\)\), hr\)\); \}\); \}\)/.test(fcSrc), /export function fetchAlpineForecast[\s\S]{0,200}const hr = heightRead\(elevFt\)[\s\S]{0,2600}atTrueHeight\(j, s\.j\);\s*shiftToHeight\(j, hr, elevFt\);\s*capSnowToWater\(j\);\s*frozenToSnow\(j, hr\);/.test(fcSrc)], [true, true]);
  {
    // EVERYTHING BUT TEMPERATURE AT THE SUMMIT'S OWN HEIGHT (review 2026-12-02: Denali's 10 m gust read 71 mph at 3,500 m, 17 at its own height).
    const u = "https://x/v1/forecast?latitude=1&longitude=2&elevation=3500&hourly=temperature_2m,wind_gusts_10m,snowfall,freezing_level_height&daily=sunrise,sunset&past_days=14";
    const hr = A.heightRead(20310), tu = A.trueHeightUrl(u, hr, 20310);
    eq("above 3,500 m a second read asks at the summit's own height for wind, rain and snow only, never temperature; below it there is none",
      [/&elevation=6190&/.test(tu), /hourly=wind_gusts_10m,snowfall&/.test(tu), /daily=/.test(tu), A.trueHeightUrl(u, A.heightRead(9000), 9000), A.trueHeightUrl(u, hr, null)], [true, true, false, null, null]);
    const j = { hourly_units: {}, hourly: { time: [10, 20, 30], temperature_2m: [5, 5, 5], wind_gusts_10m: [71, 70, 69] } };
    A.atTrueHeight(j, { hourly: { time: [20, 30], wind_gusts_10m: [16, null], temperature_2m: [-40, -40] } });
    eq("...laid on by time stamp: an hour the summit read lacks keeps the main read's, and its temperature is never taken", [j.hourly.wind_gusts_10m, j.hourly.temperature_2m], [[71, 16, 69], [5, 5, 5]]);
    const w = { hourly: { time: [1, 2], temperature_2m: [30, 34], rain: [0.1, 0.1], showers: [0.05, 0], snowfall: [0, 0], weather_code: [80, 61] } };
    A.frozenToSnow(w, { shiftF: -5 });
    const w0 = { hourly: { time: [1], temperature_2m: [30], rain: [0.1], snowfall: [0] } };
    A.frozenToSnow(w0, { shiftF: 0 });
    eq("...and on a shifted read, rain in an hour at 32 F or colder is snow (10:1 when the read snowed nowhere), its weather code a snow code; above freezing, or unshifted, it stays rain",
      [w.hourly.rain, w.hourly.showers, w.hourly.snowfall.map((x) => Math.round(x * 100) / 100), w.hourly.weather_code, w0.hourly.rain], [[0, 0.1], [0, 0], [1.5, 0], [85, 61], [0.1]]);
    const own = { hourly: { time: [1, 2], temperature_2m: [20, 30], precipitation: [0.2, 0.1], rain: [0, 0.1], snowfall: [3, 0] } };
    A.frozenToSnow(own, { shiftF: -5 });
    eq("...at the read's OWN snow-to-water ratio where it snowed (15:1 here, as the blend ran at Whitney), not a fixed 7:1", Math.round(own.hourly.snowfall[1] * 100) / 100, 1.5);
    const cs = { hourly: { time: [0, 1, 2, 3, 4, 5, 6, 7], temperature_2m: [32, 32, 32, 32, 32, 32, 10, 10], precipitation: [0.05, 0.04, 0, 0, 0, 0, 0, 0], snowfall: [2, 2.5, 0.5, 0, 0, 0, 0.3, 0] } };
    A.capSnowToWater(cs);
    eq("SNOW TIED TO ITS OWN WATER: a 6-hour block's snow is held to its water x a cold-scaled ratio (never under 10:1, 12:1 at 28 F, at most 20:1), hours scaled together; snow with no water at all goes",
      [Math.round(A.snowCapRatio(32)), Math.round(A.snowCapRatio(28)), A.snowCapRatio(-20), Math.round(cs.hourly.snowfall.slice(0, 6).reduce((a, b) => a + b, 0) * 100) / 100, cs.hourly.snowfall[6]], [10, 12, 20, 0.9, 0]);
    eq("...applied on both forecast reads, after the shift and before frozen rain is moved to snow",
      [/shiftToHeight\(j, hr, elevFt\);\s*capSnowToWater\(j\);\s*frozenToSnow\(j, hr\);/.test(fcSrc), /frozenToSnow\(capSnowToWater\(shiftToHeight\(om, hr, w\.elev\)\), hr\)/.test(fcSrc)], [true, true]);
    const mix = { hourly: { time: [0, 1, 2, 3, 4, 5], temperature_2m: [20, 20, 20, 20, 20, 20], precipitation: [0.1, 0, 0, 0, 0, 0], rain: [0.05, 0, 0, 0, 0, 0], snowfall: [2, 0, 0, 0, 0, 0] } };
    A.capSnowToWater(mix); A.frozenToSnow(mix, { shiftF: -5 });
    eq("...and a mixed hour's rain is not counted twice: the cap holds the SNOW's water, then the frozen rain joins it (0.10 in of water, at most 20:1)", mix.hourly.snowfall[0] <= 0.1 * 20 + 1e-9, true);
    const th = { hourly: { time: [1000], is_day: [1], cape: [1500], showers: [0], precipitation: [0.05], precipitation_probability: [20], weather_code: [85] } };
    eq("...and a cold summit's converted shower still reads as a thunderstorm hour (thunderOnset counts any precipitation)", A.thunderOnset(th, { hours: [0] }), { at: 1000, likely: false });
    eq("...with no height known, the free air is read at the forecast's own ground, and a read missing a part is marked partial and not kept for the session",
      [/const midP = mid0 \|\| \(atFt != null \? sideRead\(fetchFreeAirMiddle\(lat, lng, atFt\), 10000\)/.test(fcSrc), /if \(!s\.ok \|\| !mr\.ok\) j\.partial = true;/.test(fcSrc), /if \(!\(j as \{ partial\?: boolean \}\)\.partial\) _alpWx\[ck\] = j;/.test(readAppFile(path.join(ROOT, "src", "components", "ForecastBox.tsx")))], [true, true, true]);
    const pf = { hourly_units: { geopotential_height_600hPa: "ft" }, hourly: { time: [0], wind_speed_600hPa: [40], geopotential_height_600hPa: [13780], wind_speed_500hPa: [60], geopotential_height_500hPa: [18701] } };
    eq("...and the heights' unit is read from any level, not 700 hPa's alone", Math.round(A.freeAirSeries(pf, 16240)[0]), 50);
  }
  // FREE-AIR WIND: interpolated between pressure levels at the summit's height, in whatever unit the heights came in.
  const pl = (unit) => ({ hourly_units: { geopotential_height_700hPa: unit }, hourly: { time: [0], wind_speed_850hPa: [10], geopotential_height_850hPa: [unit === "ft" ? 4921 : 1500], wind_speed_700hPa: [20], geopotential_height_700hPa: [unit === "ft" ? 9843 : 3000], wind_speed_600hPa: [40], geopotential_height_600hPa: [unit === "ft" ? 13780 : 4200], wind_speed_500hPa: [60], geopotential_height_500hPa: [unit === "ft" ? 18701 : 5700] } });
  eq("free-air wind at 11,811 ft (3,600 m) is halfway from 700 hPa's 20 mph to 600 hPa's 40, with heights in metres or in feet; below 850 hPa it is null, never guessed",
    [Math.round(A.freeAirSeries(pl("m"), 11811)[0]), Math.round(A.freeAirSeries(pl("ft"), 11811)[0]), A.freeAirSeries(pl("m"), 3000), A.freeAirSeries(pl("m"), null)], [30, 30, null, null]);
  eq("...and ABOVE the highest level it is null too, not that level's wind (review 2026-12-02); 400 and 300 hPa are read", [A.freeAirSeries(pl("m"), 20000), /FREE_AIR_LEVELS = \[925, 850, 700, 600, 500, 400, 300\]/.test(fcSrc)], [null, true]);
  // 925 hPa (owner, 2026-12-09, round 6): a 4,000 ft summit (Huntington Ravine) sits between 925 hPa (~2,400 ft) and 850 hPa
  // (~4,900 ft); with 925 read it gets an interpolated free-air wind, where it used to get none.
  {
    const low = { hourly_units: { geopotential_height_850hPa: "ft" }, hourly: { time: [0], wind_speed_925hPa: [10], geopotential_height_925hPa: [2400], wind_speed_850hPa: [30], geopotential_height_850hPa: [4900] } };
    eq("a 4,000 ft summit between 925 and 850 hPa reads the free-air wind between them (10 to 30 mph -> 23)", Math.round(A.freeAirSeries(low, 4000)[0]), 23);
  }
  {
    // THE MIDDLE OF THREE MODELS (audit 2026-12-02: GFS alone said 68 mph where ECMWF said 48 and ICON 39).
    const tri = (winds) => { const j = { hourly_units: {}, hourly: { time: [100, 200] } }; ["gfs_seamless", "ecmwf_ifs025", "icon_seamless"].forEach((m, k) => { if (winds[k] == null) return; j.hourly_units["geopotential_height_700hPa_" + m] = "m"; j.hourly["wind_speed_700hPa_" + m] = [winds[k], winds[k]]; j.hourly["geopotential_height_700hPa_" + m] = [3000, 3000]; j.hourly["wind_speed_500hPa_" + m] = [winds[k], winds[k]]; j.hourly["geopotential_height_500hPa_" + m] = [5700, 5700]; j.hourly["temperature_700hPa_" + m] = [10 + k, 10 + k]; j.hourly["temperature_500hPa_" + m] = [10 + k, 10 + k]; }); return j; };
    const m3 = A.freeAirMiddle(tri([68, 48, 39]), 13000), m2 = A.freeAirMiddle(tri([68, 48, null]), 13000), m1 = A.freeAirMiddle(tri([68, null, null]), 13000);
    eq("the free air at the summit is the MIDDLE of GFS, ECMWF and ICON, the mean of two, and nothing from one alone; laid on the main read's hours by time stamp",
      [m3.wind[100], m3.temp[100], m2.wind[200], m1, A.onHours({ hourly: { time: [50, 100, 200] } }, m3.wind)], [48, 11, 58, null, [null, 48, 48]]);
    eq("...the alpine read takes it, falls back to the main read's own for hours it lacks, keeps its temperature as temp_free_air, and waits 10 s at most",
      [/sideRead\(fetchFreeAirMiddle\(lat, lng, elevFt\), 10000\)/.test(fcSrc), /three && three\[i\] != null \? three\[i\] : one \? one\[i\] : null/.test(fcSrc), /j\.hourly\.temp_free_air = ft;/.test(fcSrc)], [true, true, true]);
    eq("...and the ensemble read waits 10 s at most, so a stalled read never holds the six-model table on Loading", /const ens = within\(fetchEnsemble\(lat, lng, elevFt\), 10000\);/.test(fcSrc), true);
  }
  eq("the alpine read asks for the pressure levels and keeps the series as wind_free_air", /FREE_AIR_VARS \+ "&daily=/.test(fcSrc) && /if \(fa\) j\.hourly\.wind_free_air = fa;/.test(fcSrc), true);
  eq("...and says how far it adjusted, in the climber's units, when that is a degree or more", /Math\.abs\(\(?dy\.nws(?: as [^)]+\))?\.adj\)>=1\?" · adjusted "\+uTempDelta\(Math\.abs\(\(?dy\.nws(?: as [^)]+\))?\.adj\)\)\+"° "/.test(rd), true);
  eq("the alpine card states the measured station error through the unit helper, not a fixed Fahrenheit figure", /often off by \{uTempDelta\(3\)\}–\{uTempDelta\(5\)\}°/.test(card) && !/off by 3–5 ?°F/.test(card), true);
  eq("...and no longer adds that forecast services can disagree (owner, 2026-10-24: not under the forecast)", /different services can differ/.test(card), false);
  eq("...and that winter is worse and reads too cold (measured: 53 station-seasons, winter median error 4.6 F, 90th percentile 8.5 F, 14 of 17 winter stations too cold), in the unit helper", /up to \{uTempDelta\(9\)\}° in winter, usually too cold/.test(card), true);
}

/* ── 17. YOUR RANGE ── */
console.log("\n17. YOUR RANGE — the climber's own, one neutral line, never a flag");
// (owner, 2026-10-14: "alpine would be a different discipline that only affects alpine
//     routes"; researched 2026-10-14, extended search, twice: NO published temperature range exists for
//     alpine, ice or mixed -- the guidance is qualitative and the one hazard with a number, a thaw, is
//     already a flag). So the range is the climber's OWN, has no preset and no default, and adds ONE
//     neutral sentence. It must never become a flag, a count, a colour or a start time.
{
  const card2 = readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"));
  const alpSrc = fs.readFileSync(path.join(ROOT, "lib", "alpineConditions.js"), "utf8");
  const prefsSrc = fs.readFileSync(path.join(ROOT, "lib", "CondPrefs.jsx"), "utf8");
  eq("rangeNote: a day wholly under, wholly over and wholly inside the range", [A.rangeNote([15, 50], 8, -5).rel, A.rangeNote([15, 50], 70, 55).rel, A.rangeNote([15, 50], 40, 20).rel], ["below", "above", "within"]);
  eq("rangeNote: a day that crosses one edge, and one that crosses both", [A.rangeNote([15, 50], 40, 5).rel, A.rangeNote([15, 50], 60, 30).rel, A.rangeNote([15, 50], 70, 5).rel], ["partly-below", "partly-above", "both"]);
  eq("rangeNote says nothing without a range or a reading (never 'inside')", [A.rangeNote(null, 40, 20), A.rangeNote([15, 50], null, 20), A.rangeNote([15, 50], 40, null)], [null, null, null]);
  const call = (card2.match(/dayFlags\(fc, days, k, \{[^}]*\}\)/) || [""])[0];
  eq("the range is not an input to dayFlags: its call carries no preference", call.length > 20 && !/range|pref|temp\b|cond/i.test(call.replace(/tempera/gi, "")), true);
  eq("alpineConditions.js never imports the preferences (a flag cannot read them)", !/CondPrefs|useCondPrefs|scorePrefs/.test(alpSrc), true);
  // RangeLine lives in src/components since PR67: stitched AFTER the card, so it runs to the next component or the end.
  const rl = (card2.match(/function RangeLine[\s\S]*?(?=\nfunction [A-Z]|\nexport default function|$)/) || [""])[0];
  eq("the range line is neutral: no red, amber or warning words", rl.length > 200 && !/C\.red|C\.amber|Warning|Caution/.test(rl), true);
  eq("the line mounts once, after the day's flags, from that day's own summary", (card2.match(/<RangeLine route=\{route\} sum=\{day\.sum\} days=\{days\} dayI=\{di\} dayName=\{dayName\} \/>/g) || []).length === 1 && /Nothing in the forecast flags this day\.<\/div>\}\s*<\/div>\s*<RangeLine/.test(card2), true);
  // Every mountain kind is its own scope: mountaineering split from alpine 2026-11-23, scrambling from mountaineering and mixed from ice 2026-12-25 (owner).
  eq("mountaineering, scrambling, alpine, ice and mixed are five scopes with no preset and no inherited default", /RANGE_ONLY = \{ mountaineering: "Mountaineering", scrambling: "Scrambling", alpine: "Alpine", ice: "Ice", mixed: "Mixed" \}/.test(prefsSrc) && /ownOnly \? \(p\.temp\[scope\] \|\| null\)/.test(prefsSrc) && /scopeForDiscipline/.test(card2), true);
  const fnText = (prefsSrc.match(/export function scopeForDiscipline[\s\S]*?\n}/) || [""])[0];
  eq("each mountain discipline maps to its own scope; crag disciplines to themselves", /if \(RANGE_ONLY\[d\]\) return d;/.test(fnText) && /COND_DISCS\.indexOf\(d\) >= 0\) return d/.test(fnText), true);
  // The carry-over (lib/condPrefsSplit.js): without it every climber who saved an alpine range before the split
  // silently loses the temperature line on their walk-ups and scrambles. Run it, don't read it.
  const { carryAlpineRange } = await import(pathToFileURL(path.join(ROOT, "lib", "condPrefsSplit.js")).href);
  const pre = { alpine: [20, 50] };
  eq("a range saved BEFORE the split is carried onto mountaineering", carryAlpineRange(pre, undefined).mountaineering, [20, 50]);
  eq("...but a copy saved AFTER it (split) is left alone: a removed mountaineering range stays removed", carryAlpineRange(pre, true).mountaineering, undefined);
  const mid = carryAlpineRange({ mountaineering: [20, 50], ice: [5, 30] }, true);
  eq("a range saved before the SECOND split is carried onto scrambling and mixed", [mid.scrambling, mid.mixed], [[20, 50], [5, 30]]);
  const after = carryAlpineRange({ mountaineering: [20, 50], ice: [5, 30] }, 2);
  eq("...and a copy saved after it is left alone", [after.scrambling, after.mixed], [undefined, undefined]);
  eq("...a scrambling range of its own is never overwritten", carryAlpineRange({ mountaineering: [20, 50], scrambling: [40, 70] }, true).scrambling, [40, 70]);
  eq("...a mountaineering range of its own is never overwritten", carryAlpineRange({ alpine: [20, 50], mountaineering: [30, 60] }, undefined).mountaineering, [30, 60]);
  eq("...and the input is not mutated", (carryAlpineRange(pre, undefined), pre.mountaineering), undefined);
  eq("cleanPrefs carries through carryAlpineRange and marks its output split", /carryAlpineRange\(o\.temp, o\.split\)/.test(prefsSrc) && /out\.split = SPLIT/.test(prefsSrc), true);
  // Each route's box is about its own kind of climbing: a mountain route shows that kind alone, a crag route the crag kinds; Settings and the Menu (no disc) show every kind.
  eq("a mountain route shows no picker, a crag route no mountain kinds, Settings and the Menu both groups", /const showCrag = !disc \|\| !RANGE_ONLY\[scopeForDiscipline\(disc\)\], showMtn = !disc;/.test(prefsSrc) && /\{showMtn \? <>/.test(prefsSrc) && /\{showCrag \? <div>/.test(prefsSrc), true);
  eq("the crag wind, rain and humidity controls never show under a mountain kind", /\{ownOnly \? <div style=\{SECTION\}>[\s\S]*?MTN_LIMITS\[scope\]\.map[\s\S]*?<\/div> : <div style=\{SECTION\}>\s*<div style=\{HEAD\}>Crag climbing: wind, rain and more/.test(prefsSrc) && !/Crag score/.test(prefsSrc), true);
  eq("what is set is said in words, not a dot", !/borderRadius: "50%"/.test(prefsSrc) && /"Not set"/.test(prefsSrc) && /"Same as all"/.test(prefsSrc), true);
}

/* ── 17b. YOUR LIMITS ── the climber's own, per mountain discipline (owner, 2026-12-25). Run, not read. */
console.log("\n17b. YOUR LIMITS — tailored to the discipline, unknown is never inside, and no flag reads them");
{
  const L = await import(pathToFileURL(path.join(ROOT, "lib", "condLimits.js")).href), R = await import(pathToFileURL(path.join(ROOT, "lib", "condLimitReads.js")).href);
  eq("the five disciplines do not share one list", new Set(Object.values(L.MTN_LIMITS).map(String)).size >= 4 && L.MTN_LIMITS.scrambling[0] === "dry" && L.MTN_LIMITS.ice[0] === "cold" && !L.MTN_LIMITS.mountaineering.includes("dry"), true);
  eq("storage is cleaned to values the controls offer", L.cleanLimits({ ice: { wind: 30, cold: 99, freeze: true }, sport: { wind: 30 }, mixed: "x" }), { ice: { wind: 30 } });
  eq("nothing is set by default", [L.cleanLimits(null), L.cleanLimits({})], [{}, {}]);
  // 21 local days at UTC, 60 F and dry, then one change at a time. Day 15 is judged.
  const t0 = Date.UTC(2026, 6, 1) / 1000, H = 24 * 21;
  const mk = function (over) {
    const a = function (v) { return Array.from({ length: H }, function (_, i) { return typeof v === "function" ? v(i) : v; }); };
    const o = Object.assign({ temperature_2m: 60, rain: 0, showers: 0, snowfall: 0, weather_code: 0, visibility: 20000, freezing_level_height: 9000, is_day: function (i) { return i % 24 >= 6 && i % 24 < 20 ? 1 : 0; } }, over);
    const hourly = { time: a(function (i) { return t0 + i * 3600; }) };
    Object.keys(o).forEach(function (k) { hourly[k] = a(o[k]); });
    return { timezone: "UTC", utc_offset_seconds: 0, hourly };
  };
  const D = 15, at = D * 24;
  const facts = function (over, ctx) { const fc = mk(over); return R.limitFacts(fc, A.localDays(fc), D, Object.assign({ wind: 35, newSnow: 0, snowLegs: true, snowFt: 8000 }, ctx)); };
  const st = function (scope, lim, f) { return R.limitReads({ [scope]: lim }, scope, f).map(function (x) { return x.state; })[0]; };
  eq("wind: 35 mph is outside 30 and inside 40; unread is unknown", [st("mountaineering", { wind: 30 }, facts()), st("mountaineering", { wind: 40 }, facts()), st("mountaineering", { wind: 40 }, facts({}, { wind: null }))], ["out", "in", "unknown"]);
  const rained = { rain: function (i) { return i === at - 40 ? 0.2 : 0; } };
  eq("dry rock: rain 40 h before the day breaks 48 h and not 24 h", [st("scrambling", { dry: 48 }, facts(rained)), st("scrambling", { dry: 24 }, facts(rained))], ["out", "in"]);
  eq("...rain in the climbing day breaks it, and showers count as rain", [st("alpine", { dry: 24 }, facts({ showers: function (i) { return i === at + 12 ? 0.2 : 0; } })), st("alpine", { dry: 24 }, facts())], ["out", "in"]);
  eq("...rain in the evening, after dark, is still rain on the day (live census 2026-12-25: the rain flag showed and the limit read inside)", st("ice", { dry: 24 }, facts({ rain: function (i) { return i === at + 22 ? 0.2 : 0; } })), "out");
  eq("...an unread hour is unknown, never dry", st("scrambling", { dry: 24 }, facts({ rain: function (i) { return i === at - 3 ? null : 0; }, showers: function (i) { return i === at - 3 ? null : 0; } })), "unknown");
  eq("snow: 'none' allows a trace and not a measurable fall", [st("scrambling", { snow: 0 }, facts({}, { newSnow: 0.05 })), st("scrambling", { snow: 0 }, facts({}, { newSnow: 0.1 }))], ["in", "out"]);
  eq("freeze: above the snow all night is out, under it is in, a dry route is not asked, no reading is unknown", [st("mountaineering", { freeze: true }, facts()), st("mountaineering", { freeze: true }, facts({ freezing_level_height: 7000 })), st("mountaineering", { freeze: true }, facts({}, { snowLegs: false })), st("mountaineering", { freeze: true }, facts({ freezing_level_height: null }))], ["out", "in", "na", "unknown"]);
  eq("fog and storms: read is in or out, unread is unknown", [st("scrambling", { clear: true }, facts()), st("scrambling", { clear: true }, facts({ visibility: 500 })), st("scrambling", { clear: true }, facts({ visibility: null })), st("alpine", { storm: true }, facts()), st("alpine", { storm: true }, facts({}, { thunder: { at: 1 } })), st("alpine", { storm: true }, facts({ weather_code: null }))], ["in", "out", "unknown", "in", "out", "unknown"]);
  const coldFor = function (n) { return { temperature_2m: function (i) { const d = Math.floor(i / 24); return d < D && d >= D - n ? 20 : 45; } }; };
  eq("cold days: ice counts the week before, mixed the two weeks before", [st("ice", { cold: 5 }, facts(coldFor(5))), st("ice", { cold: 5 }, facts(coldFor(4))), st("mixed", { cold: 10 }, facts(coldFor(10))), st("mixed", { cold: 10 }, facts(coldFor(7)))], ["in", "out", "in", "out"]);
  eq("...days that were not read are unknown, never warm", st("ice", { cold: 5 }, facts({ temperature_2m: null })), "unknown");
  eq("a day is inside only when every limit was read and met; nothing to judge is null", [R.limitDay([{ state: "in" }, { state: "na" }]), R.limitDay([{ state: "in" }, { state: "unknown" }]), R.limitDay([{ state: "unknown" }, { state: "out" }]), R.limitDay([{ state: "na" }]), R.limitDay([])], ["in", "unknown", "out", null, null]);
  const src = fs.readFileSync(path.join(ROOT, "lib", "alpineConditions.js"), "utf8");
  eq("the flags never import the limits", /condLimit(s|Reads)\.js"/.test(src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*/g, "").split("\n").filter(function (l) { return /import/.test(l); }).join("\n")), false);
}


/* ── 18. A CLOCK CHANGE MID-SERIES — every local hour, sunrise and start in the forecast's own zone ──
   The card read all 21 days (14 past + 7 ahead) through ONE utc_offset_seconds, the offset at fetch time. A series
   fetched before the clocks go back on 2025-11-02 then put every hour after it an hour late: the Nov 2 sunrise
   (6:51 AM PST) read 7:51, local days were cut at 1 AM, and "today" turned over at 11 PM. The crag card had been
   fixed for this (lib/conditionsScore.js localFn); the alpine card now reads its local time through the same one.
   Shaped like the live response: unixtime, `timezone`, and the offset that was current when it was fetched. */
console.log("\n18. A CLOCK CHANGE — local days, sunrise and today read in the forecast's own zone across DST");
{
  const card = readAppFile(path.join(ROOT, "lib", "AlpineConditionsCard.jsx"));
  const judge = fs.readFileSync(path.join(ROOT, "lib", "alpineConditions.js"), "utf8");
  const t0 = Date.UTC(2025, 9, 31, 7) / 1000, t1 = Date.UTC(2025, 10, 4, 8) / 1000; // 00:00 PDT Oct 31 .. 00:00 PST Nov 4
  const time = []; for (let t = t0; t < t1; t += 3600) time.push(t);
  const mids = [Date.UTC(2025, 9, 31, 7), Date.UTC(2025, 10, 1, 7), Date.UTC(2025, 10, 2, 7), Date.UTC(2025, 10, 3, 8)].map((m) => m / 1000);
  const rises = [Date.UTC(2025, 9, 31, 14, 47), Date.UTC(2025, 10, 1, 14, 49), Date.UTC(2025, 10, 2, 14, 51), Date.UTC(2025, 10, 3, 14, 52)].map((m) => m / 1000);
  const fc = { timezone: "America/Los_Angeles", utc_offset_seconds: -25200, hourly: { time, temperature_2m: time.map(() => 30), freezing_level_height: time.map(() => 5000), is_day: time.map(() => 1) }, daily: { time: mids, sunrise: rises, sunset: rises.map((r) => r + 10 * 3600) } };
  const days = A.localDays(fc), nov2 = days.find((d) => d.date === "2025-11-02");
  eq("four local days, each opening at local MIDNIGHT, and Nov 2 is 25 hours long (it was cut at 1 AM, 24 h each)", days.map((d) => d.date + ":" + d.hours.length + ":" + A.localHour(fc, d.hours[0])), ["2025-10-31:24:0", "2025-11-01:24:0", "2025-11-02:25:0", "2025-11-03:24:0"]);
  eq("the Nov 2 sunrise attaches to Nov 2 and reads 6:51 AM, not 7:51", nov2 && A.clockOf(fc, nov2.sunrise), "6:51 AM");
  eq("...and Oct 31's, before the change, still reads in daylight time: 7:47 AM", A.clockOf(fc, rises[0]), "7:47 AM");
  eq("'today' at 11:30 PM PST on Nov 2 is still Nov 2 (one fixed offset said Nov 3)", A.todayOf(fc, Date.UTC(2025, 10, 3, 7, 30)), "2025-11-02");
  eq("a day's alert window runs local midnight to local midnight: Nov 2 is 07:00Z to 08:00Z the next day", [A.dayStartMs(fc, "2025-11-02"), A.dayStartMs(fc, "2025-11-03")], [Date.UTC(2025, 10, 2, 7), Date.UTC(2025, 10, 3, 8)]);
  eq("...so an alert from 11:30 PM PST Nov 2 lands on Nov 2 and not on Nov 3", [A.alertsForDay([{ event: "X", severity: "Minor", start: Date.UTC(2025, 10, 3, 7, 30), end: Date.UTC(2025, 10, 3, 7, 50) }], "2025-11-02", fc).length, A.alertsForDay([{ event: "X", severity: "Minor", start: Date.UTC(2025, 10, 3, 7, 30), end: Date.UTC(2025, 10, 3, 7, 50) }], "2025-11-03", fc).length], [1, 0]);
  eq("a fixture with NO zone keeps its fixed offset (every older section above relies on it)", A.localDays({ utc_offset_seconds: 0, hourly: { time: [0, 3600, 86400] } }).map((d) => d.date + ":" + d.hours.length), ["1970-01-01:2", "1970-01-02:1"]);
  eq("nothing in the card or the judgement adds utc_offset_seconds to an instant itself any more (every local time goes through localAt / localFn)", [/utc_offset_seconds \|\| 0\) \* 1000\)\.(toISOString|getUTC)/.test(card + judge), /\+ \(fc\.utc_offset_seconds/.test(card), /new Date\([^)]*utc_offset_seconds/.test(card + judge)], [false, false, false]);
  eq("the judgement reads local time through the crag card's zone-aware localFn", /import \{ localFn \} from "\.\/conditionsScore\.js";/.test(judge), true);

  /* ── ...and the start's "days early" is counted ONCE (#2342): the start box said "Too long for one push" for a start
     two or more days early, while the hour strip below still printed "Start by 7:00 PM (the night before)". */
  eq("the card counts the start's days early once, per day, from the forecast's own zone", /const daysEarly = \(?r\.start \? Math\.round\(\(Date\.parse\(d\.date\) - Date\.parse\(localAt\(fc, floorQ\(r\.start\.at\)\)\.date\)\) \/ 864e5\) : null\)?(?: as number)?;/.test(card) && /, r, \{ daysEarly: daysEarly, facts: limitFacts\([^\n]*\}\) \}\)\);/.test(card), true);
  eq("...the start box reads that count", /const st = floorQ\(day\.start\.at\), daysEarly = day\.daysEarly;/.test(card) && /startEl = daysEarly >= 2/.test(card), true);
  eq("...and the hour strip shows NO start key time when it is 2+ days early, and 'the night before' only at exactly 1", /const startOn = day\.start && !\(legs && legs\.floor\) && !\(day\.daysEarly >= 2\);/.test(card) && /after: day\.daysEarly === 1 \? " \(the night before\)" : ""/.test(card) && /const startI = startOn \?/.test(card), true);
}

const FLOOR = 284; // 285 until 2026-10-15, when the sun-note and smoke-caveat text (and their 3 assertions) were removed at the owner's request
if (ran < FLOOR) { console.log(`\nFAIL  only ${ran} assertion(s) ran against a floor of ${FLOOR}`); fail++; }
fs.rmSync(path.dirname(out), { recursive: true, force: true });
console.log(fail ? `\ncheck:alpine-conditions: ${fail} FAILURE(S)` : `\ncheck:alpine-conditions: ok — each discipline reads its own conditions, the start counts back from the Planner, and nothing claims what it did not read (${ran} assertions).`);
process.exit(fail ? 1 : 0);
