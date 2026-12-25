// The forecast FETCHES: the Safety tab's WeatherPanel, the crag and alpine Conditions cards, and the
// Best day tile. The URLs and the reasons for each parameter are documented beside each reader.
// A forecast is NEVER saved for offline use: it is out of date within hours, and a saved one read as
// today's is worse than none (owner, 2026-10-21). Offline, every forecast surface says it could not load.
import { FT_PER_M, MM_PER_IN } from "./unitFactors.js";
import { monthlyClimate, mergeMeasuredRain } from "./conditionsScore.js";


/* ONE MODEL CHAIN, so a forecast does not jump between visits. Open-Meteo's default (`best_match`) in the
   US is HRRR for two days and then GFS ALONE, one deterministic run that swings with every update.
   Measured 2026-10-21 (8 WA points, 30 days, Open-Meteo previous-runs API, 2 m temperature): for the same
   hour, the run 5 days earlier and the latest run differed by 10 F or more in 12.0% of hours on GFS,
   0.7% on the NWS's National Blend of Models (NBM: ~30 models blended and bias-corrected, what NWS
   forecasters start from), 0.9% on ECMWF; median 4.4 F vs 2.1 F vs 2.0 F. So NBM leads, and the
   default fills, hour by hour and field by field, whatever NBM does not publish: anywhere outside the
   lower 48, past day ~11, and the freezing level, UV, low cloud and visibility past day 4.
   Asked for together, Open-Meteo suffixes every series with its model; this folds them back into the
   plain names every reader already uses. Where only ONE model answers (Alaska) nothing is suffixed. */
export const NBM = "ncep_nbm_conus";
export const BLEND = "&models=" + NBM + ",best_match";

/* NBM STOPS COOLING ABOVE 3,500 m (2026-11-26 audit; back-test 2026-12-02). Open-Meteo's `elevation=` cools ECMWF, ICON,
   GEM and the UK model by a fixed 6.5 C per km (measured at Rainier, 3,500 m to 4,392 m: -5.8 C each), but NBM got
   1.5 C WARMER over the same climb, so Rainier's summit printed about 12 F above all six models and NWS. Against
   weather-balloon soundings (Nov 2026, 56-59 each) NBM's bias at Rainier went from -4.1 F at 11,483 ft to +5.8 F at
   14,409 ft; at Mt Elbert it held at -3 F, and below 3,500 m NBM had the lowest error of every candidate at 12 stations
   (MAE 3.2 F vs 3.5-3.6) and the least run-to-run swing. So: up to NBM_TOP_M the forecast is read at the point's own
   height; above it, at NBM_TOP_M, and every temperature is cooled by the same 6.5 C/km the other models use for the
   rest of the climb. `heightRead(elevFt)` -> { reqM, shiftF }: the height to ask for (metres, or null) and the F to ADD. */
export const NBM_TOP_M = 3500;
export const LAPSE_F_PER_KM = 6.5 * 9 / 5;
export function heightRead(elevFt) {
  if (elevFt == null || !isFinite(elevFt)) return { reqM: null, shiftF: 0 };
  const m = elevFt / FT_PER_M;
  return m > NBM_TOP_M ? { reqM: NBM_TOP_M, shiftF: -((m - NBM_TOP_M) / 1000) * LAPSE_F_PER_KM } : { reqM: Math.round(m), shiftF: 0 };
}
/* EVERYTHING BUT TEMPERATURE AT THE SUMMIT'S OWN HEIGHT (review 2026-12-02). Open-Meteo's `elevation=` does more than
   cool: it picks which grid cell answers. At Denali (no NBM in Alaska: ECMWF) the read at 3,500 m gave a 10 m gust of 71 mph
   where the summit's own height gave 17, and flagged a wind warning; at Rainier and Whitney the two heights differ by a
   few mph. So above NBM_TOP_M a second read at the summit's height supplies the wind, gusts, rain, snow and weather code
   (TRUE_HEIGHT_VARS), laid on the main read's hours by time stamp; only the temperatures come from the 3,500 m read.
   `trueHeightUrl(url, hr, elevFt)` is that second read's address, or null when none is needed. */
export const TRUE_HEIGHT_VARS = ["wind_speed_10m", "wind_direction_10m", "wind_gusts_10m", "wind_speed_80m", "wind_direction_80m", "precipitation", "rain", "showers", "snowfall", "weather_code", "precipitation_probability", "cloud_cover", "cloud_cover_low", "visibility"];
export function trueHeightUrl(url, hr, elevFt) {
  if (!hr || !hr.shiftF || elevFt == null || !isFinite(elevFt)) return null;
  const m = /[?&]hourly=([^&]*)/.exec(url);
  const vars = m ? m[1].split(",").filter(function (v) { return TRUE_HEIGHT_VARS.indexOf(v) >= 0; }) : [];
  if (!vars.length) return null;
  return url.replace("&elevation=" + hr.reqM, "&elevation=" + Math.round(elevFt / FT_PER_M)).replace(m[0], m[0].charAt(0) + "hourly=" + vars.join(",")).replace(/&daily=[^&]*/, "");
}
/* Lay the summit-height read's series onto the main read, hour by hour by time stamp; an hour it lacks keeps the main read's. */
export function atTrueHeight(j, side) {
  const s = side && side.hourly, h = j && j.hourly;
  if (!s || !Array.isArray(s.time) || !h) return j;
  const at = {};
  s.time.forEach(function (t, i) { at[t] = i; });
  Object.keys(s).forEach(function (k) {
    if (k === "time" || TRUE_HEIGHT_VARS.indexOf(k) < 0 || !Array.isArray(s[k])) return;
    const own = Array.isArray(h[k]) ? h[k] : null, sk = s[k];
    h[k] = h.time.map(function (t, i) { const x = at[t] != null ? sk[at[t]] : null; return x != null ? x : own ? own[i] : null; });
  });
  if (j.hourly_units && side.hourly_units && side.hourly_units.visibility) j.hourly_units.visibility = side.hourly_units.visibility;
  return j;
}
/* RAIN THAT FALLS BELOW FREEZING IS SNOW (review 2026-12-02). Above NBM_TOP_M the model splits rain from snow by ITS
   temperature, which NBM reads too warm there (the reason for the shift above): on a near-freezing summer day it can
   call summit precipitation rain. After the shift, an hour at 32 F or colder moves its rain and showers into snowfall,
   at the read's OWN snow-to-water ratio (the blend ran about 15:1 at Whitney and Rainier, review 2026-12-02; 7:1 halved
   the converted hours), from its snowing hours, held to 5-20 and 10 when it snowed nowhere. Its weather code turns to the
   matching snow code, so no hour reads "rain" over a snow total. Only on a shifted read. */
export const SNOW_CODE = { 51: 71, 53: 73, 55: 75, 56: 71, 57: 75, 61: 71, 63: 73, 65: 75, 66: 71, 67: 75, 80: 85, 81: 86, 82: 86 };
export function snowRatio(h) {
  let sn = 0, wa = 0;
  (h.time || []).forEach(function (_, i) {
    const s = h.snowfall ? h.snowfall[i] : null, p = h.precipitation ? h.precipitation[i] : null, r = (h.rain ? h.rain[i] || 0 : 0) + (h.showers ? h.showers[i] || 0 : 0);
    if (typeof s === "number" && s > 0 && typeof p === "number" && p > 0 && !(r > 0)) { sn += s; wa += p; }
  });
  return wa >= 0.05 ? Math.min(20, Math.max(5, sn / wa)) : 10;
}
/* SNOW TIED TO ITS OWN WATER (audit 2026-12-02): the blend takes NBM's snowfall and its precipitation as separate
   fields, and NBM's snow ran 30-50 in per inch of its own water at Mummy II, South Sister and the Tetons -- new-snow
   warnings NWS's own amounts would not raise, and snow on hours with no water at all. Per 6-hour block, snow is held
   to the block's water times a ratio that grows as it gets colder (Kuchera's, on the coldest 2 m temperature; never
   under 10:1, 12:1 at 28 F, at most 20:1). Hours are scaled together, so the timing within the block stands. */
export function snowCapRatio(tF) {
  const k = (tF - 32) * 5 / 9 + 273.15, r = k > 271.16 ? 12 + 2 * (271.16 - k) : 12 + (271.16 - k);
  return Math.max(10, Math.min(20, r)); // never under the classic 10:1: NWS ran about 12:1 at 30-32 F (audit 2026-12-02)
}
export function capSnowToWater(j) {
  const h = j && j.hourly;
  if (!h || !Array.isArray(h.snowfall) || !Array.isArray(h.precipitation) || !Array.isArray(h.time)) return j;
  for (let a = 0; a < h.time.length; a += 6) {
    let sn = 0, wa = 0, tmin = Infinity;
    for (let i = a; i < Math.min(a + 6, h.time.length); i++) {
      // The SNOW's water only: rain in the block is not snow, and frozenToSnow adds it later (review 2026-12-02: counted twice).
      sn += h.snowfall[i] || 0; wa += Math.max(0, (h.precipitation[i] || 0) - (h.rain ? h.rain[i] || 0 : 0) - (h.showers ? h.showers[i] || 0 : 0));
      const t = h.temperature_2m ? h.temperature_2m[i] : null;
      if (typeof t === "number" && t < tmin) tmin = t;
    }
    const cap = wa * snowCapRatio(isFinite(tmin) ? tmin : 32);
    if (sn > cap + 1e-9) { const f = sn > 0 ? cap / sn : 0; for (let i = a; i < Math.min(a + 6, h.time.length); i++) if (typeof h.snowfall[i] === "number") h.snowfall[i] *= f; }
  }
  return j;
}
export function frozenToSnow(j, hr) {
  const h = j && j.hourly;
  if (!h || !hr || !hr.shiftF || !Array.isArray(h.temperature_2m)) return j;
  const ratio = snowRatio(h);
  h.time.forEach(function (_, i) {
    const t = h.temperature_2m[i];
    if (typeof t !== "number" || t > 32) return;
    const r = (h.rain ? h.rain[i] || 0 : 0) + (h.showers ? h.showers[i] || 0 : 0);
    if (!(r > 0)) return;
    if (h.rain) h.rain[i] = 0;
    if (h.showers) h.showers[i] = 0;
    if (h.snowfall) h.snowfall[i] = (h.snowfall[i] || 0) + r * ratio;
    if (h.weather_code && SNOW_CODE[h.weather_code[i]] != null) h.weather_code[i] = SNOW_CODE[h.weather_code[i]];
  });
  return j;
}
/* A side read that settles to {ok, j} -- `ok` false when it failed or ran past `ms` -- so the caller can tell "no answer"
   from "answered nothing", and not keep a forecast that is missing a part. */
export function sideRead(p, ms) {
  return within(p.then(function (j) { return { ok: true, j: j }; }), ms).then(function (x) { return x || { ok: false, j: null }; });
}
/* ...and applied to a blended response: the temperature series shift, and `elevation` is set back to the height the
   forecast now stands for (the card's "Read at" line and the NWS height shift read it). Freezing level is a height
   above sea level and is not touched. */
export function shiftToHeight(j, hr, elevFt) {
  if (!j || !j.hourly || !hr.shiftF) return j;
  ["temperature_2m", "apparent_temperature", "dew_point_2m"].forEach(function (k) {
    const a = j.hourly[k];
    if (Array.isArray(a)) j.hourly[k] = a.map(function (v) { return typeof v === "number" ? v + hr.shiftF : v; });
  });
  j.elevation = elevFt / FT_PER_M;
  return j;
}

/* WIND AT THE SUMMIT'S HEIGHT (back-test 2026-12-02). The 10 m wind is read over each model's smoothed ground, far below
   a summit: at Mt Washington's summit (observed mean 40 mph, gusts 44) the models' 10 m wind was 28-34 mph low, while
   the wind in the free air at the summit's height was 13 mph low and tracked the observed gusts better (r 0.88 vs 0.75).
   At the exposed Colorado passes (11-12,000 ft) the observed gust was about 1.0 x the free-air wind (median 0.88-1.13).
   So alpine reads ask for the wind and height of the pressure levels, and `freeAirSeries` interpolates the wind at
   `elevFt` hour by hour (mph). Null where the summit is below the lowest level, ABOVE the highest, or a level is
   missing: never guessed (review 2026-12-02: above 500 hPa, ~18,000 ft, it used to hand back 500 hPa's wind as the
   summit's, so 400 and 300 hPa, ~23,500 and ~30,000 ft, are read now). `v` reads another variable the same way
   ("temperature": the free air's temperature, F); `sfx` reads one model's series out of a multi-model response. */
// 925 hPa (~2,500 ft) added (owner, 2026-12-09, round 6): from 850 hPa up, every summit below ~5,000 ft -- Huntington Ravine,
// much of the Northeast -- got no summit-height wind at all. GFS, ECMWF and ICON all serve it (checked live 2026-12-09).
export const FREE_AIR_LEVELS = [925, 850, 700, 600, 500, 400, 300];
export const FREE_AIR_VARS = FREE_AIR_LEVELS.map(function (p) { return "wind_speed_" + p + "hPa,geopotential_height_" + p + "hPa"; }).join(",");
export function freeAirSeries(j, elevFt, v, sfx) {
  const h = j && j.hourly, vr = v || "wind_speed", sf = sfx ? "_" + sfx : "";
  if (!h || !Array.isArray(h.time) || elevFt == null || !isFinite(elevFt)) return null;
  // `precipitation_unit=inch` turns geopotential height into FEET too (hourly_units "ft", checked live 2026-12-02), so read the unit.
  // Any level's unit, not 700 hPa's alone: a model without that key would otherwise read feet as metres (review 2026-12-02).
  const u = (j.hourly_units && FREE_AIR_LEVELS.map(function (p) { return j.hourly_units["geopotential_height_" + p + "hPa" + sf]; }).filter(Boolean)[0]) || "m";
  const zT = u === "ft" ? elevFt : elevFt / FT_PER_M;
  const out = h.time.map(function (_, i) {
    const lv = FREE_AIR_LEVELS.map(function (p) { const w = h[vr + "_" + p + "hPa" + sf], z = h["geopotential_height_" + p + "hPa" + sf]; return { w: w ? w[i] : null, z: z ? z[i] : null }; })
      .filter(function (x) { return typeof x.w === "number" && typeof x.z === "number"; }).sort(function (a, b) { return a.z - b.z; });
    if (lv.length < 2 || zT < lv[0].z || zT > lv[lv.length - 1].z) return null;
    for (let k = 1; k < lv.length; k++) if (zT <= lv[k].z) { const a = lv[k - 1], b = lv[k]; return a.w + (b.w - a.w) * (zT - a.z) / (b.z - a.z); }
    return null;
  });
  return out.some(function (x) { return x != null; }) ? out : null;
}

/* THE MIDDLE OF THREE MODELS' FREE AIR (accuracy audit 2026-12-02: the free-air wind came from best_match alone, which
   is GFS, and at Rainier GFS said 68 mph on a day ECMWF said 48 and ICON 39, then 19 on a day the others said 38-42).
   GFS, ECMWF and ICON each give the wind and temperature at every pressure level; each is interpolated to the summit
   and the hour takes the MIDDLE of the three (the mean of two when only two answer, one alone is not taken -- the
   main read's GFS series is the fallback then). Returns {wind, temp} on `j`'s own hours, matched by time stamp; null
   when the read fails, so the caller keeps what it had. */
export const FREE_AIR_MODELS = ["gfs_seamless", "ecmwf_ifs025", "icon_seamless"];
export function fetchFreeAirMiddle(lat, lng, elevFt) {
  const vars = FREE_AIR_LEVELS.map(function (p) { return "wind_speed_" + p + "hPa,temperature_" + p + "hPa,geopotential_height_" + p + "hPa"; }).join(",");
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + (+lat).toFixed(4) + "&longitude=" + (+lng).toFixed(4) + "&hourly=" + vars + "&models=" + FREE_AIR_MODELS.join(",") + "&forecast_days=7&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=auto&timeformat=unixtime";
  return fetch(url).then(function (r) { if (!r.ok) throw new Error("free air " + r.status); return r.json(); }).then(function (j) { return freeAirMiddle(j, elevFt); });
}
export function freeAirMiddle(j, elevFt) {
  if (!j || !j.hourly || !Array.isArray(j.hourly.time)) return null;
  const mid = function (vr) {
    const per = FREE_AIR_MODELS.map(function (m) { return freeAirSeries(j, elevFt, vr, m); }).filter(Boolean);
    if (per.length < 2) return null;
    const byT = {};
    j.hourly.time.forEach(function (t, i) {
      const xs = per.map(function (s) { return s[i]; }).filter(function (x) { return typeof x === "number" && isFinite(x); }).sort(function (a, b) { return a - b; });
      if (xs.length >= 2) byT[t] = xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2;
    });
    return byT;
  };
  const wind = mid("wind_speed"), temp = mid("temperature");
  return wind || temp ? { wind: wind, temp: temp } : null;
}
/* Lay a {time: value} map onto `j`'s hours; null when it covers none of them. */
export function onHours(j, byT) {
  if (!byT) return null;
  const out = j.hourly.time.map(function (t) { return typeof byT[t] === "number" ? byT[t] : null; });
  return out.some(function (x) { return x != null; }) ? out : null;
}
/* A promise that settles to null after `ms` when `p` has not: a slow optional read must not hold up the one it rides with. */
export function within(p, ms) {
  return Promise.race([p.then(null, function () { return null; }), new Promise(function (res) { setTimeout(function () { res(null); }, ms); })]);
}
export function blendModels(j) {
  ["hourly", "daily"].forEach(function (s) {
    const o = j && j[s], u = j && j[s + "_units"];
    if (!o) return;
    Object.keys(o).forEach(function (k) {
      const m = /^(.*)_best_match$/.exec(k);
      if (!m) return;
      const nk = m[1] + "_" + NBM, a = o[nk], b = o[k];
      o[m[1]] = Array.isArray(a) && Array.isArray(b) ? b.map(function (v, i) { return a[i] != null ? a[i] : v; }) : b;
      delete o[k]; delete o[nk];
      if (u) { u[m[1]] = u[k] != null ? u[k] : u[nk]; delete u[k]; delete u[nk]; }
    });
  });
  return j;
}

/* The forecast grid publishes the HEIGHT its temperatures are for (`properties.elevation`, metres). A point
   higher than that cell is colder by the standard lapse rate: 6.5 C per km = 3.57 F per 1,000 ft (the ICAO
   standard atmosphere; real lapse varies with inversions, so this is an average, not a measurement).
   Returns the shift in F to ADD to the grid's temperatures: negative for a point above its cell, 0 when
   either height is unknown -- an unknown height is never guessed. Measured 2026-10-14: summit cells sit
   150-850 m below the summit pin, i.e. up to 9 F of difference that is height, not forecast. */
export function nwsHeightShiftF(nwsJson, pointElevFt) {
  const e = nwsJson && nwsJson.properties && nwsJson.properties.elevation;
  const cellM = e && typeof e.value === "number" && /:m$/.test(e.unitCode || "") ? e.value : null;
  if (cellM == null || pointElevFt == null || !isFinite(pointElevFt)) return 0;
  return -((pointElevFt - cellM * FT_PER_M) / 1000) * 3.57;
}

/* THE PANEL'S FORECAST AT ONE POINT (the Conditions tab's "Forecast at key points" / "Forecast at the crag").
   Resolves AS SOON AS Open-Meteo answers, to { om, more }: `om` is the forecast every tile is drawn from,
   and `more` a promise of [nws, met], the two second opinions that only add a "differs" line under a day.
   SPEED (owner note, 2026-11-25: "Forecast still takes a while to load"). Measured that day on the live
   site: the panel's read began only when Conditions was tapped, waited for ALL THREE services (the NWS
   one is two requests in a row and ~200 KB per point), and started again from nothing every time the
   climber came back to the tab, because a sub-tab switch unmounts the panel. Now:
     - one read per point is SHARED for FORECAST_SHARE_MS, so returning to the tab, or to the climb, draws
       at once (memory only: a forecast is never saved on the device, see the top of this file);
     - the route page starts it when a climb OPENS (RouteDetail.jsx), so it is usually back before the
       climber reaches Conditions, and the panel joins that same read;
     - the panel draws from Open-Meteo alone and folds the second opinions in when they land, so a slow
       NWS never holds the week. Either one failing is null, exactly as before.
   Open-Meteo is required: no hourly series throws, and a failed read is dropped at once, so the next
   visit really asks again. */
/** @type {Record<string, { p: Promise<{ om: any, more: Promise<[any, any]> }>, at: number }>} */
const _ptShared = {};
const FORECAST_SHARE_MS = 10 * 60e3;
/** @param {{ lat: number, lng: number, elev?: number | null }} w @returns {Promise<{ om: any, more: Promise<[any, any]> }>} */
/* LOCAL CLOCK ACROSS A CLOCK CHANGE (review 2026-12-02): with timezone=auto Open-Meteo labels EVERY hour with the
   offset in force when it is asked -- measured: Washington on 2026-11-01, the day PDT ended, "00:00" was 08:00 UTC, which
   is 1 AM PDT. So every day of the 16 past a change read an hour off. Each label is turned back into its instant (by the
   response's own offset) and written again on the point's real clock (its `timezone`, through Intl). A fall-back day
   then has its repeated hour twice, a spring-forward day skips one, as a wall clock does. Unchanged when Intl cannot. */
export function zoneLocalTimes(j) {
  const h = j && j.hourly, t = h && h.time;
  if (!Array.isArray(t) || !t.length || typeof t[0] !== "string" || !j.timezone) return j;
  let f = null;
  try { f = new Intl.DateTimeFormat("en-US", { timeZone: j.timezone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch (e) { return j; }
  const off = (j.utc_offset_seconds || 0) * 1000;
  h.time = t.map(function (s) {
    const ms = Date.parse(s + ":00Z") - off;
    if (!isFinite(ms)) return s;
    const p = {};
    for (const x of f.formatToParts(new Date(ms))) p[x.type] = x.value;
    return p.year + "-" + p.month + "-" + p.day + "T" + String(parseInt(p.hour, 10) % 24).padStart(2, "0") + ":" + p.minute;
  });
  return j;
}
export function fetchForecastRaw(w) {
  const k = (+w.lat).toFixed(4) + "," + (+w.lng).toFixed(4) + "," + (w.elev != null ? Math.round(w.elev) : ""), had = _ptShared[k];
  if (had && Date.now() - had.at < FORECAST_SHARE_MS) return had.p;
  const hr = heightRead(w.elev); // above NBM_TOP_M: read at it, cooled by the standard lapse (heightRead)
  const omUrl = "https://api.open-meteo.com/v1/forecast?latitude=" + w.lat + "&longitude=" + w.lng + (hr.reqM != null ? "&elevation=" + hr.reqM : "") + "&hourly=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,wind_speed_80m,wind_direction_80m,wind_gusts_10m,precipitation_probability,precipitation,snowfall,freezing_level_height,uv_index&forecast_days=16&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=auto" + BLEND;
  const nwsPromise = fetch("https://api.weather.gov/points/" + w.lat.toFixed(4) + "," + w.lng.toFixed(4)).then(function (r) { return r.ok ? r.json() : null; }).then(function (pj) { return pj ? fetch(pj.properties.forecastGridData).then(function (r) { return r.ok ? r.json() : null; }) : null; }).catch(function () { return null; });
  const metPromise = fetch("https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=" + w.lat.toFixed(4) + "&lon=" + w.lng.toFixed(4) + (w.elev != null ? "&altitude=" + Math.round(w.elev / FT_PER_M) : "")).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  const more = Promise.all([nwsPromise, metPromise]);
  // Above NBM_TOP_M everything but temperature from the summit's own height (trueHeightUrl, review 2026-12-02).
  const tu = trueHeightUrl(omUrl, hr, w.elev), side = tu ? sideRead(fetch(tu).then(function (r) { if (!r.ok) throw new Error("summit read " + r.status); return r.json(); }).then(blendModels), 10000) : Promise.resolve({ ok: true, j: null });
  const p = fetch(omUrl).then(function (r) { return r.json(); }).then(blendModels).then(function (om) { return side.then(function (s) { if (!s.ok && om) om.partial = true; atTrueHeight(om, s.j); return zoneLocalTimes(frozenToSnow(capSnowToWater(shiftToHeight(om, hr, w.elev)), hr)); }); }).then(function (om) {
    const h = om && om.hourly;
    if (!h || !h.temperature_2m || !h.time) throw new Error("no data");
    return { om: om, more: more };
  });
  _ptShared[k] = { p: p, at: Date.now() };
  p.catch(function () { if (_ptShared[k] && _ptShared[k].p === p) delete _ptShared[k]; });
  // A read whose summit-height part failed is shown, but not shared: the next section reads it again.
  p.then(function (x) { if (x.om.partial && _ptShared[k] && _ptShared[k].p === p) delete _ptShared[k]; }, function () {});
  return p;
}

/* THE CRAG FORECAST, for the conditions score (lib/conditionsScore.js) on sport, trad, top-rope and
   bouldering routes. One request at the CRAG's own coordinate (the area the route is filed on), so
   it needs no placed waypoints — which is what most crag routes lack. It differs from the panel's
   fetch in what friction and drying need:
     relative_humidity_2m, dew_point_2m  friction, and condensation (air at its dew point);
     cloud_cover, is_day                  whether a sunny-aspect wall is in sun, and daylight;
                                          cloud cover is also charted hour by hour and averaged
                                          over each day's daylight;
     apparent_temperature,                what the hourly chart and the day-by-day list show
       wind_direction_10m                 beside the temperature and the wind (not scored);
     daily sunrise, sunset                the Sun on the wall section;
     past_days=14                         the rain that already fell: how wet the rock is NOW, and
                                          the 7- and 14-day totals the seepage risk reads;
     forecast_days=7                      the strip the card shows (the reliable part of the range);
     timeformat=unixtime                  each hour is an instant placed in the crag's `timezone`,
                                          so a daylight-saving change mid-series is not an hour off.
   Same canonical units as the panel (F, mph, inch) and converted only at display. */
/* MEASURED PAST RAIN — what actually fell at the crag over the past four days, so "is the rock still wet"
   rests on a measurement where one exists, not on the forecast model's memory of its own forecast.
   Tried in order (owner-approved 2026-10-15; measured in PR notes):
     1. A radar-and-gauge analysis in 6-hour totals (ECCC HRDPA, 2.5 km). Covers Canada and the northern
        United States — WA, OR, KY, WV, WI, NY answered; the South, the Southwest, California and Colorado
        do not. It put the 2026-10-09 storm at Index on the hours the gauges measured.
     2. An hourly radar-and-gauge analysis (NCEP Stage IV, served by Iowa State), but ONLY east of 104°W:
        in the West its hours are split out of 6-hour totals, and at Index it put that storm 18 h late.
     3. Neither: null, and the score keeps the forecast model's past rain, as it always did.
   A time not yet analysed is UNAVAILABLE (left to the model), never zero. A failed or slow request is
   null: the score falls back to the model, it never reads as "no rain". */
/* MEASURED_ANSWER_MS: the rain analysis answers with what it has by then (see fetchHrdpa); MEASURED_TIMEOUT_MS: the
   whole measured read, the hourly analysis further east included, gives up and leaves the past rain to the model. */
const MEASURED_HOURS = 96, MEASURED_ANSWER_MS = 2500, MEASURED_TIMEOUT_MS = 4000, STAGE4_EAST_OF = -104;
function hrdpaWindow(lat, lng, endMs, layer) {
  const b = [(+lat - 0.01).toFixed(4), (+lng - 0.01).toFixed(4), (+lat + 0.01).toFixed(4), (+lng + 0.01).toFixed(4)].join(",");
  const url = "https://geo.weather.gc.ca/geomet?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS=" + layer + "&QUERY_LAYERS=" + layer + "&CRS=EPSG:4326&BBOX=" + b + "&WIDTH=3&HEIGHT=3&I=1&J=1&INFO_FORMAT=application/json&TIME=" + new Date(endMs).toISOString().slice(0, 19) + "Z";
  // -> mm, or "out" (the point is outside the analysis), or null (that time is not analysed yet / failed).
  return fetch(url).then(function (r) { return r.ok ? r.text() : null; }).then(function (t) {
    if (!t || t.charAt(0) === "<") return null;
    let j; try { j = JSON.parse(t); } catch (e) { return null; }
    const f = j && j.features && j.features[0];
    if (!f) return "out";
    const v = f.properties && f.properties.value;
    return typeof v === "number" && isFinite(v) && v >= 0 ? v : null;
  }, function () { return null; });
}
function fetchHrdpa(lat, lng, now) {
  const last = Math.floor(now / 216e5) * 216e5, ends = [];
  for (let e = last; e > now - MEASURED_HOURS * 3600e3; e -= 216e5) ends.push(e);
  /* SPEED (owner, 2026-11-18: "why does conditions take a while to load?"). The score waits for this read
     so it is drawn ONCE and never changes under the climber, so the read itself has to be quick. The
     server takes one window per request (a TIME list, a range and two LAYERS are all refused, checked
     2026-11-18) and speaks HTTP/1.1, so a browser sends six at a time. It used to be a probe, then
     fifteen windows, then the preliminary layer for whichever lacked a final value: five rounds, measured
     1.1-2.4 s. Now: every window at once, the preliminary asked ALONGSIDE the newest (the only one
     measured without a final value), and a window's FINAL value kept on this device, because a finished
     analysis of a past six hours does not change. A return visit asks only for the windows since.
     "Outside the analysis" is kept too (30 days: the grid does not move), so a crag in the South or the
     Southwest asks nothing after its first visit. A preliminary value is never kept.
     STILL SLOW (owner, 2026-11-25: "Conditions score is slow still"). Measured 2026-11-25 at fresh points,
     six at a time: the seventeen requests took 0.47-1.65 s while the forecast itself took 0.05-0.43 s, and
     ONE straggler held the whole score: single windows took up to 6 s, and the read waited for the last
     window or 8 s. So the read now ANSWERS AT A DEADLINE with the windows that are back (a window still
     out keeps the model's rain for its six hours, as a missing window always has), and the stragglers are
     still kept on the device when they land, so the next visit has them. And when the NEWEST window says
     the crag is outside the analysis, the read answers "none" at once instead of waiting for fifteen more
     "outside" answers, so the hourly analysis further east starts ~1 s sooner on a first visit. */
  const key = HRDPA_KEY + (+lat).toFixed(3) + "," + (+lng).toFixed(3), saved = hrdpaSaved(key), had = saved.mm || {}, fin = {};
  if (typeof saved.out === "number" && saved.out > now - HRDPA_OUT_TTL) return Promise.resolve(null);
  /** @type {(number|string|null|undefined)[]} */
  const vals = new Array(ends.length);
  let left = ends.length;
  /** @type {(v: {kind: string, windows: {end: number, hours: number, inch: number}[]} | null) => void} */
  let answer = function () {};
  const answered = new Promise(function (res) { answer = res; });
  const windowsSoFar = function () {
    const windows = [];
    vals.forEach(function (v, i) { if (typeof v === "number") windows.push({ end: ends[i], hours: 6, inch: v < 0.1 ? 0 : v / MM_PER_IN }); });
    return windows;
  };
  ends.forEach(function (e, i) {
    let p;
    if (typeof had[e] === "number") { fin[e] = had[e]; p = Promise.resolve(had[e]); }
    else {
      const pre = i === 0 ? hrdpaWindow(lat, lng, e, "HRDPA-Prelim_2.5km_Precip-Accum6h") : null;
      p = hrdpaWindow(lat, lng, e, "HRDPA_2.5km_Precip-Accum6h").then(function (v) {
        if (typeof v === "number") { fin[e] = v; return v; }
        return v === "out" ? v : pre || hrdpaWindow(lat, lng, e, "HRDPA-Prelim_2.5km_Precip-Accum6h");
      });
    }
    p.then(function (v) {
      vals[i] = v;
      if (i === 0 && v === "out") answer(null);
      if (--left) return;
      // Every window is in: keep what is final (stragglers included), or "outside the analysis".
      const windows = windowsSoFar(), out = !windows.length && vals.indexOf("out") >= 0;
      try { localStorage.setItem(key, JSON.stringify(out ? { out: now } : { mm: fin })); } catch (err) { /* full, blocked, or no storage: ask again next time */ }
      answer(windows.length ? { kind: "6h", windows: windows } : null);
    });
  });
  setTimeout(function () { const w = windowsSoFar(); answer(w.length ? { kind: "6h", windows: w } : null); }, MEASURED_ANSWER_MS);
  return answered;
}
const HRDPA_KEY = "climbmatch-hrdpa-", HRDPA_OUT_TTL = 30 * 864e5;
function hrdpaSaved(key) {
  try { const c = JSON.parse(localStorage.getItem(key) || "null"); return c && typeof c === "object" ? c : {}; } catch (e) { return {}; }
}
function fetchStage4(lat, lng, now) {
  const days = [];
  for (let t = now - MEASURED_HOURS * 3600e3; t <= now + 864e5; t += 864e5) days.push(new Date(t).toISOString().slice(0, 10));
  return Promise.all(days.map(function (d) {
    return fetch("https://mesonet.agron.iastate.edu/json/stage4.py?lat=" + (+lat).toFixed(4) + "&lon=" + (+lng).toFixed(4) + "&valid=" + d + "&tz=UTC").then(function (r) { return r.ok ? r.json() : null; }, function () { return null; });
  })).then(function (js) {
    const windows = [];
    for (const j of js) for (const x of (j && j.data) || []) {
      const end = Date.parse(x.end_valid);
      if (!isFinite(end) || end <= now - MEASURED_HOURS * 3600e3 || end > now) continue;
      if (typeof x.precip_in === "number" && x.precip_in >= 0) windows.push({ end: end, hours: 1, inch: x.precip_in < 0.004 ? 0 : x.precip_in });
    }
    return windows.length ? { kind: "1h", windows: windows } : null;
  });
}
export function fetchMeasuredRain(lat, lng, nowMs) {
  const now = nowMs == null ? Date.now() : nowMs;
  const work = fetchHrdpa(lat, lng, now).then(function (m) { return m || (+lng > STAGE4_EAST_OF ? fetchStage4(lat, lng, now) : null); });
  const late = new Promise(function (res) { setTimeout(function () { res(null); }, MEASURED_TIMEOUT_MS); });
  return Promise.race([work.catch(function () { return null; }), late]);
}
/* The crag forecast WITH the measured past rain written over the model's (lib/conditionsScore.js
   mergeMeasuredRain). Every crag-score reader goes through this one call — the Conditions card and the
   Home tile — so the two cannot disagree about whether it rained.
   ONE read per crag at a time: the route page starts it when a crag route OPENS (RouteDetail.jsx), so it
   is usually back before the climber reaches the Conditions tab, and the card asking a moment later
   joins that read instead of starting a second. A finished read answers for CRAG_WX_SHARE_MS (the card
   keeps its own copy after that); a failed one is dropped at once, so "Try again" really asks again. */
/** @type {Record<string, { p: Promise<unknown>, at: number }>} */
const _cragWxShared = {};
const CRAG_WX_SHARE_MS = 10 * 60e3;
/** @param {number} lat @param {number} lng @returns {Promise<unknown>} */
export function fetchCragForecastMeasured(lat, lng) {
  const k = (+lat).toFixed(3) + "," + (+lng).toFixed(3), had = _cragWxShared[k];
  if (had && Date.now() - had.at < CRAG_WX_SHARE_MS) return had.p;
  const p = Promise.all([fetchCragForecast(lat, lng), fetchMeasuredRain(lat, lng)]).then(function (r) { return r[1] ? mergeMeasuredRain(r[0], r[1]) : r[0]; });
  _cragWxShared[k] = { p: p, at: Date.now() };
  p.catch(function () { if (_cragWxShared[k] && _cragWxShared[k].p === p) delete _cragWxShared[k]; });
  return p;
}
export function fetchCragForecast(lat, lng) {
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + (+lat).toFixed(4) + "&longitude=" + (+lng).toFixed(4) + "&hourly=temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,precipitation,snowfall,precipitation_probability,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day&daily=sunrise,sunset&past_days=14&forecast_days=7&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=auto&timeformat=unixtime" + BLEND;
  return fetch(url).then(function (r) { if (!r.ok) throw new Error("forecast " + r.status); return r.json(); }).then(blendModels).then(function (j) {
    if (!j || !j.hourly || !j.hourly.time || !j.hourly.temperature_2m) throw new Error("no data");
    // Snow at the crag too (audit 2026-12-02: City of Rocks' 8.5 in read as rain), held to its own water as the alpine read.
    return capSnowToWater(j);
  });
}

/* THE ALPINE FORECAST, for the Conditions tab's flags (lib/alpineConditions.js) on alpine,
   mountaineering, scrambling, ice and mixed routes. One request at the route's HIGH POINT -- the
   summit pin, else the route's high point over its area's coordinate -- downscaled to that height
   with `elevation`, so it needs no placed waypoints. What the flags read that the panel's fetch lacks:
     cape, showers, precipitation_probability   thunderstorm risk (with weather_code 95-99);
     rain, snowfall                             wet rock, and new snow at the summit band;
     freezing_level_height (FEET in these units) refreeze and the hour the snow softens, at ANY height
                                                 on the route from the one series;
     is_day, daily sunrise/sunset               night (the refreeze) vs day (softening, thunder);
     past_days=14                               the temperature HISTORY waterfall ice and mixed fail on
                                                 (a thaw is days, not hours);
     timeformat=unixtime                        hours placed in the route's own `timezone`.
   Rejects on any failure; the card then says it could not load, never that conditions are fine. */
export function fetchAlpineForecast(lat, lng, elevFt) {
  const hr = heightRead(elevFt); // above NBM_TOP_M: read at it, cooled by the standard lapse (heightRead)
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + (+lat).toFixed(4) + "&longitude=" + (+lng).toFixed(4) + (hr.reqM != null ? "&elevation=" + hr.reqM : "") + "&hourly=temperature_2m,precipitation,rain,showers,snowfall,weather_code,cape,freezing_level_height,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover,cloud_cover_low,visibility,precipitation_probability,is_day," + FREE_AIR_VARS + "&daily=sunrise,sunset&past_days=14&forecast_days=7&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=auto&timeformat=unixtime" + BLEND;
  // The free air at the route's height from three models (fetchFreeAirMiddle), read beside it; 10 s at most. With no
  // height known it waits for the main read and uses the model's own ground (review 2026-12-02: a summit pin with no
  // height, or no pin, left the route with no summit-height wind at all).
  const has = elevFt != null && isFinite(elevFt);
  const mid0 = has ? sideRead(fetchFreeAirMiddle(lat, lng, elevFt), 10000) : null;
  // Above NBM_TOP_M, everything but temperature from a second read at the summit's own height (trueHeightUrl).
  const tu = trueHeightUrl(url, hr, elevFt);
  const side = tu ? sideRead(fetch(tu).then(function (r) { if (!r.ok) throw new Error("summit read " + r.status); return r.json(); }).then(blendModels), 10000) : Promise.resolve({ ok: true, j: null });
  return fetch(url).then(function (r) { if (!r.ok) throw new Error("forecast " + r.status); return r.json(); }).then(blendModels).then(function (j) {
    if (!j || !j.hourly || !j.hourly.time || !j.hourly.temperature_2m || !j.hourly.freezing_level_height) throw new Error("no data");
    const ground = typeof j.elevation === "number" && isFinite(j.elevation) ? j.elevation * FT_PER_M : null;
    return side.then(function (s) {
    atTrueHeight(j, s.j);
    shiftToHeight(j, hr, elevFt);
    capSnowToWater(j);
    frozenToSnow(j, hr);
    const atFt = has ? elevFt : ground;
    const midP = mid0 || (atFt != null ? sideRead(fetchFreeAirMiddle(lat, lng, atFt), 10000) : Promise.resolve({ ok: true, j: null }));
    return midP.then(function (mr) {
      const m = mr.j;
      // PARTIAL: a side read that failed. The card shows it, but does not keep it for the session (ForecastBox).
      if (!s.ok || !mr.ok) j.partial = true;
      // The wind in the free air at the route's height: the middle of three models where they answer, else the
      // main read's own (GFS) for the hours they do not; null when it cannot be read, never guessed.
      const one = freeAirSeries(j, atFt), three = m ? onHours(j, m.wind) : null;
      const fa = three || one ? j.hourly.time.map(function (_, i) { return three && three[i] != null ? three[i] : one ? one[i] : null; }) : null;
      if (fa) j.hourly.wind_free_air = fa;
      // ...and its temperature, which the wind chill pairs with that wind (dayFlags): only the three-model read has it.
      const ft = m ? onHours(j, m.temp) : null;
      if (ft) j.hourly.temp_free_air = ft;
      return visibilityInMetres(j);
    });
    });
  });
}

/* VISIBILITY IN METRES, whatever the request's units. `precipitation_unit=inch` switches EVERY length field
   Open-Meteo returns to feet -- the freezing level, and visibility with it (hourly_units.visibility is "ft",
   checked live 2026-10-14) -- while the card's fog cut (LIMITS.fogM, 1 km) and its readout are metres. Read
   as metres, a 3,000 ft (914 m) fog hour was 3 km of visibility and never flagged. Converted here, by the unit
   the response itself states; a unit it does not state, or one this does not know, drops the series (the
   card then says "not measured") rather than guess which it is. */
export function visibilityInMetres(j) {
  const h = j && j.hourly;
  if (!h || !Array.isArray(h.visibility)) return j;
  const u = j.hourly_units && j.hourly_units.visibility;
  if (u === "ft") { h.visibility = h.visibility.map(function (v) { return typeof v === "number" ? v / FT_PER_M : v; }); j.hourly_units.visibility = "m"; }
  else if (u !== "m") delete h.visibility;
  return j;
}

/* THE SAME DAYS FROM SIX FORECAST MODELS, for the alpine and crag cards' "models disagree" check and their
   FORECAST MODELS table (the side-by-side compare Windy offers): gusts, temperature, freezing level and rain at
   the route's high point, in the alpine forecast's own units (precipitation_unit=inch makes the freezing level
   feet). The set (Windy audit, 2026-11-25) is every GLOBAL model Open-Meteo serves over the Northwest that gives
   gusts or rain past day 4, measured at Mount Baker: ECMWF IFS at 9 km (the HRES Windy leads with, open data
   since Oct 2025; it replaces ecmwf_ifs025, the same run at 0.25 degrees), ECMWF's AI model AIFS (no gusts),
   GFS, ICON, Canada's GEM (10 days) and the UK Met Office global (7 days). Left out: JMA (no gusts), Meteo-France
   ARPEGE (4 days), CMA (5 days), KNMI (outside Europe it hands back ECMWF), BOM ACCESS and KMA (no data:
   discontinued), and the short-range regional models (HRRR, RRFS, NAM, HRDPS: 2-4 days; NAM returned nothing and
   ends Nov 2026) -- the NBM blend the card prints already folds the US ones in. Only GFS and ICON send a freezing
   level, so it is compared across those two. Rejects on any failure; the card then says nothing about agreement
   -- a failed read never reads as "the models agree". */
export const SPREAD_MODELS = ["ecmwf_ifs", "ecmwf_aifs025_single", "gfs_seamless", "icon_seamless", "gem_seamless", "ukmo_seamless"];
/* Each model's name on screen: who runs it, then the model's own name, as Windy and forecasters say them. */
export const MODEL_LABELS = { ecmwf_ifs: "European (ECMWF)", ecmwf_aifs025_single: "European AI (AIFS)", gfs_seamless: "American (GFS)", icon_seamless: "German (ICON)", gem_seamless: "Canadian (GEM)", ukmo_seamless: "British (UK Met Office)" };
/* The six models' read, with the ENSEMBLES' read beside it as `j.ens` (ensembleDay reads it). The ensemble is a
   second, optional read: when it fails the six-model table still loads and the confidence line is simply absent --
   never "High confidence" from no read. */
export function fetchAlpineSpread(lat, lng, elevFt) {
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + (+lat).toFixed(4) + "&longitude=" + (+lng).toFixed(4) + (elevFt != null && isFinite(elevFt) ? "&elevation=" + Math.round(elevFt / FT_PER_M) : "") + "&hourly=temperature_2m,wind_gusts_10m,freezing_level_height,precipitation,snowfall,rain,showers&models=" + SPREAD_MODELS.join(",") + "&forecast_days=7&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=auto&timeformat=unixtime";
  // 10 s at most (review 2026-12-02): a STALLED ensemble read used to hold the six-model table on "Loading".
  const ens = within(fetchEnsemble(lat, lng, elevFt), 10000);
  return fetch(url).then(function (r) { if (!r.ok) throw new Error("spread " + r.status); return r.json(); }).then(function (j) {
    if (!j || !j.hourly || !j.hourly.time) throw new Error("no data");
    return ens.then(function (e) { j.ens = e; return j; });
  });
}
/* THE ENSEMBLES (plan PR 4, 2026-12-02): ECMWF's 50-member and GFS's 30-member ensembles, each with its control run
   (82 forecasts, ~225 KB for 7 days), at the same height as the six models. Each member is the same model started
   from slightly different weather, so their spread is how sure the forecast is -- what Windy draws as predictability
   dots. Measured live: every member answers all 168 hours for temperature, gusts and precipitation. */
export const ENSEMBLE_MODELS = ["ecmwf_ifs025", "gfs025"];
export function fetchEnsemble(lat, lng, elevFt) {
  const url = "https://ensemble-api.open-meteo.com/v1/ensemble?latitude=" + (+lat).toFixed(4) + "&longitude=" + (+lng).toFixed(4) + (elevFt != null && isFinite(elevFt) ? "&elevation=" + Math.round(elevFt / FT_PER_M) : "") + "&hourly=temperature_2m,wind_gusts_10m,precipitation&models=" + ENSEMBLE_MODELS.join(",") + "&forecast_days=7&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=auto&timeformat=unixtime";
  return fetch(url).then(function (r) { if (!r.ok) throw new Error("ensemble " + r.status); return r.json(); }).then(function (j) {
    if (!j || !j.hourly || !j.hourly.time) throw new Error("no data");
    return j;
  });
}

/* AIR QUALITY at the crag: US AQI and PM2.5, hourly, 5 days — for wildfire smoke, a whole-season
   hazard in the West. Rejects on any failure; the card then says "not measured", never "clean". */
export function fetchCragAir(lat, lng) {
  const url = "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=" + (+lat).toFixed(4) + "&longitude=" + (+lng).toFixed(4) + "&hourly=pm2_5,us_aqi&forecast_days=5&timezone=auto&timeformat=unixtime";
  return fetch(url).then(function (r) { if (!r.ok) throw new Error("air " + r.status); return r.json(); }).then(function (j) {
    if (!j || !j.hourly || !j.hourly.time || !j.hourly.us_aqi) throw new Error("no data");
    return j;
  });
}

/* ACTIVE WEATHER ALERTS at a point (the US only). Open to the browser (CORS *, no key). Outside the US the
   service answers 400 "out of bounds": that resolves to {outside:true}, which the card words as "not checked",
   never as "no alerts". Any other failure rejects, and the card says "not measured". */
export function fetchPointAlerts(lat, lng) {
  const url = "https://api.weather.gov/alerts/active?point=" + (+lat).toFixed(4) + "," + (+lng).toFixed(4);
  return fetch(url).then(function (r) {
    if (r.status === 400) return { outside: true };
    if (!r.ok) throw new Error("alerts " + r.status);
    return r.json();
  }).then(function (j) {
    if (j && j.outside) return j;
    if (!j || !Array.isArray(j.features)) throw new Error("no data");
    return j;
  });
}

/* USGS STREAM GAUGES near a point, then one gauge's last 24 h. Open to the browser (CORS *, no key). The site
   service answers 404 for "no gauge in this box", which is {sites: []} -- a fact, not a failure. Any other
   non-200 rejects, and the card says "not measured". The site list is cached on this device's page for the
   session by 0.1-degree cell: gauges move on the scale of decades. */
const _gaugeSites = {};
export function fetchGaugeSites(lat, lng) {
  const key = (+lat).toFixed(1) + "," + (+lng).toFixed(1);
  if (_gaugeSites[key]) return Promise.resolve(_gaugeSites[key]);
  const la = +lat, lo = +lng, b = [(lo - 0.45).toFixed(4), (la - 0.3).toFixed(4), (lo + 0.45).toFixed(4), (la + 0.3).toFixed(4)].join(",");
  const url = "https://waterservices.usgs.gov/nwis/site/?format=rdb&bBox=" + b + "&parameterCd=00060,00065&siteType=ST&siteStatus=active&hasDataTypeCd=iv";
  return fetch(url).then(function (r) {
    if (r.status === 404) return "";
    if (!r.ok) throw new Error("gauges " + r.status);
    return r.text();
  }).then(function (t) { _gaugeSites[key] = t; return t; });
}
export function fetchGaugeFlow(siteNo) {
  const url = "https://waterservices.usgs.gov/nwis/iv/?format=json&sites=" + encodeURIComponent(siteNo) + "&parameterCd=00060,00065&period=PT24H";
  return fetch(url).then(function (r) { if (!r.ok) throw new Error("flow " + r.status); return r.json(); });
}

/* CLIMATE at the crag: the last five full years of daily highs, lows and rain from the weather
   archive, reduced to twelve monthly averages (monthlyClimate). Averages do not move week to week,
   so the reduced result — not the 50 KB of days — is kept on this device for 30 days. */
const CLIM_TTL = 30 * 864e5;
export function fetchCragClimate(lat, lng) {
  const key = "climbmatch-clim-" + (+lat).toFixed(2) + "," + (+lng).toFixed(2);
  try { const c = JSON.parse(localStorage.getItem(key) || "null"); if (c && c.at > Date.now() - CLIM_TTL && c.m && c.m.months) return Promise.resolve(c.m); } catch (e) { /* blocked or junk: fetch */ }
  const y = new Date().getFullYear() - 1;
  const url = "https://archive-api.open-meteo.com/v1/archive?latitude=" + (+lat).toFixed(4) + "&longitude=" + (+lng).toFixed(4) + "&start_date=" + (y - 4) + "-01-01&end_date=" + y + "-12-31&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=auto";
  return fetch(url).then(function (r) { if (!r.ok) throw new Error("climate " + r.status); return r.json(); }).then(function (j) {
    const m = monthlyClimate(j);
    if (!m) throw new Error("no data");
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), m: m })); } catch (e) { /* full or blocked */ }
    return m;
  });
}

/* THE WEEK'S RAIN AT MANY POINTS, one request (Open-Meteo takes comma lists and answers in order): one series
   per point, in the order asked, for dryWeek (lib/backupPeaks.js) to count. Read at each point's own height, "nan" where none is on file. */
export function fetchDryWeeks(pts) {
  const list = function (f) { return pts.map(f).join(","); };
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + list(function (p) { return (+p.lat).toFixed(4); }) + "&longitude=" + list(function (p) { return (+p.lng).toFixed(4); }) + "&elevation=" + list(function (p) { return p.elevFt != null && isFinite(p.elevFt) ? Math.round(p.elevFt / FT_PER_M) : "nan"; }) + "&hourly=precipitation&precipitation_unit=inch&forecast_days=7&timezone=auto&timeformat=unixtime" + BLEND;
  return fetch(url).then(function (r) { if (!r.ok) throw new Error("dry weeks " + r.status); return r.json(); }).then(function (j) {
    const a = Array.isArray(j) ? j : [j];
    if (a.length !== pts.length) throw new Error("dry weeks: " + a.length + " answers for " + pts.length + " points");
    return a.map(blendModels);
  });
}

/* CLIMATE AT THE TOP of an alpine climb: the same five years of archive as a crag, read at the
   route's high point (the archive downscales to an `elevation` in metres; without one it reads the
   grid cell's own height, which on an area coordinate can be thousands of feet below the summit),
   and with snowfall. Kept on this device for 30 days. */
/** @returns {Promise<NonNullable<ReturnType<typeof monthlyClimate>>>} */
export function fetchAlpineClimate(lat, lng, elevFt) {
  const em = elevFt != null && isFinite(elevFt) ? Math.round(elevFt / FT_PER_M) : null;
  const key = "climbmatch-aclim2-" + (+lat).toFixed(2) + "," + (+lng).toFixed(2) + "@" + (em != null ? em : "");
  try { const c = JSON.parse(localStorage.getItem(key) || "null"); if (c && c.at > Date.now() - CLIM_TTL && c.m && c.m.months) return Promise.resolve(c.m); } catch (e) { /* blocked or junk: fetch */ }
  const y = new Date().getFullYear() - 1;
  const url = "https://archive-api.open-meteo.com/v1/archive?latitude=" + (+lat).toFixed(4) + "&longitude=" + (+lng).toFixed(4) + (em != null ? "&elevation=" + em : "") + "&start_date=" + (y - 4) + "-01-01&end_date=" + y + "-12-31&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=auto";
  return fetch(url).then(function (r) { if (!r.ok) throw new Error("climate " + r.status); return r.json(); }).then(function (j) {
    const m = monthlyClimate(j);
    if (!m) throw new Error("no data");
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), m: m })); } catch (e) { /* full or blocked */ }
    return m;
  });
}

/* THE NWS HOURLY GRAPH, as the graph itself (owner note 2026-11-26: "NWS Hourly graph link didn't work").
   The link opened forecast.weather.gov's Hourly Weather Graph PAGE (MapClick.php?FcstType=graphical). NWS lists
   that page among its own known issues -- the Hourly Weather Graph "break[s] responsive design on smaller screens
   such as mobile devices" (weather.gov/idp/forecastmigration) -- and on a phone-width window it measured 962px
   wide, the graph under a screen of checkboxes and cut off at the right. The graph on that page is one PNG
   (meteograms/Plotter.php), which a phone opens fitted to the screen and lets you pinch-zoom. The PNG needs the
   point's forecast office and zone, which only api.weather.gov/points knows (a wrong zone draws an 800x40 error
   strip, checked 2026-11-26), so the lookup is asked once per point and the row keeps the page link until it
   answers -- or for good, when it fails or the point is outside the NWS grid. The parameters are the page's own
   defaults (48 h from now: temperature, dew point, wind chill, wind, sky, rain chance, humidity, rain, thunder,
   snow, freezing rain, sleet); `unit` 1 is metric. */
/** @type {Record<string, Promise<{ wfo: string, zone: string } | null>>} */
const _nwsZone = {};
/** @param {number} lat @param {number} lng @returns {Promise<{ wfo: string, zone: string } | null>} */
export function fetchNwsZone(lat, lng) {
  const k = (+lat).toFixed(4) + "," + (+lng).toFixed(4);
  if (k in _nwsZone) return _nwsZone[k];
  const p = fetch("https://api.weather.gov/points/" + k).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    const pr = j && j.properties, wfo = pr && pr.cwa, z = pr && typeof pr.forecastZone === "string" ? pr.forecastZone.split("/").pop() : null;
    return wfo && z && /^[A-Z]{3}$/.test(wfo) && /^[A-Z]{2}Z\d{3}$/.test(z) ? { wfo: wfo, zone: z } : null;
  }).catch(function () { return null; });
  _nwsZone[k] = p;
  p.then(function (v) { if (!v) delete _nwsZone[k]; });
  return p;
}
/** @param {number} lat @param {number} lng @param {{ wfo: string, zone: string }} z @param {boolean} metric @returns {string} */
export function nwsGraphUrl(lat, lng, z, metric) {
  return "https://forecast.weather.gov/meteograms/Plotter.php?lat=" + (+lat).toFixed(4) + "&lon=" + (+lng).toFixed(4) + "&wfo=" + z.wfo + "&zcode=" + z.zone + "&gset=20&gdiff=3&unit=" + (metric ? 1 : 0) + "&tinfo=PY8&ahour=0&pcmd=11011111111110000000000000000000000000000000000000000000000&lg=en&indu=1!1!1!&dd=&bw=&hrspan=48&pqpfhr=6&psnwhr=6";
}
