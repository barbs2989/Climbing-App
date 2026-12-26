// The Conditions tab for alpine, mountaineering, scrambling, ice and mixed routes: route-aware FLAGS
// and a start time, never a score (owner decision 2026-10-07). The judgement lives in
// lib/alpineConditions.js; this file only fetches, picks the day and words the flags in the
// climber's own units. The crag score (ConditionsScoreCard) is a different card for different
// disciplines -- the two never render on one route.
import { useMemo } from "react";
import { ROUTE_GAP, wpIs, wpPlaced, catOf } from "../ClimbMatchCore.jsx";
import { condKind } from "./alpineConditions.js";
import { routeTerrain } from "./terrain.js";
import { reportFreshness, recentOutcomes, BOX, clockOf, sunPins, groundFt, KIND_LABEL, flagText, sunFace } from "./alpineConditionsShared.js";
import ReportFreshness from "../src/components/ReportFreshness.tsx";
import OutcomesSection from "../src/components/OutcomesSection.tsx";
import SeasonSection from "../src/components/SeasonSection.tsx";
import BackupPeaks from "../src/components/BackupPeaks.tsx";
import SnowSection from "../src/components/SnowSection.tsx";
import AvalancheSection from "../src/components/AvalancheSection.tsx";
import StreamsSection from "../src/components/StreamsSection.tsx";
import ForecastBox from "../src/components/ForecastBox.tsx";
import { forecastPointsOf } from "../src/components/WeatherPanel.tsx";
export { reportFreshness, recentOutcomes, clockOf, sunPins, groundFt, KIND_LABEL, flagText, sunFace };

/* The forecast point: the route's own summit/top-out pin, else its area's coordinate at the route's
   high point (high_point_ft agrees with the summit pin exactly on 83.5% of rows). */
export function forecastPoint(route, mtn) {
  const wps = (route.waypoints || []).filter(wpPlaced);
  const top = wps.find(function (w) { return wpIs(w, "Summit") || wpIs(w, "Topout"); });
  const area = route._dbArea || mtn || {};
  const camps = wps.filter(function (w) { return wpIs(w, "Campsite") && w.elev != null; });
  const campFt = camps.length ? Math.max.apply(null, camps.map(function (w) { return +w.elev; })) : null;
  const elev = top && top.elev != null ? +top.elev : route.highPointFt != null ? +route.highPointFt : area.elevation != null ? +area.elevation : null;
  const lat = top ? +top.lat : area.lat != null ? +area.lat : mtn && mtn.lat != null ? +mtn.lat : null;
  const lng = top ? +top.lng : area.lng != null ? +area.lng : mtn && mtn.lng != null ? +mtn.lng : null;
  if (lat == null || lng == null || !isFinite(lat) || !isFinite(lng)) return null;
  return { lat, lng, elevFt: elev != null && isFinite(elev) ? elev : null, campFt, name: top ? (top.name || "the summit") : (area.name || "the area"), pinned: !!top, role: top ? (wpIs(top, "Summit") ? "Summit" : "Top of the climb") : "High point" };
}

/* MID-MOUNTAIN, for FORECAST MODELS (owner 2026-12-16: "are we able to also give them an option mid mountain using
   the waypoints?"): the same middle point the Weather panel offers (forecastPointsOf: the highest camp, else the
   waypoint nearest halfway between trailhead and summit), so the two sections never name different middles. Offered
   only when it is a real step down: it has a height and sits at least MID_DROP_FT below the point the card reads. */
export const MID_DROP_FT = 1000;
export function forecastMidPoint(route, pt) {
  if (!pt || pt.elevFt == null) return null;
  const m = forecastPointsOf(route.waypoints || [], null, false).find(function (w) { return w.role === "Camp" || w.role === "Midpoint"; });
  if (!m || m.elev == null || !isFinite(+m.elev) || +m.elev > pt.elevFt - MID_DROP_FT || !isFinite(m.lat) || !isFinite(m.lng)) return null;
  return { lat: m.lat, lng: m.lng, elevFt: +m.elev, name: m.name || (m.role === "Camp" ? "the camp" : "partway up"), role: m.role };
}

/* aspectEl: ASPECT & SUN, drawn right after the forecast box, whose last section is SUN AND SHADE (owner, 2026-12-16:
   "Aspect and sun needs to be near shade map"). seasonEl: the route's one SEASON section, drawn right after CLIMATE AT
   THE TOP (owner, 2026-12-16: "Climate by month needs to be near season"). Both draw even when the card has nothing
   else to say, so neither is lost. */
export default function AlpineConditionsCard({ route, mtn, calc, activity, reportsUnavailable, aspectEl = null, seasonEl = null, forecastEl = null, onOpenArea = undefined }) {
  /* Read as of TODAY: a route whose usual line melts out (routes.snow_free_from, lib/terrain.js snowFreeOn) is a dry
     route past that date, so it loses its snow and glacier flags then and keeps them before. The card covers this
     week, so today's date stands for all seven days. */
  const day = new Date().toDateString();
  const terrain = useMemo(function () { return routeTerrain(route, { on: new Date(day) }); }, [route, day]);
  const kind = condKind(route, terrain, catOf(route));
  const pt = useMemo(function () { return forecastPoint(route, mtn); }, [route, mtn]);
  /* Only on a climb that goes UP a mountain: crag-style ice and mixed (waterfall, cragmixed) are read at the crag, as
     sport, trad, top-rope and bouldering are (those never reach this card: ConditionsScoreCard). */
  const mid = useMemo(function () { return kind === "waterfall" || kind === "cragmixed" ? null : forecastMidPoint(route, pt); }, [route, pt, kind]);
  if (!kind) return aspectEl || seasonEl || forecastEl ? <div>{forecastEl}{aspectEl}{seasonEl ? <div style={{ marginTop: ROUTE_GAP }}>{seasonEl}</div> : null}</div> : null;
  /* Avalanche danger unless the route's own data rules avalanche terrain out (terrain.avalanche
     "no": a dry rock scramble). "unknown" still shows it -- suppression needs evidence. */
  const avyOn = terrain.avalanche !== "no";
  const th = pt ? (route.waypoints || []).filter(wpPlaced).find(function (w) { return wpIs(w, "Trailhead"); }) : null;
  const trailhead = th ? { lat: +th.lat, lng: +th.lng, name: th.name || "the trailhead" } : pt ? { lat: pt.lat, lng: pt.lng, name: null } : null;
  return <div>
    <ForecastBox route={route} calc={calc} kind={kind} terrain={terrain} pt={pt} mid={mid} />
    {forecastEl ? <div style={{ marginTop: ROUTE_GAP }}>{forecastEl}</div> : null}
    {aspectEl ? <div style={{ marginTop: ROUTE_GAP }}>{aspectEl}</div> : null}
    {/* A backup for a wet week, on a climb that goes up a mountain (an ice or mixed crag is picked for its ice, not a dry day). */}
    {pt && kind !== "waterfall" && kind !== "cragmixed" ? <div style={BOX}><BackupPeaks pt={pt} onOpenArea={onOpenArea} /></div> : null}
    {/* Each of these is its own open section (they shared one box until 2026-12-25, five headings deep with no rule between them). Recent outcomes and How recent the reports are stay together: both read the reports. */}
    {pt && avyOn ? <div style={BOX}><AvalancheSection pt={pt} /></div> : null}
    {pt ? <div style={BOX}><SnowSection pt={pt} /></div> : null}
    {pt && kind !== "waterfall" && kind !== "cragmixed" ? <div style={BOX}><StreamsSection pt={pt} base={trailhead} /></div> : null}
    {pt ? <div style={BOX}><OutcomesSection activity={activity} /><ReportFreshness activity={activity} unavailable={reportsUnavailable} /></div> : null}
    {pt ? <div style={BOX}><SeasonSection pt={pt} /></div> : null}
    {seasonEl ? <div style={{ marginTop: ROUTE_GAP }}>{seasonEl}</div> : null}
  </div>;
}

