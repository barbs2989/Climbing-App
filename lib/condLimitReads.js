// A forecast day against YOUR LIMITS (lib/condLimits.js, which says what they are). Pure: no fetch, no React.
import { LIMITS } from "./alpineConditions.js";
import { MTN_LIMITS, COLD_OF } from "./condLimits.js";

const num = function (x) { return typeof x === "number" && isFinite(x); };

/* WHAT THE FORECAST SAYS for each limit on day `k` of localDays(). Every value is null when it was not read.
   ctx: wind and newSnow (dayFlags' own `read`, so a limit and a flag never quote two figures), thunder (thunderOnset),
   aqi ({max} or null), snowFt and snowLegs (a freeze is asked only where the route holds snow).
     rain  { 24, 48, 72 }: inches of rain in that many hours before the climbing day AND through the day itself; `part`
           names the spans with an unread hour in them, where a small total is not proof of a dry spell;
     freezeHrs  hours of the night before with the freezing level under the snow; noSnow = the question does not apply;
     cold  { 7, 14 }: [days whose high stayed below freezing, days read].
   @returns {{wind: number | null, snow: number | null, rain: Record<number, number | null>, part: Record<number, boolean>, freezeHrs: number | null, noSnow: boolean, storm: boolean | null, fogHrs: number | null, cold: Record<number, [number, number]>, aqi: number | null}} */
export function limitFacts(fc, days, k, ctx) {
  const h = fc.hourly, day = days[k], c = ctx || {};
  const lit = day.hours.filter(function (i) { return !h.is_day || h.is_day[i] === 1; });
  const read = function (key, idx) { return h[key] ? idx.map(function (i) { return h[key][i]; }).filter(num) : []; };
  const rain = {}, part = {};
  [24, 48, 72].forEach(function (n) {
    rain[n] = null; part[n] = false;
    if (!h.rain && !h.showers) return;
    const t0 = h.time[day.hours[0]] - n * 3600, t1 = h.time[day.hours[day.hours.length - 1]] + 3600; // from midnight, back n hours and on to the next: the whole days the rain flags count, so the two never disagree
    let sum = 0, got = 0, miss = h.time[0] > t0 + 3600 ? 1 : 0;
    // rain[i] fell in the hour ENDING at time[i].
    h.time.forEach(function (t, i) {
      if (t <= t0 || t > t1) return;
      const r = h.rain ? h.rain[i] : null, s = h.showers ? h.showers[i] : null;
      if (!num(r) && !num(s)) { miss++; return; }
      got++; sum += (num(r) ? r : 0) + (num(s) ? s : 0);
    });
    if (got) { rain[n] = sum; part[n] = miss > 0; }
  });
  const cold = {};
  [7, 14].forEach(function (n) {
    let below = 0, seen = 0;
    for (let j = k - n; j < k; j++) {
      const t = days[j] ? read("temperature_2m", days[j].hours) : [];
      // A first day cut short by the forecast's own start has no afternoon to read.
      if (t.length < 20) continue;
      seen++; if (Math.max.apply(null, t) < 32) below++;
    }
    cold[n] = [below, seen];
  });
  const night = read("freezing_level_height", day.night), vis = read("visibility", lit);
  const stormRead = read("weather_code", lit).length > 0;
  return {
    wind: num(c.wind) ? c.wind : null,
    snow: read("snowfall", day.hours).length && num(c.newSnow) ? c.newSnow : null,
    rain: rain, part: part,
    noSnow: !c.snowLegs,
    freezeHrs: c.snowLegs && num(c.snowFt) && night.length ? night.filter(function (v) { return v < c.snowFt; }).length : null,
    storm: c.thunder ? true : stormRead ? false : null,
    fogHrs: vis.length ? vis.filter(function (v) { return v < LIMITS.fogM; }).length : null,
    cold: cold,
    aqi: c.aqi && num(c.aqi.max) ? c.aqi.max : null,
  };
}

/* The climber's limits for one scope against one day's facts, in the scope's own order.
   state: "in", "out", "unknown" (not read), or "na" (a freeze on a route with no snow). `v` is the forecast's figure.
   @returns {{key: string, limit: number | true, state: "in" | "out" | "unknown" | "na", v: number | null, of?: number}[]} */
export function limitReads(limits, scope, f) {
  const mine = (limits && limits[scope]) || {};
  return (MTN_LIMITS[scope] || []).filter(function (k) { return mine[k] != null; }).map(function (k) {
    const L = mine[k], row = function (state, v) { return { key: k, limit: L, state: state, v: v }; };
    const upTo = function (v) { return row(v == null ? "unknown" : v > L ? "out" : "in", v); };
    if (k === "wind") return upTo(f.wind == null ? null : Math.round(f.wind));
    if (k === "aqi") return upTo(f.aqi == null ? null : Math.round(f.aqi));
    // "None" allows a trace: the NWS counts snow from a tenth of an inch.
    if (k === "snow") return row(f.snow == null ? "unknown" : (L === 0 ? f.snow >= LIMITS.snowMeasurableIn : f.snow > L) ? "out" : "in", f.snow);
    if (k === "dry") { const r = f.rain[L]; return row(r == null ? "unknown" : r > LIMITS.iceRainIn ? "out" : f.part[L] ? "unknown" : "in", r); }
    if (k === "freeze") return f.noSnow ? row("na", null) : row(f.freezeHrs == null ? "unknown" : f.freezeHrs > 0 ? "in" : "out", f.freezeHrs);
    if (k === "storm") return row(f.storm == null ? "unknown" : f.storm ? "out" : "in", null);
    if (k === "clear") return row(f.fogHrs == null ? "unknown" : f.fogHrs > 0 ? "out" : "in", f.fogHrs);
    // cold: enough freezing days is an answer whatever is missing; too few is one only when every day was read.
    const of = COLD_OF[scope], c = f.cold[of];
    return Object.assign(row(c[0] >= L ? "in" : c[1] < of && c[0] + (of - c[1]) >= L ? "unknown" : "out", c[0]), { of: of });
  });
}
// A day is "in" when every limit that applies was read and met, "out" when one was not met, else "unknown"; null with none to judge.
export function limitDay(reads) {
  const r = reads.filter(function (x) { return x.state !== "na"; });
  if (!r.length) return null;
  return r.some(function (x) { return x.state === "out"; }) ? "out" : r.some(function (x) { return x.state === "unknown"; }) ? "unknown" : "in";
}
