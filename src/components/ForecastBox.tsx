import { FT_PER_M } from "../../lib/unitFactors.js";
import { noteBox, knotMark } from "../../lib/accents.js";
import { FONT_DISPLAY, FONT_MONO } from "../../lib/fonts.js";
import { useState, useEffect, useMemo } from "react";
import { fetchAlpineForecast, fetchAlpineSpread, fetchCragAir, fetchPointAlerts } from "../../lib/forecast.js";
import { planTimes } from "../../lib/planTimes.js";
import { isMultiDayOuting } from "../../lib/outing.js";
import { wholeDayLegs, hasSnowLegs, bridgeWord, snowFloorFt, localDays, todayOf, dayFlags, modelSpread, modelDays, modelHours, ensembleDay, daySummary, alertsForDay, normAlerts, alertLevel, fogHours, airDay, smokeFlag, localAt, LIMITS } from "../../lib/alpineConditions.js";
import { limitFacts } from "../../lib/condLimitReads.js";
import { sunFace, groundFt, windowLabel, clockOf, floorQ, KIND_LABEL, flagText, VERDICT } from "../../lib/alpineConditionsShared.js";
import { dayText, catOf, C, uElev, uTemp, uWind, uSnowfall } from "../../ClimbMatchCore.jsx";
import { shadeGrid, gridPx, highestNear, SUMMIT_SNAP_M, faceSunBands } from "../../lib/terrainShade.js";
import { loadTerrain } from "../../lib/ShadeMap.jsx";
import CardHead from "./CardHead.tsx";
import type { HourByHourFc } from "./HourByHour.tsx";
import LoadingRows from "./LoadingRows.tsx";
import DayHead from "./DayHead.tsx";
import RangeLine from "./RangeLine.tsx";
import DayByDay from "./DayByDay.tsx";
import AlertsSection from "./AlertsSection.tsx";
import HourByHour from "./HourByHour.tsx";
import SnowfallSection from "./SnowfallSection.tsx";
import AirSection from "./AirSection.tsx";
import SunShadeSection from "./SunShadeSection.tsx";
import ForecastModels from "./ForecastModels.tsx";
import ReadAtSwitch from "./ReadAtSwitch.tsx";

/** One flag on a day: `level` is "warn" or "caution"; `v` carries the figures flagText prints. */
export interface ForecastBoxFlag { key: string; level: string; v?: object }
/** The day sun-on-the-face read (lib/terrainShade.js faceSunBands), per date: busy, failed, or banded. */
export interface ForecastBoxFaceSun { busy?: boolean; error?: boolean; bands?: { ft: number; at: number }[]; topFt?: number; fromFt?: number }
/** One forecast day with its flags, start and summary, as the card builds it. */
export interface ForecastBoxDay {
  date: string;
  sum: ReturnType<typeof daySummary>;
  sunrise: number | null;
  sunset: number | null;
  aqi: { max: number; at: number; pm: number | null } | null;
  flags: ForecastBoxFlag[];
  /** The start counted back from the forecast; every reader tests it before reading. */
  start: { at: number; why: string; backBy: number; frozenDay?: boolean; returnAt?: number | null; forecast?: { at: number } | null; sun: { ft: number; sunAt: number } };
  daysEarly: number;
  softAt: number;
  noFreeze?: boolean;
  thunder?: { at: number; likely?: boolean } | null;
  /** What the forecast says for each of the climber's own limits (lib/condLimitReads.js). Never read by a flag. */
  facts: ReturnType<typeof limitFacts>;
  sun?: { ft: number; sunAt: number } | null;
  sunCold?: boolean;
}
/** One alert as normAlerts shapes it. */
export interface ForecastBoxAlert { event: string; severity: string; start: number | null; end: number | null }
/** A read that is loading (null), failed (`error`), or done (`data`). */
export type ForecastBoxRead<T> = { data: T; error?: undefined } | { error: true; data?: undefined };
const _alpWx: Record<string, HourByHourFc> = {}, _alpSp: Record<string, object> = {}, _alpAir: Record<string, object> = {}, _alpAlerts: Record<string, { at: number; data: { outside?: boolean } }> = {};
const ALERT_TTL = 10 * 60 * 1000; // alerts are issued and cancelled within the hour: a session-long cache would hide a new one
// What a forecast cannot see for each kind (research 2026-10-07): said every time, so a day with no
// flags never reads as "it's in" or "it's safe".
const BLIND = {
  glacier: "A forecast can’t see whether bridges are open or a boot track is in — check recent reports.",
  snow: "A forecast can’t see how firm the snow is or whether a boot track is in — check recent reports.",
  alpineice: "A forecast can’t see whether there is ice on the line, or verglas in the shade — check recent reports.",
  waterfall: "A forecast can’t see whether the ice is in, or still attached — that takes a recent report.",
  cragmixed: "A forecast can’t see whether turf and loose blocks are frozen in — that takes a recent report.",
  scramble: "A forecast can’t see whether the rock is dry or snow lingers in the gullies — check recent reports.",
  alpinerock: "A forecast can’t see seeps, verglas on the pitches or snow in the descent gully — check recent reports.",
};
// The glacier card on a route nobody has reviewed as glacier travel: bridges are a possibility, not a fact (bridgeWord "maybe").
const BLIND_GLACIER_OPEN = "A forecast can’t see how firm the snow is, whether any snow bridges are open or whether a boot track is in — check recent reports.";
/* A route whose usual line melts out (routes.snow_free_from): say which half of its season this is, so a dry card in
   late August and a snow card in June both explain themselves (lib/terrain.js snowFreeOn). */
function snowFreeNote(terrain: unknown): string {
  const sf = terrain && typeof terrain === "object" ? (terrain as { snowFree?: { label: string; out: boolean } | null }).snowFree : null;
  if (!sf) return "";
  return sf.out
    ? " From " + sf.label + " the usual line is normally off the snow, so the snow and glacier flags are left off. A late-lying snowfield or a fresh storm changes that: check recent reports."
    : " The usual line normally holds snow until about " + sf.label + "; after that it is dry and these snow flags drop off.";
}
const hrs = (h: number) =>(Math.round(h * 2) / 2).toFixed(1).replace(/\.0$/, "") + " h";
export interface ForecastBoxProps {
  route: { id: string; timing?: { recommendedStart?: unknown } | null };
  /** The Planner's inputs (fitness, pack weight...), passed straight to planTimes. */
  calc?: Parameters<typeof planTimes>[1] | null;
  /** The alpine condition kind (lib/alpineConditions.js condKind); null when the climb gets no card. */
  kind: keyof typeof KIND_LABEL | null;
  terrain: Parameters<typeof hasSnowLegs>[1];
  /** The forecast point: the climb's own pin, else its area's. Falsy when neither has a location (tested before every read below). */
  pt: { lat: number; lng: number; elevFt?: number | null; campFt?: number | null; pinned?: boolean; name: string; role?: string };
  /** A camp or mid-route waypoint well below `pt` (forecastMidPoint), offered as a second place to read FORECAST MODELS at; null when the route has none. */
  mid?: { lat: number; lng: number; elevFt: number; name: string; role: string } | null;
}
export default function ForecastBox({ route, calc, kind, terrain, pt, mid }: ForecastBoxProps) {
  const ck =pt ? pt.lat.toFixed(3) + "," + pt.lng.toFixed(3) + "@" + (pt.elevFt != null ? Math.round(pt.elevFt) : "") : "";
  const [wx, setWx] = useState<ForecastBoxRead<HourByHourFc> | null>(function () { return ck && _alpWx[ck] ? { data: _alpWx[ck] } : null; });
  const [tries, setTries] = useState(0);
  const [dayI, setDayI] = useState(0);
  useEffect(function () {
    if (!pt || !kind) return;
    if (_alpWx[ck]) { setWx({ data: _alpWx[ck] }); return; }
    let live = true; setWx(null);
    fetchAlpineForecast(pt.lat, pt.lng, pt.elevFt).then(function (j) { if (!(j as { partial?: boolean }).partial) _alpWx[ck] = j; if (live) setWx({ data: j }); }, function () { if (live) setWx({ error: true }); });
    return function () { live = false; };
  }, [ck, tries, kind]); // eslint-disable-line react-hooks/exhaustive-deps -- refetch only when the point key (ck) changes; pt is a fresh object each render and ck already encodes it
  // The models' spread: a second, optional read. Failing, it adds nothing -- never "they agree".
  const [sp, setSp] = useState<object | null>(function () { return ck && _alpSp[ck] ? _alpSp[ck] : null; });
  const [spErr, setSpErr] = useState(false), [spTries, setSpTries] = useState(0);
  useEffect(function () {
    if (!pt || !kind) return;
    if (_alpSp[ck]) { setSp(_alpSp[ck]); setSpErr(false); return; }
    let live = true; setSp(null); setSpErr(false);
    fetchAlpineSpread(pt.lat, pt.lng, pt.elevFt).then(function (j) { if ((j as { ens?: unknown }).ens) _alpSp[ck] = j; if (live) setSp(j); }, function () { if (live) { setSp(null); setSpErr(true); } });
    return function () { live = false; };
  }, [ck, kind, spTries]); // eslint-disable-line react-hooks/exhaustive-deps -- refetch only when the point key (ck) changes; pt is a fresh object each render and ck already encodes it
  /* FORECAST MODELS at MID-MOUNTAIN (owner 2026-12-16): the same six-model read at the camp or mid-route waypoint,
     fetched only once a climber picks it. The flags and every other section stay at the top; this moves the models table only. */
  const [mAt, setMAt] = useState<"top" | "mid">("top");
  const mk = mid ? mid.lat.toFixed(3) + "," + mid.lng.toFixed(3) + "@" + Math.round(mid.elevFt) : "";
  const [spMid, setSpMid] = useState<object | null>(null);
  const [spMidErr, setSpMidErr] = useState(false), [spMidTries, setSpMidTries] = useState(0);
  useEffect(function () {
    if (!mid || !kind || mAt !== "mid") return;
    if (_alpSp[mk]) { setSpMid(_alpSp[mk]); setSpMidErr(false); return; }
    let live = true; setSpMid(null); setSpMidErr(false);
    fetchAlpineSpread(mid.lat, mid.lng, mid.elevFt).then(function (j) { if ((j as { ens?: unknown }).ens) _alpSp[mk] = j; if (live) setSpMid(j); }, function () { if (live) { setSpMid(null); setSpMidErr(true); } });
    return function () { live = false; };
  }, [mk, kind, mAt, spMidTries]); // eslint-disable-line react-hooks/exhaustive-deps -- refetch only when the mid point key (mk) changes; mid is a fresh object each render and mk already encodes it
  /* ...and the DAY'S READOUT at mid-mountain too (owner 2026-12-16: "do mid mountain too"): the card's own forecast
     read at that waypoint, so High / low, freezing level, gusts and new snow can be read there. The flags, the start
     and the hour by hour stay at the top: they judge the summit day. */
  const [wxMid, setWxMid] = useState<ForecastBoxRead<HourByHourFc> | null>(null);
  const [wxMidTries, setWxMidTries] = useState(0);
  useEffect(function () {
    if (!mid || !kind || mAt !== "mid") return;
    if (_alpWx[mk]) { setWxMid({ data: _alpWx[mk] }); return; }
    let live = true; setWxMid(null);
    fetchAlpineForecast(mid.lat, mid.lng, mid.elevFt).then(function (j) { if (!(j as { partial?: boolean }).partial) _alpWx[mk] = j; if (live) setWxMid({ data: j }); }, function () { if (live) setWxMid({ error: true }); });
    return function () { live = false; };
  }, [mk, kind, mAt, wxMidTries]); // eslint-disable-line react-hooks/exhaustive-deps -- refetch only when the mid point key (mk) changes; mid is a fresh object each render and mk already encodes it
  // Air quality: a third, optional read. A failed one is "not measured" -- never "clean air".
  const [air, setAir] = useState<ForecastBoxRead<object> | null>(function () { return ck && _alpAir[ck] ? { data: _alpAir[ck] } : null; });
  const [airTries, setAirTries] = useState(0);
  useEffect(function () {
    if (!pt || !kind) return;
    if (_alpAir[ck]) { setAir({ data: _alpAir[ck] }); return; }
    let live = true; setAir(null);
    fetchCragAir(pt.lat, pt.lng).then(function (j) { _alpAir[ck] = j; if (live) setAir({ data: j }); }, function () { if (live) setAir({ error: true }); });
    return function () { live = false; };
  }, [ck, kind, airTries]); // eslint-disable-line react-hooks/exhaustive-deps -- refetch only when the point key (ck) changes; pt is a fresh object each render and ck already encodes it
  // Weather alerts: another optional read, US only. Outside it, or failed, says so -- never "no alerts".
  const [alerts, setAlerts] = useState<ForecastBoxRead<{ outside?: boolean }> | null>(function () { const c = ck && _alpAlerts[ck]; return c && Date.now() - c.at < ALERT_TTL ? { data: c.data } : null; });
  const [alertTries, setAlertTries] = useState(0);
  useEffect(function () {
    if (!pt || !kind) return;
    const c = _alpAlerts[ck];
    if (c && Date.now() - c.at < ALERT_TTL) { setAlerts({ data: c.data }); return; }
    let live = true; setAlerts(null);
    fetchPointAlerts(pt.lat, pt.lng).then(function (j) { _alpAlerts[ck] = { at: Date.now(), data: j }; if (live) setAlerts({ data: j }); }, function () { if (live) setAlerts({ error: true }); });
    return function () { live = false; };
  }, [ck, kind, alertTries]); // eslint-disable-line react-hooks/exhaustive-deps -- refetch only when the point key (ck) changes; pt is a fresh object each render and ck already encodes it
  useEffect(function () { setDayI(0); }, [route.id]);

  /* The legs the start counts back from: the Planner's own estimate, at the Planner's own inputs. A
     multi-day route starts its summit day at camp, so it climbs the summit leg and comes back down
     to camp (0.69 of the way up -- the catalog's own complete rows). */
  const P = planTimes(route, calc || {});
  const fromCamp = isMultiDayOuting(route) && (P.hasPublishedSummitH || P.hasDerivedSummitH);
  /* A route that publishes ONE whole-day time is counted back from that total where the kind allows it
     (wholeDayLegs): a scramble or alpine rock route, on a single day. `wholeDay` carries the total so the
     card says the up/down split is assumed. Every other whole-day row keeps NO start, and says why. */
  const wd = P.publishedIsWholeDay && !fromCamp ? wholeDayLegs(P.techH, kind) : null;
  const legs = wd ? { up: wd.up, down: wd.down, fromCamp: false, floor: false, tech: wd.up, hike: 0, wholeDay: wd.total }
    : { up: fromCamp ? P.techH : P.hikeH + P.techH, down: P.downH, fromCamp, floor: P.legsFloor || P.publishedIsWholeDay, tech: P.techH, hike: fromCamp ? 0 : P.hikeH };
  /* A ONE-DAY route whose published climb starts at the camp below it (planTimes' upFromCamp: Slipstream,
     the Kain Route) is counted back the same way -- no walk-in is added, so the hours are right -- but the
     card must say "Leave camp by", not "Start by ... walk back down" (owner, 2026-11-24). Wording ONLY:
     `fromCamp` still decides the maths and which height the start is read from, and these routes store no
     camp height, so moving them onto `fromCamp` would drop their start time. */
  const sayCamp = legs.fromCamp || (!wd && P.upFromCamp);
  const snowLegs = hasSnowLegs(kind, terrain);
  // How the card may speak of snow bridges: "yes" states them, "maybe" says "any", false never names one.
  const bridges = bridgeWord(kind, terrain);
  const floor = (snowLegs ? snowFloorFt(route, pt && pt.campFt) : null) as { ft: number; basis: string };

  /* SUN ON THE FACE for the selected day (lib/terrainShade.js faceSunBands), so the start can count
     back from it: glacier and alpine ice, with a summit pin, a one-direction aspect and a height the
     push starts from. Read for the day on screen only — the start is shown for no other. */
  const face = useMemo(function () { return sunFace(route, kind, pt, fromCamp); }, [route, kind, pt, fromCamp]);
  const [faceSun, setFaceSun] = useState<Record<string, ForecastBoxFaceSun>>({});
  useEffect(function () { setFaceSun({}); }, [route.id]);

  const model = useMemo(function () {
    if (!wx || !wx.data || !kind) return null;
    const fc = wx.data, days = localDays(fc), today = todayOf(fc);
    const out: ForecastBoxDay[] = [];
    days.forEach(function (d, k) {
      if (d.date < today) return;
      const fs = faceSun[d.date];
      let r = dayFlags(fc, days, k, { kind, rockToo: kind === "glacier" && (catOf(route) === "alpine" || catOf(route) === "scrambling"), terrain, highFt: pt.elevFt != null ? pt.elevFt : groundFt(fc), noHeight: pt.elevFt == null, snowFt: floor ? floor.ft : null, legs, sun: fs && fs.bands ? fs : null });
      const ds = daySummary(fc, d), ms = sp ? modelSpread(sp, d.date, null, { rain: ds.precip, high: ds.hi, gust: ds.gust, topFt: pt.elevFt != null ? pt.elevFt : groundFt(fc) }) : null;
      if (ms && ms.over.length) r = Object.assign({}, r, { flags: r.flags.concat([{ key: "models-disagree", level: "caution", v: ms }]) });
      const al = alerts && alerts.data && !alerts.data.outside ? alertsForDay(normAlerts(alerts.data), d.date, fc) : [];
      if (al.length) r = Object.assign({}, r, { flags: r.flags.concat(al.map(function (a: ForecastBoxAlert) { return { key: "alert", level: alertLevel(a), v: { event: a.event, severity: a.severity, when: windowLabel(fc, a) } }; })) });
      const fg = fogHours(fc, d);
      if (fg) r = Object.assign({}, r, { flags: r.flags.concat([{ key: "fog", level: "caution", v: { hours: fg.hours, from: clockOf(fc, fg.first) } }]) });
      const aq = air && air.data ? airDay(air.data, d.date) : null, sf = smokeFlag(aq);
      if (sf) r = Object.assign({}, r, { flags: r.flags.concat([sf]) });
      /* How many days before this one the start falls, counted ONCE here: the start box and the hour-by-hour
         key times both read it, and two counts let the hour strip say "Start by 7 PM (the night before)" under
         a box that said the push is too long for one day (#2342). */
      const daysEarly = (r.start ? Math.round((Date.parse(d.date) - Date.parse(localAt(fc, floorQ(r.start.at)).date)) / 864e5) : null) as number;
      out.push(Object.assign({ date: d.date, sum: ds, sunrise: d.sunrise, sunset: d.sunset, aqi: aq }, r, { daysEarly: daysEarly, facts: limitFacts(fc, days, k, { wind: r.read.wind, newSnow: r.read.newSnow, thunder: r.thunder, aqi: aq, snowLegs, snowFt: floor ? floor.ft : null }) }));
    });
    return { fc, days: out.slice(0, 7) };
  }, [wx, sp, air, alerts, kind, ck, floor && floor.ft, legs.up, legs.down, legs.floor, legs.fromCamp, legs.tech, legs.hike, faceSun, terrain && terrain.glacierTravel, terrain && terrain.snowInSeason]); // eslint-disable-line react-hooks/exhaustive-deps -- legs is rebuilt every render, so its fields are listed; route/terrain/pt.elevFt are covered by ck, kind and the weather reads
  const selDay = model && model.days.length ? model.days[Math.min(dayI, model.days.length - 1)] : null;
  useEffect(function () {
    if (!face || face.missing || legs.floor || !selDay || selDay.sunrise == null || selDay.sunset == null || faceSun[selDay.date]) return;
    const date = selDay.date, rise = selDay.sunrise * 1000, set = selDay.sunset * 1000, grid = shadeGrid(face.ctr.lat, face.ctr.lng);
    let live = true, done = false, tm = 0;
    const put = function (v: ForecastBoxFaceSun) { done = true; setFaceSun(function (m) { const n = Object.assign({}, m); n[date] = v; return n; }); };
    setFaceSun(function (m) { const n = Object.assign({}, m); n[date] = { busy: true }; return n; });
    loadTerrain(grid).then(function (T: Awaited<ReturnType<typeof loadTerrain>>) {
      if (!live) return;
      // A tick later, so the card paints first: ~0.5 s of arithmetic on a phone.
      tm = setTimeout(function () {
        if (!live) return;
        const px = gridPx(grid, face.top.lat, face.top.lng), top = px && highestNear(T.E, grid.W, grid.H, px, Math.round(SUMMIT_SNAP_M / grid.pxM));
        const b = top ? faceSunBands(T, grid, top, face.deg, face.top.lat, face.top.lng, rise, set, 10, face.fromFt / FT_PER_M) : null;
        put(b ? { bands: b.map(function (x) { return { ft: x.e * FT_PER_M, at: Math.round(x.at / 1000) }; }), topFt: T.E[top.r * grid.W + top.c] * FT_PER_M, fromFt: face.fromFt } : { error: true });
      }, 30);
    }, function () { if (live) put({ error: true }); });
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- the key is the selected date, dropped so a cancelled read can run again
    return function () { live = false; clearTimeout(tm); if (!done) setFaceSun(function (m) { if (!m[date] || !m[date].busy) return m; const n = Object.assign({}, m); delete n[date]; return n; }); };
  }, [face, legs.floor, selDay && selDay.date]); // eslint-disable-line react-hooks/exhaustive-deps -- faceSun is written by this effect (would loop); runs per selected day, selDay is a fresh object

  if (!kind) return null;
  const box = VERDICT;
  const head = <CardHead style={{ marginBottom: 8 }}>{"CONDITIONS · " + KIND_LABEL[kind].toUpperCase()}</CardHead>;
  if (!pt) return <div style={box}>{head}<div style={{ fontSize: 13, color: C.textSub, lineHeight: 1.55 }}>No conditions for this climb: neither it nor the area it is on has a location on file, so there is no forecast to read.</div></div>;
  if (wx && wx.error) return <div style={box}>{head}<div style={{ fontSize: 13, color: C.amber, lineHeight: 1.55, marginBottom: 8 }}>Couldn’t load the forecast, so no flags are shown. This is not a reading of the conditions.</div><button onClick={function () { setTries(tries + 1); }} style={{ background: C.surface, color: C.blue, border: "1px solid " + C.border, borderRadius: 8, padding: "8px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Try again</button></div>;
  if (!model) return <div style={box} aria-busy="true">{head}<LoadingRows C={C} label="Loading the forecast…"/></div>;
  const days = model.days, fc = model.fc;
  if (!days.length) return <div style={box}>{head}<div style={{ fontSize: 13, color: C.textSub }}>The forecast came back with no days ahead to read.</div></div>;
  const day = days[Math.min(dayI, days.length - 1)];
  const dayName = function (d: ForecastBoxDay, i: number) { return i === 0 ? "Today" : dayText(d.date,"dow"); };
  const nWarn = function (d: ForecastBoxDay) { return d.flags.filter(function (f: ForecastBoxFlag) { return f.level === "warn"; }).length; };
  const nCaution = function (d: ForecastBoxDay) { return d.flags.filter(function (f: ForecastBoxFlag) { return f.level === "caution"; }).length; };
  const flagCount = function (d: ForecastBoxDay) { const w = nWarn(d), c = nCaution(d); return w + c === 0 ? "No flags" : [w ? w + " warning" + (w === 1 ? "" : "s") : null, c ? c + " caution" + (c === 1 ? "" : "s") : null].filter(Boolean).join(", "); };
  const dot = function (col: string) { return <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: "50%", background: col, margin: "0 1.5px" }} />; };

  let startEl = null, sunEl = null;
  const faceDir = face && !face.missing ? ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(face.deg / 45) % 8] : "";
  /* What the start did with the sun on the face, said every time: it counted it, or why it could not.
     A deadline counted from a model must carry the model's limits (research 2026-10-08). */
  if (face && !legs.floor) {
    const fs = faceSun[day.date], noFrz = day.noFreeze || day.flags.some(function (f: ForecastBoxFlag) { return f.key === "fl-above-night"; });
    const MISSING: Record<string, string> = { ridge: "it climbs a ridge, and what sheds off either side falls away from the crest", summit: "the route has no summit pin on file", aspect: "its aspect on file isn’t one direction", from: legs.fromCamp ? "no camp height is on file" : "no trailhead height is on file" };
    const line = face.missing ? "This start doesn’t count in sun on the face: " + MISSING[face.missing] + "."
      : !fs || fs.busy ? "Checking when the sun reaches the face…"
      : fs.error ? "Couldn’t load the terrain, so this start doesn’t count in sun on the face."
      : noFrz ? "The sun gives no deadline today: with nothing frozen overnight, rock, ice and snow can be loose from the start."
      : day.sun && !(day.start && day.start.why === "sun") ? "The sun reaches steep ground shedding onto the line above " + uElev(Math.ceil(day.sun.ft / 50) * 50) + " at " + clockOf(fc, day.sun.sunAt) + "; this start has you above that height by then."
      : day.sunCold ? "The sun reaches steep ground shedding onto the line, but the air there stays below freezing all day — on a cold day the sun alone sets no deadline."
      : !day.sun ? "Under a clear sky the sun doesn’t reach the steep ground shedding onto the line above " + uElev(Math.round(face.fromFt / 100) * 100) + " all day."
      : "";
    const caveat = fs && fs.bands && !noFrz ? "The line is the fall line down the " + faceDir + " side from the summit, not a traced route — on a ridge it reads one flank. Clear-sky terrain shade from heights about 7 m apart: it misses cornices, seracs and narrow walls, and shade isn’t proof the snow is frozen. Rock and ice can start moving minutes or hours after first sun — no lag is counted — and sun can still shed rime on a cold day." + (kind === "glacier" && bridges === "yes" ? " No timing reduces serac fall." : "") : "";
    if (line || caveat) sunEl = <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.5, marginTop: startEl ? 8 : 0 }}>{line}{line && caveat ? " " : ""}{caveat}</div>;
  }
  if (kind !== "waterfall" && kind !== "cragmixed") {
    if (legs.floor) {
      startEl = <div style={{ fontSize: 13, color: C.textSub, lineHeight: 1.5 }}>{P.publishedIsWholeDay
        ? (fromCamp ? "No start time: this climb’s published time is one figure for the whole trip, with no summit day from camp to count back from."
          : "No start time: this climb’s published time is one whole-day figure, with no split between the walk in and the climb, and a start for a " + (kind === "snow" ? "snow climb" : "glacier or ice climb") + " is counted back from those two separately.")
        : "No start time: the Plan tab’s estimate for this climb is only a minimum (part of the approach or the climbing isn’t on file), and a start counted back from a minimum would be too late."}</div>;
    } else if (day.start) {
      const st = floorQ(day.start.at), daysEarly = day.daysEarly;
      const offBy = clockOf(fc, day.start.at + legs.up * 3600), storm = day.thunder && day.thunder.likely ? "forecast" : "possible";
      const why = day.start.why === "snow"
        ? (legs.wholeDay ? "to do the " + hrs(legs.wholeDay) + " day and be back down by " : sayCamp ? "to climb " + hrs(legs.up) + " from camp and be back down by " : "to climb " + hrs(legs.up) + " and walk " + hrs(legs.down) + " back down by ") + clockOf(fc, day.softAt) + ", when the snow at " + uElev(floor.ft) + " starts to soften"
        /* A day the snow never softens (owner, 2026-12-09): the start is the pre-dawn floor, NOT one that gets the party off
           the snow by noon, so it must not say it does. */
        /* ...and it says when the party is BACK (review of #4250): a 10 h push from camp leaving at 2 AM is back about 7 PM. */
        : day.start.why === "snow-noon" && day.start.frozenDay ? "a pre-dawn start: the freezing level stays below the snow all day, so it stays frozen and there is no noon deadline to count back from" + (day.start.returnAt != null ? ". " + (sayCamp ? "Back at camp" : "Back down") + " about " + clockOf(fc, day.start.returnAt) + (day.sunset != null && day.start.returnAt > day.sunset ? ", after dark" : "") : "")
        : day.start.why === "snow-noon" ? (legs.wholeDay ? "to do the " + hrs(legs.wholeDay) + " day and be back down by " : sayCamp ? "to climb " + hrs(legs.up) + " from camp and be back there by " : "to climb " + hrs(legs.up) + " and walk " + hrs(legs.down) + " back down by ") + clockOf(fc, day.start.backBy) + (kind === "snow" ? ": parties on snow climbs start early and plan to be off the snow by midday, while the night’s freeze still holds and before the sun softens it" : bridges === "yes" ? ": parties on glaciers start in the dark and plan to be off the snow by midday, while the night’s freeze still holds and before the sun softens it and weakens the bridges" : ": parties on glacier and snow routes start in the dark and plan to be off the snow by midday, while the night’s freeze still holds and before the sun softens it and weakens any snow bridges")
          + (day.start.forecast ? ". The forecast alone would allow a start as late as " + clockOf(fc, floorQ(day.start.forecast.at)) + ", but that has no margin" : ". The forecast sets no earlier deadline today")
        : day.start.why === "sun" ? (sayCamp ? "to climb " + hrs(legs.up) + " from camp" : "to walk in (" + hrs(legs.hike) + ") and climb " + hrs(legs.tech)) + " and be above " + uElev(Math.ceil(day.start.sun.ft / 50) * 50) + " by " + clockOf(fc, day.start.sun.sunAt) + ", when the sun reaches steep ground that sheds onto the line above that height"
        : day.start.why === "storm-descent" ? "to reach the top" + (legs.wholeDay ? "" : " (" + hrs(legs.up) + ")") + " and start down by " + offBy + ", before the thunderstorms " + storm + " this afternoon"
        : "to be off the summit" + (legs.wholeDay ? "" : " (" + hrs(legs.up) + " up)") + " by " + offBy + ", before the thunderstorms " + storm + " this afternoon";
      startEl = daysEarly >= 2
        ? <div style={{ fontSize: 13, color: C.textSub, lineHeight: 1.5 }}>{"Too long for one push: counting back from the Plan tab’s estimate puts the start " + daysEarly + " days early. Plan a camp — see the Plan tab."}</div>
        : <div>
          <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>{(day.start.frozenDay ? (sayCamp ? "Leave camp at " : "Start at ") : sayCamp ? "Leave camp by " : "Start by ") + clockOf(fc, st) + (daysEarly === 1 ? " the night before" : "")}</div>
          <div style={{ fontSize: 12, color: C.textSub, lineHeight: 1.5, marginTop: 2 }}>{why + (legs.wholeDay ? ". The route publishes one whole-day time (" + hrs(legs.wholeDay) + ") with no split, so the way up is counted as " + Math.round(LIMITS.wholeDayUpShare * 100) + "% of it: a rule of thumb that errs early. It is a fit party’s time, so a slower party should start earlier still." : P.legsStored ? ". Times are this route’s published times for a fit party (Plan tab), so a slower party should start earlier." : ". Times are the Plan tab’s estimate at its own fitness and pack.")}</div>
        </div>;
    } else if (day.noFreeze && floor) {
      startEl = <div style={{ fontSize: 13, color: C.textSub, lineHeight: 1.5 }}>{"No start time from the snow: it didn’t freeze overnight at " + uElev(floor.ft) + ", so there is no frozen window to be back down in."}</div>;
    } else if (snowLegs && floor && day.softAt == null) {
      startEl = <div style={{ fontSize: 13, color: C.textSub, lineHeight: 1.5 }}>{"The snow at " + uElev(floor.ft) + " stays below freezing all day — no softening deadline from the forecast."}</div>;
    }
  }

  const s = day.sum;
  /* WHERE THIS CARD READS, in one place (owner 2026-12-16): the summit and its height first, or the mid-mountain waypoint the climber picked. */
  const atMid = !!mid && mAt === "mid";
  const topWhat = pt.elevFt != null ? uElev(pt.elevFt) : groundFt(fc) != null ? uElev(Math.round(groundFt(fc) / 10) * 10) + ", the ground height at the map point" : "the area’s height";
  const topWhere = pt.pinned ? (pt.role === "Summit" ? "the summit, " : "the top of the climb, ") + topWhat + " (" + pt.name + ")" : topWhat + (pt.elevFt != null ? ", the climb’s high point," : "") + " over " + pt.name;
  const midWhere = mid ? (mid.role === "Camp" ? "a camp partway up, " : "a point partway up, ") + uElev(mid.elevFt) + " (" + mid.name + ")" + (pt.elevFt != null ? ", " + uElev(pt.elevFt - mid.elevFt) + " below the top" : "") : "";
  const atSw = mid ? { sel: mAt, onPick: function (k: "top" | "mid") { setMAt(k); }, top: (pt.role || "Summit") + (pt.elevFt != null ? " · " + uElev(pt.elevFt) : ""), mid: "Mid-mountain · " + uElev(mid.elevFt) } : null;
  const midSum = (function () {
    if (!atMid || !wxMid || !wxMid.data) return null;
    const mf = wxMid.data, md = localDays(mf).find(function (d: { date: string }) { return d.date === day.date; });
    return md ? daySummary(mf, md) : null;
  })();
  const rs = atMid ? midSum : s;
  const readout = !rs ? [] : [["High / low", rs.hi != null ? uTemp(rs.hi) + " / " + uTemp(rs.lo) : "—"], ["Freezing level", rs.flLo != null ? uElev(Math.round(rs.flLo / 100) * 100) + "–" + uElev(Math.round(rs.flHi / 100) * 100) : "—"], ["Gusts, any hour", rs.gust != null ? uWind(rs.gust) : "—", rs.gust != null && rs.gustDay != null ? "daylight hours: " + uWind(rs.gustDay) : null]].concat(rs.free != null && kind !== "waterfall" && kind !== "cragmixed" ? [[atMid ? "Wind at this height, any hour" : pt.elevFt != null ? "Wind at the summit's height, any hour" : "Wind at the map point's height, any hour", uWind(rs.free), "in the free air, not over the model's ground"]] : []).concat([["New snow", uSnowfall(rs.snow)]]);
  /* SWITCHING DAY WITHOUT SCROLLING BACK UP (owner, 2026-10-16: "you have to scroll up every time to switch the
     day ... make it easier to switch the day on each section"). The strip says in words which day every section
     below shows, and each day section's heading (alerts, hour by hour, snowfall, air) carries its own ‹ › to step
     the SAME day for all of them. NOT a sticky strip: #appscroll is overflow:auto but grows to its content (the
     document scrolls), so a sticky child binds to a box that never scrolls and rides away with the page --
     measured live 2026-10-21. */
  const di = Math.min(dayI, days.length - 1);
  const nav = { prev: di > 0 ? { go: function () { setDayI(di - 1); }, name: dayName(days[di - 1], di - 1) } : null, next: di < days.length - 1 ? { go: function () { setDayI(di + 1); }, name: dayName(days[di + 1], di + 1) } : null };
  // The route's own published start (timing.recommendedStart, free prose: "2:30 AM from camp"), beside the one
  // counted from the forecast -- the Plan tab shows it too. Shown only where the card gives a start box.
  const pubStart = route.timing && typeof route.timing.recommendedStart === "string" && route.timing.recommendedStart.trim() ? route.timing.recommendedStart.trim() : null;
  const fullDay = dayText(day.date,"longDay");
  return <div><div style={{ padding: "2px 0 4px", marginBottom: 8 }}>
    <div aria-live="polite" style={{ fontSize: 12, color: C.textSub, marginBottom: 4 }}>{"Showing "}<b style={{ color: C.text }}>{(Math.min(dayI, days.length - 1) === 0 ? "today, " : "") + fullDay}</b>{" — every section below is for this day."}</div>
    <div role="group" aria-label="Day" style={{ display: "flex", gap: 4, overflowX: "auto", paddingBottom: 4 }}>{days.map(function (d: ForecastBoxDay, i: number) {
      const on = i === Math.min(dayI, days.length - 1), w = nWarn(d), c = nCaution(d);
      return <button key={d.date} onClick={function () { setDayI(i); }} aria-pressed={on} aria-label={dayName(d, i) + ", " + (d.sum.hi != null ? uTemp(d.sum.hi) + "/" + uTemp(d.sum.lo) + ", " : "") + (w + c === 0 ? "no flags" : (w ? w + " warning" + (w === 1 ? "" : "s") : "") + (w && c ? " and " : "") + (c ? c + " caution" + (c === 1 ? "" : "s") : ""))} style={{ flex: "0 0 58px", width: 58, boxSizing: "border-box", minHeight: 58, padding: "8px 2px", borderRadius: 8, border: "1px solid " + (on ? C.brand : C.border), background: on ? "transparent" : "transparent", color: C.text, cursor: "pointer", textAlign: "center" }}>
        {/* The name reads what the button shows, in its order (WCAG 2.5.3): day, then high/low, then the flags the dots stand for. The spaces between the stacked blocks render nothing; they keep "Wed" and "14°" separate words. */}
        <div style={{ fontSize: 12, fontWeight: 700 }}>{dayName(d, i)}</div>{" "}
        <div style={{ minHeight: 10, lineHeight: "10px" }}>{Array.from({ length: Math.min(w, 3) }, function (_, j) { return <span key={"w" + j}>{dot(C.red)}</span>; })}{Array.from({ length: Math.min(c, 3) }, function (_, j) { return <span key={"c" + j}>{dot(C.amber)}</span>; })}</div>{" "}
        <div style={{ fontSize: 11, color: C.textMuted }}>{d.sum.hi != null ? uTemp(d.sum.hi) + "/" + uTemp(d.sum.lo) : ""}</div>
      </button>;
    })}</div></div>
    <div style={box}>
    <DayHead title={"CONDITIONS · " + KIND_LABEL[kind].toUpperCase()} dayLabel={dayName(day, di)} nav={nav} />
    {/* THE DAY'S FLAGS, COUNTED, AS THE CARD'S HEADLINE (2026-12-25): the display face a route's name is set in, so the one card on the tab leads with what it found. It counts what is listed under it and judges nothing. */}
    <div data-flag-headline="" style={{ fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: 600, lineHeight: 1.1, letterSpacing: 0.3, color: nWarn(day) ? C.red : nCaution(day) ? C.amber : C.text, margin: "4px 0 12px" }}>{flagCount(day)}</div>
    {startEl || sunEl ? <div style={{ ...noteBox(null, C.surface), marginBottom: 12 }}>{startEl}{pubStart ? <div style={{ fontSize: 12, color: C.text, lineHeight: 1.5, marginTop: 8 }}><b>{"This route’s usual start: "}</b>{pubStart}</div> : null}{sunEl}</div> : null}
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
      {day.flags.length ? day.flags.map(function (f: ForecastBoxFlag, i: number) { const col = f.level === "warn" ? C.red : C.amber; return <div key={f.key + i} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, color: C.text, lineHeight: 1.45 }}><span aria-hidden="true" style={{ ...knotMark(col), marginTop: 4 }} /><span><b style={{ color: col }}>{f.level === "warn" ? "Warning: " : "Caution: "}</b>{flagText(f, fc)}</span></div>; })
        : <div style={{ fontSize: 13, color: C.textSub, lineHeight: 1.5 }}>Nothing in the forecast flags this day.</div>}
    </div>
    <RangeLine route={route} sum={day.sum} days={days} dayI={di} dayName={dayName} />
    {atSw ? <ReadAtSwitch label="Where this day is read" {...atSw} /> : null}
    {atMid && !midSum ? (wxMid && wxMid.error ? <div style={{ fontSize: 13, color: C.textSub, lineHeight: 1.5, marginBottom: 8 }}>{"Couldn’t load the forecast at mid-mountain. "}<button onClick={function () { setWxMidTries(wxMidTries + 1); }} style={{ minHeight: 44, background: "none", border: "none", color: C.blue, fontSize: 13, fontWeight: 700, padding: 0, cursor: "pointer" }}>Try again</button></div>
      : wxMid && wxMid.data ? <div style={{ fontSize: 13, color: C.textSub, lineHeight: 1.5, marginBottom: 8 }}>The forecast at mid-mountain doesn’t reach this day.</div>
      : <LoadingRows C={C} label="Loading the forecast at mid-mountain…" />) : null}
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 8 }}>{readout.map(function (r) { return <div key={r[0]} style={{ borderLeft: "1px solid " + C.border, padding: "1px 0 1px 8px", minWidth: 0 }}><div style={{ fontSize: 11, color: C.textMuted, fontWeight: 700 }}>{r[0]}</div><div style={{ fontFamily: FONT_MONO, fontSize: 13, color: C.text, fontWeight: 600 }}>{r[1]}</div>{r[2] ? <div style={{ fontSize: 11, color: C.textMuted, marginTop: 1 }}>{r[2]}</div> : null}</div>; })}</div>
    <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.5 }}>
      {"Read at " + (atMid ? midWhere + ". The flags, the start and the hour by hour are still read at " + topWhere : topWhere) + "." + (floor && floor.basis === "trailhead" ? " Snow is assumed to reach down to " + uElev(floor.ft) + ", halfway between the trailhead and the top." : floor && floor.basis === "halfway" ?" Snow is assumed to reach down to " + uElev(floor.ft) + ", halfway up the climb." : floor && floor.basis === "camp" ? " Snow is read down to high camp, " + uElev(floor.ft) + "." : "") + " Flags are rules of thumb, not a go/no-go. " + (kind === "glacier" && bridges !== "yes" ? BLIND_GLACIER_OPEN : BLIND[kind]) + snowFreeNote(terrain) + ((fc as { partial?: boolean }).partial ? " Part of this forecast did not load (the read at the summit's own height, or the wind in the free air there), so its wind, rain and snow may be read lower down; open the tab again to retry." : "")}
    </div>
  </div>
  <DayByDay days={days} di={di} pick={setDayI} dayName={dayName} nWarn={nWarn} nCaution={nCaution} fc={fc} legs={legs} startOn={kind !== "waterfall" && kind !== "cragmixed"} />
  <AlertsSection day={day} dayLabel={dayName(day, Math.min(dayI, days.length - 1))} nav={nav} alerts={alerts} fc={fc} onRetry={function () { setAlertTries(alertTries + 1); }} />
  {(function () {
    /* WHERE THE MODELS ARE READ, said first (owner 2026-12-16: "be more clear that this is the reading at the summit"):
       the switch names the point and its height, and the line over the table says it. At mid-mountain the
       "This forecast" row (the summit's printed day) and the off-the-models marks are left out: they are the top's. */
    const m = atMid ? spMid : sp, where = atMid ? midWhere : topWhere;
    return <ForecastModels head={<DayHead title="FORECAST MODELS" dayLabel={dayName(day, di)} date={dayText(day.date,"day")} nav={nav} />} rows={m ? modelDays(m, day.date) : []} state={m ? "ok" : (atMid ? spMidErr : spErr) ? "error" : "loading"} showFl={true}
      hours={m ? modelHours(m, day.date, 3) : null} ens={m ? ensembleDay((m as { ens?: unknown }).ens, day.date) : null} split={atMid ? [] : (function () { const f = day.flags.find(function (x) { return x.key === "models-disagree"; }); return f && f.v && Array.isArray((f.v as { over?: unknown }).over) ? (f.v as { over: string[] }).over : []; })()}
      shown={atMid ? null : { hi: s.hi, lo: s.lo, gust: s.gust, rain: s.precip, fl: s.flMean, snow: s.snow, liquid: s.liquid }} where={where} at={atSw} atMid={atMid} onRetry={function () { if (atMid) setSpMidTries(spMidTries + 1); else setSpTries(spTries + 1); }} />;
  })()}
  <HourByHour key={day.date} fc={fc} day={day} dayLabel={dayName(day, Math.min(dayI, days.length - 1))} nav={nav} pt={pt} floor={floor} legs={legs} snowLegs={snowLegs} aloft={kind !== "waterfall" && kind !== "cragmixed"} />
  <SnowfallSection fc={fc} day={day} dayLabel={dayName(day, Math.min(dayI, days.length - 1))} nav={nav} />
  <AirSection day={day} dayLabel={dayName(day, Math.min(dayI, days.length - 1))} nav={nav} air={air} onRetry={function () { setAirTries(airTries + 1); }} />
  <SunShadeSection route={route} kind={kind} terrain={terrain} pt={pt} fc={fc} day={day} isToday={di === 0} dayLabel={dayName(day, di)} nav={nav} />
  </div>;
}
