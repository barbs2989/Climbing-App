/* YOUR LIMITS, PER KIND OF MOUNTAIN CLIMBING (owner, 2026-12-25: "it also needs to be tailored to the discipline").
   The crag controls (ideal wind, drying time, humidity, sun or shade) mean nothing on a glacier, so each mountain
   discipline has its own short list of what parties on that kind of route look at (docs/guards/honesty-claims.md):
     mountaineering  wind up high, new snow, an overnight freeze, thunderstorms, fog, smoke;
     scrambling      DRY ROCK first, then wind, snow on the rock, thunderstorms, fog, smoke;
     alpine          dry rock, wind, new snow, thunderstorms, smoke;
     ice             cold days before (is it in?), no rain on it, wind, new snow loading the gully above;
     mixed           a longer cold spell (frozen turf and blocks), no rain, wind, new snow.

   A LIMIT IS THE CLIMBER'S OWN, never ours: none is set to begin with, none is suggested, and none reaches dayFlags, a
   flag level or a start time. It answers one question per day -- is the forecast inside what I said? -- and a value the
   forecast did not give is "unknown", never "inside". Avalanche danger is deliberately not here: "inside your limit"
   beside a danger rating would read as a clearance.

   This file is what the CONTROLS need and imports nothing (it loads with the app); lib/condLimitReads.js judges a day.
   Pure, canonical units (mph, inch). check:alpine-conditions section 17b runs both. */
export const MTN_LIMITS = {
  mountaineering: ["wind", "snow", "freeze", "storm", "clear", "aqi"],
  scrambling: ["dry", "wind", "snow", "storm", "clear", "aqi"],
  alpine: ["dry", "wind", "snow", "storm", "aqi"],
  ice: ["cold", "dry", "wind", "snow"],
  mixed: ["cold", "dry", "wind", "snow"],
};
// `cold` counts days whose high stays below freezing, over this many days before the climb.
export const COLD_OF = { ice: 7, mixed: 14 };
// What can be picked, in canonical units; `true` is a yes/no limit.
const CHOICES = { wind: [20, 30, 40, 50], snow: [0, 2, 6, 12], dry: [24, 48, 72], aqi: [50, 100, 150], freeze: [true], storm: [true], clear: [true] };
export function limitChoices(scope, key) {
  if (key === "cold") return scope === "mixed" ? [5, 10, 14] : [3, 5, 7];
  return CHOICES[key] || [];
}
// Whatever came from storage becomes { scope: { key: value } } holding only values the controls offer.
export function cleanLimits(o) {
  const out = {};
  if (!o || typeof o !== "object") return out;
  Object.keys(MTN_LIMITS).forEach(function (s) {
    const from = o[s];
    if (!from || typeof from !== "object") return;
    const mine = {};
    MTN_LIMITS[s].forEach(function (k) { if (limitChoices(s, k).indexOf(from[k]) >= 0) mine[k] = from[k]; });
    if (Object.keys(mine).length) out[s] = mine;
  });
  return out;
}
