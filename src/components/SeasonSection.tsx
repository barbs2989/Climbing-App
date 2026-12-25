import { useState, useEffect } from "react";
import { fetchAlpineClimate } from "../../lib/forecast.js";
import { DRY_DAY_IN } from "../../lib/conditionsScore.js";
import CardHead from "./CardHead.tsx";
import { HEAD, MUTED, RETRY } from "../../lib/alpineConditionsShared.js";
import LoadingRows from "./LoadingRows.tsx";
import { C, DLOCALE, uSnowfall, uTemp, uElev, uPrecip } from "../../ClimbMatchCore.jsx";

/* SEASON AT THE TOP: five years of monthly averages read at the top of the climb -- high and low,
   the share of days that stayed dry (DRY_DAY_IN), and snowfall in a month with an inch or more. A guide to the season, never a forecast,
   and the section says where it was read every time. */
export interface SeasonSectionProps {
  /** The forecast point; elevFt is the top of the climb, when known. */
  pt: { lat: number; lng: number; elevFt: number | null };
}
type SeasonSectionState = { m: Awaited<ReturnType<typeof fetchAlpineClimate>>; error?: undefined } | { error: true; m?: undefined };
export default function SeasonSection({ pt }: SeasonSectionProps) {
  const [st, setSt] = useState<SeasonSectionState | null>(null), [tries, setTries] = useState(0);
  useEffect(function () {
    let live = true; setSt(null);
    fetchAlpineClimate(pt.lat, pt.lng, pt.elevFt).then(function (m) { if (live) setSt({ m }); }, function () { if (live) setSt({ error: true }); });
    return function () { live = false; };
  }, [pt.lat, pt.lng, pt.elevFt, tries]);
  const head = <CardHead style={HEAD}>Climate at the top</CardHead>;
  if (!st) return <div aria-busy="true">{head}<LoadingRows C={C} label="Loading the climate at the top…"/></div>;
  if (st.error) return <div>{head}<div style={{ ...MUTED, color: C.amber }}>Couldn’t load the climate. This says nothing about the season.</div><button onClick={function () { setTries(tries + 1); }} style={RETRY}>Try again</button></div>;
  const m = st.m, now = new Date().getMonth();
  const name = function (i: number) { return new Date(Date.UTC(2026, i, 15)).toLocaleDateString(DLOCALE, { month: "short", timeZone: "UTC" }); };
  const top = Math.max(...m.months.map(function (x) { return x.dryPct; })), driest = m.months.map(function (x, i) { return { i, p: x.dryPct }; }).filter(function (x) { return x.p >= top - 5; });
  return <div>{head}
    <div style={{ fontSize: 13, color: C.text, lineHeight: 1.5, marginBottom: 6 }}><b>{driest.length > 6 ? "No month stands out as driest" : "Driest: " + driest.map(function (x) { return name(x.i) + " (" + Math.round(x.p) + "% of days)"; }).join(", ")}</b></div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 4, marginBottom: 6 }}>{m.months.map(function (x, i) {
      return <div key={i} aria-current={i === now ? "date" : undefined} style={{ background: C.surface, border: "1px solid " + (i === now ? C.blue : "transparent"), borderRadius: 8, padding: "4px 4px", textAlign: "center", minWidth: 0 }}>
        <div style={{ fontSize: 10.5, color: C.textMuted, fontWeight: 700 }}>{name(i)}</div>
        <div style={{ fontSize: 12, color: C.text, fontWeight: 700 }}>{uTemp(x.hi)}<span style={{ color: C.textMuted, fontWeight: 500 }}>{"/" + uTemp(x.lo)}</span></div>
        <div style={{ fontSize: 11, color: x.dryPct >= top - 5 ? C.green : C.textSub, fontWeight: 600 }}>{Math.round(x.dryPct) + "% dry"}</div>
        {x.snow != null && x.snow >= 1 ? <div style={{ fontSize: 10, color: C.textSub, overflowWrap: "anywhere" }}>{uSnowfall(x.snow) + " snow"}</div> : null}
      </div>;
    })}</div>
    <div style={MUTED}>{"Averages for " + m.years + " at " + (pt.elevFt != null ? uElev(pt.elevFt) + ", the top of this climb" : "the area’s height") + " — a guide to the season, not a forecast. Dry means under " + uPrecip(DRY_DAY_IN) + " of rain or melted snow in the day; it says nothing about snow or ice on the route."}</div>
  </div>;
}
