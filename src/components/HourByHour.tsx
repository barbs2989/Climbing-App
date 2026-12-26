import { MM_PER_IN } from "../../lib/unitFactors.js";
import { localDays, localHour, LIMITS, windChillF } from "../../lib/alpineConditions.js";
import { useState } from "react";
import { C, uElev, uTemp, uWind, uSnowfall, uPrecip, uImp, uTempDelta, uTempN, uWindN } from "../../ClimbMatchCore.jsx";
import HourChartCard from "./HourChartCard.tsx";
import type { HourRow, HourSeries } from "./HourChartCard.tsx";
import { floorQ, groundFt, BOX, clockOf, visText } from "../../lib/alpineConditionsShared.js";
import DayHead from "./DayHead.tsx";
import type { DayHeadNav } from "./DayHead.tsx";
import { HourStepper, clockHr, spanEnding, TileGroup, Tile, NOT_MEASURED, compass } from "../../lib/HourTiles.jsx";

/** The forecast read: Open-Meteo hourly series keyed by name, `time` in unix seconds. */
export interface HourByHourFc {
  hourly: { time: number[]; is_day?: number[] } & Record<string, number[]>;
  elevation?: number;
}
export interface HourByHourKeyTime { at: number; label: string; tone: string; after?: string }
export interface HourByHourProps {
  fc: HourByHourFc;
  /** The selected day: its sunrise, sunset, start, snow-soften hour and first thunder hour, all unix seconds. */
  day: {
    date: string;
    sunrise: number | null;
    sunset: number | null;
    start: { at: number };
    daysEarly: number;
    softAt?: number | null;
    noFreeze?: boolean;
    thunder?: { at: number; likely?: boolean } | null;
  };
  dayLabel: string;
  nav: DayHeadNav | null;
  pt: { elevFt?: number | null };
  /** The lowest snow the route crosses, in feet; null when it has no snow legs. */
  floor: { ft: number } | null;
  legs: { floor: boolean; fromCamp: boolean };
  snowLegs: boolean;
  /** Read the wind at the summit's height (a peak route); false on waterfall ice and crag mixed, which sit low in a valley, as dayFlags. */
  aloft: boolean;
}
export default function HourByHour({ fc, day, dayLabel, nav, pt, floor, legs, snowLegs, aloft }: HourByHourProps) {
  const h = fc.hourly;
  const found = localDays(fc).find(function (d) { return d.date === day.date; });
  const endT = day.sunset != null ? day.sunset + 3600 : null;
  const idx = (found ? found.hours : []).filter(function (i: number) { return localHour(fc, i) >= (aloft ? 0 : 3) && (endT == null ? localHour(fc, i) <= 21 : h.time[i] <= endT); });
  const [sel, setSel] = useState<number | null>(null);
  if (!idx.length) return null;
  const kt: HourByHourKeyTime[] = [];
  if (day.sunrise != null) kt.push({ at: day.sunrise, label: "Sunrise", tone: C.yellow });
  // No start key time when the start box says the push is too long for one day (2+ days early): one count, day.daysEarly.
  const startOn = day.start && !(legs && legs.floor) && !(day.daysEarly >= 2);
  if (startOn) kt.push({ at: floorQ(day.start.at), label: (legs.fromCamp ? "Leave camp by" : "Start by"), after: day.daysEarly === 1 ? " (the night before)" : "", tone: C.green });
  if (snowLegs && day.softAt != null && !day.noFreeze) kt.push({ at: day.softAt, label: (floor ? "Snow at " + uElev(floor.ft) : "Snow") + " starts to soften", tone: C.amber });
  if (day.thunder) kt.push({ at: day.thunder.at, label: day.thunder.likely ? "Thunderstorms in the forecast from" : "Thunderstorms possible from", tone: C.red });
  if (day.sunset != null) kt.push({ at: day.sunset, label: "Sunset", tone: C.yellow });
  kt.sort(function (a, b) { return a.at - b.at; });
  const marksIn = function (T: number) { return kt.filter(function (k) { return k.at >= T && k.at < T + 3600; }); };
  const startI = startOn ? idx.find(function (i: number) { const st = floorQ(day.start.at); return st >= h.time[i] && st < h.time[i] + 3600; }) : null;
  const firstDay = idx.find(function (i: number) { return !h.is_day || h.is_day[i] === 1; });
  const cur = sel != null && idx.indexOf(sel) >= 0 ? sel : (startI != null ? startI : (firstDay != null ? firstDay : idx[0]));
  const v = function (k: string, i: number) { return h[k] && typeof h[k][i] === "number" && isFinite(h[k][i]) ? h[k][i] : null; } as (k: string, i: number) => number;
  const sev = function (i: number) {
    // The summit-height wind colours the hour too, as it raises the day's wind flag (review 2026-12-02).
    const g0 = v("wind_gusts_10m", i), fa = aloft ? v("wind_free_air", i) : null, g = fa != null && (g0 == null || fa > g0) ? fa : g0, code = v("weather_code", i);
    if ((g != null && g >= LIMITS.gustWarn) || (code != null && code >= 95)) return C.red;
    if ((g != null && g >= LIMITS.gustCaution) || (day.thunder && h.time[i] >= day.thunder.at && h.time[i] < day.thunder.at + 3600)) return C.amber;
    return null;
  };
  const T = h.time[cur], hr = localHour(fc, cur);
  const vis = v("visibility", cur), lowc = v("cloud_cover_low", cur);
  const fl = v("freezing_level_height", cur), cl = v("cloud_cover", cur), code = v("weather_code", cur);
  const tops = pt.elevFt != null ? pt.elevFt : groundFt(fc);
  const marks = marksIn(T);
  /* THE CHARTS (plan PR 5, Windy re-audit 2026-11-26: the crag tab draws its hours as charts you can drag, the alpine
     tab only as boxes for one hour). Three HourChartCards share the hours above: temperature with wind chill, wind with
     gusts and the wind at the summit's height, and rain/snow. Each card's readout is that hour's boxes, so a number is
     drawn once, directly above its line; the cards follow the hour picked in the row above until you drag one. */
  const at = function (i: number) {
    // Wind chill in the stronger of the 10 m wind and the summit-height wind, as the day's wind-chill flag (dayFlags).
    const t = v("temperature_2m", i), w = v("wind_speed_10m", i), fa = aloft ? v("wind_free_air", i) : null, cw = fa != null && (w == null || fa > w) ? fa : w, tf = cw === fa && fa != null ? v("temp_free_air", i) : null, wc = t != null && cw != null ? windChillF(tf != null ? tf : t, cw) : null;
    return { hr: localHour(fc, i), t: t, w: w, g: v("wind_gusts_10m", i), dir: v("wind_direction_10m", i), fa: fa, chillAloft: fa != null && cw === fa, pop: v("precipitation_probability", i), pr: v("precipitation", i), sn: v("snowfall", i), wc: wc, chilled: wc != null && t != null && t - wc >= 5 };
  };
  const all: HourRow[] = idx.map(function (i: number) { const a = at(i); return { utc: String(h.time[i]), hr: a.hr, temp: a.t, feels: null, dew: null, precip: a.pr, rh: null, pop: a.pop, cloud: null, wind: a.w, gust: a.g, windDir: a.dir }; });
  const iOf = function (row: HourRow) { return idx[all.indexOf(row)]; };
  const tempTiles = function (i: number) { const { hr, t, wc, chilled, chillAloft } = at(i); return [<Tile key="t" label="Temperature" when={"at " + clockHr(hr)} value={t != null ? uTemp(t) : NOT_MEASURED} sub={chilled ? "Wind chill " + uTemp(wc) + (chillAloft ? " in the summit-height wind" : "") : null} tone={wc != null && wc <= LIMITS.windChillWarn ? C.red : null} />]; };
  const windTiles = function (i: number) {
    const { hr, w, g, dir, fa } = at(i);
    return [<Tile key="w" label="Wind" when={"at " + clockHr(hr)} value={w != null ? uWind(w) : NOT_MEASURED} sub={dir != null ? "from the " + compass(dir) : null} />,
      <Tile key="g" label="Gusts" when={spanEnding(hr)} value={g != null ? uWind(g) : NOT_MEASURED} tone={g != null && g >= LIMITS.gustWarn ? C.red : g != null && g >= LIMITS.gustCaution ? C.amber : null} sub={g == null ? null : g >= LIMITS.gustWarn ? "past the " + uWind(LIMITS.gustWarn) + " warning line" : g >= LIMITS.gustCaution ? "past the " + uWind(LIMITS.gustCaution) + " caution line" : "strongest moment in that hour"} />,
      fa != null ? <Tile key="fa" label="At the summit's height" when={"at " + clockHr(hr)} value={uWind(fa)} tone={fa >= LIMITS.gustWarn ? C.red : fa >= LIMITS.gustCaution ? C.amber : null} sub="wind in the free air there; the gusts are 10 m over the model's smoothed ground" /> : null];
  };
  const wetTiles = function (i: number) { const { hr, pop, pr, sn } = at(i); return [<Tile key="r" label={sn != null && sn >= 0.05 ? "Snow" : "Rain"} when={spanEnding(hr)} value={sn != null && sn >= 0.05 ? uSnowfall(sn) : pr == null ? NOT_MEASURED : pr === 0 ? "None" : uPrecip(pr)} tone={(sn > 0 || pr > 0) ? C.blue : null} sub={pop != null ? pop + "% chance of precipitation" : null} />]; };
  const num = function (x: number | null) { return x != null; };
  const TS = idx.map(function (i: number) { return uTempN(at(i).t); }), WC = idx.map(function (i: number) { const a = at(i); return a.chilled ? uTempN(a.wc) : null; });
  const WS = idx.map(function (i: number) { return uWindN(at(i).w); }), GS = idx.map(function (i: number) { return uWindN(at(i).g); }), FA = idx.map(function (i: number) { return uWindN(at(i).fa); });
  const PR = idx.map(function (i: number) { const p = at(i).pr; return p == null ? null : uImp() ? p : p * MM_PER_IN; });
  const tv = TS.concat(WC).filter(num) as number[], wv = WS.concat(GS, FA).filter(num) as number[], prMax = Math.max.apply(null, PR.map(function (x: number | null) { return x || 0; }));
  // A dry day draws no empty rain chart: its one box joins the sky's. A one-hour day draws no chart: its boxes stand alone.
  const selIdx = idx.indexOf(cur), anyFa = FA.some(num), anyWc = WC.some(num);
  return <div style={{...(BOX),background:"none",border:"none",borderRadius:0,boxShadow:"none",paddingLeft:0,paddingRight:0}}>
    <DayHead title="HOUR BY HOUR" dayLabel={dayLabel} nav={nav} />
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>{kt.map(function (k, j) { return <span key={j} style={{ fontSize: 12, fontWeight: 700, color: C.text, background: C.surface, border: "1px solid " + k.tone + "99", borderRadius: 20, padding: "4px 12px", lineHeight: 1.3 }}>{k.label + " " + clockOf(fc, k.at) + (k.after || "")}</span>; })}</div>
    <div style={{ marginBottom: 8 }}><HourStepper index={idx.indexOf(cur)} count={idx.length} onPick={function (j: number) { setSel(idx[j]); }} label={function (j: number) { return clockHr(localHour(fc, idx[j])); }}>{idx.map(function (i: number) {
      const on = i === cur, sv = sev(i), mk = marksIn(h.time[i]).length;
      return <button key={h.time[i]} onClick={function () { setSel(i); }} aria-pressed={on} aria-label={clockHr(localHour(fc, i)) + (sv === C.red ? ", strong wind or thunderstorm in the forecast" : sv ? ", caution" : "") + (mk ? ", a key time falls in this hour" : "")} style={{ flex: "0 0 auto", minWidth: 58, minHeight: 44, boxSizing: "border-box", padding: "8px 8px 8px", borderRadius: 8, border: "1px solid " + (on ? C.brand : C.border), background: on ? "transparent" : "transparent", color: on ? C.text : C.textSub, fontSize: 12, fontWeight: on ? 800 : 600, cursor: "pointer" }}>
        {clockHr(localHour(fc, i))}
        <span style={{ display: "block", height: 8, lineHeight: "8px", marginTop: 2 }}>{sv ? <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: "50%", background: sv, margin: "0 1.5px" }} /> : null}{mk ? <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: 2, background: C.blue, margin: "0 1.5px" }} /> : null}</span>
      </button>;
    })}</HourStepper></div>
    <div>
      <div aria-live="polite" style={{ fontSize: 16, fontWeight: 800, color: C.text }}>{dayLabel + " · " + clockHr(hr)}{cl != null ? <span style={{ fontSize: 12, fontWeight: 600, color: C.textMuted }}>{"  ·  cloud " + Math.round(cl) + "%"}</span> : null}</div>
      {marks.length ? <div style={{ fontSize: 12, color: C.text, marginTop: 3 }}>{marks.map(function (k) { return k.label + " " + clockOf(fc, k.at) + (k.after || ""); }).join(" · ")}</div> : null}
      {code != null && code >= 95 ? <div style={{ fontSize: 13, fontWeight: 700, color: C.red, marginTop: 3 }}>Thunderstorms in the forecast this hour</div> : null}
      {all.length >= 2 ? <>
        {tv.length ? <HourChartCard all={all} selIdx={selIdx} title="Temperature" series={([{ name: "Temp", vals: TS, color: C.brand }] as HourSeries[]).concat(anyWc ? [{ name: "Wind chill", vals: WC, color: C.text, dash: "5 4" }] : [])} lo={Math.floor(Math.min.apply(null, tv))} hi={Math.ceil(Math.max.apply(null, tv))} axisFmt={function (x: number) { return x + "°"; }} readout={function (row: HourRow) { return tempTiles(iOf(row)); }} /> : null}
        {wv.length ? <HourChartCard all={all} selIdx={selIdx} title={anyFa ? "Wind, gusts and the summit's height" : "Wind and gusts"} series={([{ name: "Wind", vals: WS, color: C.brand }, { name: "Gusts", vals: GS, color: C.brand, dash: "5 4" }] as HourSeries[]).concat(anyFa ? [{ name: "Summit", vals: FA, color: C.text }] : [])} lo={0} hi={Math.max(10, Math.ceil(Math.max.apply(null, wv)))} axisFmt={function (x: number) { return String(x); }} readout={function (row: HourRow) { return windTiles(iOf(row)); }} /> : null}
        {prMax > 0 ? <HourChartCard all={all} selIdx={selIdx} title={"Rain and snow, melted (" + (uImp() ? "inches" : "mm") + ")"} series={[]} lo={0} hi={Math.max(uImp() ? 0.04 : 1, prMax)} axisFmt={function (x: number) { return x === 0 ? "0" : uImp() ? x.toFixed(2) : x.toFixed(1); }} bars={{ name: "Rain", vals: PR, color: C.blue }} readout={function (row: HourRow) { return wetTiles(iOf(row)); }} /> : null}
      </> : <><TileGroup title="Temperature">{tempTiles(cur)}</TileGroup><TileGroup title="Wind">{windTiles(cur)}</TileGroup></>}
        <TileGroup title={all.length >= 2 && prMax > 0 ? "Sky" : "Precipitation and sky"}>{all.length >= 2 && prMax > 0 ? null : wetTiles(cur)}<Tile label="Visibility" when={"at " + clockHr(hr)} value={vis != null ? visText(vis) : NOT_MEASURED} tone={vis != null && vis < LIMITS.fogM ? C.amber : null} sub={vis == null ? null : vis < LIMITS.fogM ? "Fog: under " + visText(LIMITS.fogM) : vis < 2000 ? "Mist range (about " + visText(LIMITS.fogM) + " to " + visText(2000) + ")" : null} />
        <Tile label="Low cloud" when={"at " + clockHr(hr)} value={lowc != null ? Math.round(lowc) + "%" : NOT_MEASURED} sub={lowc == null ? null : "cloud in the layers up to about " + (uImp() ? "10,000 ft" : "3 km") + " up; the route may sit in or above them"} />
        <Tile label="Freezing level" when={"at " + clockHr(hr)} value={fl != null ? uElev(Math.round(fl / 100) * 100) : NOT_MEASURED} sub={fl == null || tops == null ? null : "Air at " + uElev(tops) + " is " + (fl > tops ? "above" : "below") + " 0 °C" + (snowLegs && floor ? "; at the lowest snow you cross (" + uElev(floor.ft) + ") it is " + (fl > floor.ft ? "above" : "below") + " 0 °C" : "")} wide /></TileGroup>
    </div>
    <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.5, marginTop: 8 }}>Modelled temperatures; often off by {uTempDelta(3)}–{uTempDelta(5)}°, up to {uTempDelta(9)}° in winter, usually too cold.</div>
  </div>;
}
