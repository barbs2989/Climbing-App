import { useCondPrefs, scopeForDiscipline, limitName, RANGE_ONLY, CondPrefsControls } from "../../lib/CondPrefs.jsx";
import { useState } from "react";
import { catOf, uTemp, uWind, uSnowfall, uPrecip, C } from "../../ClimbMatchCore.jsx";
import { rangeNote } from "../../lib/alpineConditions.js";
import { limitReads, limitDay } from "../../lib/condLimitReads.js";
import type { limitFacts } from "../../lib/condLimitReads.js";

/* "Your range" and "your limits": what the climber set for THIS kind of climbing (mountaineering, scrambling, alpine,
   ice and mixed each have their own), against the day on screen. Neutral colour on purpose: these are preferences,
   not hazards, so they never read like a flag and never feed the ones above (rangeNote, lib/condLimits.js).
   With nothing set it shows only the way to set them. */
export interface RangeLineProps {
  route: Parameters<typeof catOf>[0];
  /** The day's daySummary: only the high and low are read. */
  sum: { hi: number | null; lo: number | null };
  /** The days on the strip, each with its limitFacts. */
  days: { date: string; facts: ReturnType<typeof limitFacts> }[];
  /** Which of `days` is on screen. */
  dayI: number;
  dayName: (d: never, i: number) => string;
}
type Read = ReturnType<typeof limitReads>[number];
// What the forecast says, in the climber's units, for one limit.
function said(r: Read): string {
  if (r.state === "unknown") return r.key === "aqi" ? "no smoke forecast for this day" : "not enough to tell";
  if (r.key === "freeze") return r.state === "na" ? "doesn’t apply: this route is off the snow" : r.v ? "freezes for " + r.v + " h overnight" : "no freeze overnight";
  if (r.key === "wind") return "gusts to " + uWind(r.v) + (r.state === "out" ? ", over your " + uWind(r.limit) : "");
  if (r.key === "snow") return (r.v != null && r.v >= 0.1 ? uSnowfall(r.v) : "none") + (r.state === "out" && r.limit ? ", over your " + uSnowfall(r.limit) : "");
  if (r.key === "dry") return r.state === "out" ? uPrecip(r.v) + " of rain in the " + r.limit + " h before the day, or on it" : "no rain in the " + r.limit + " h before the day, or on it";
  if (r.key === "cold") return r.v + " of the " + r.of + " days before stayed below freezing" + (r.state === "out" ? ", under your " + r.limit : "");
  if (r.key === "storm") return r.state === "out" ? "possible this day" : "none in the forecast";
  if (r.key === "clear") return r.v ? r.v + " daylight hour" + (r.v === 1 ? "" : "s") + " in fog" : "no fog in daylight";
  return "AQI " + r.v + (r.state === "out" ? ", over your " + r.limit : "");
}
const STATE: Record<Read["state"], string> = { in: "Inside", out: "Outside", unknown: "Not known", na: "—" };
export default function RangeLine({ route, sum, days, dayI, dayName }: RangeLineProps) {
  const p = useCondPrefs();
  const [open, setOpen] = useState(false);
  // An aid route with this card is a big wall, read as alpine rock.
  const cat = catOf(route), scope = scopeForDiscipline(cat === "aid" ? "alpine" : cat);
  const name = ((RANGE_ONLY as Record<string, string>)[scope] || "climbing").toLowerCase();
  const range = p.temp[scope] || null;
  const n = range && sum ? rangeNote(range, sum.hi, sum.lo) : null;
  // "to", not a dash: a mountain range runs below zero, and "-1°–50°" reads as a minus beside a dash.
  const r = range ? uTemp(range[0]) + " to " + uTemp(range[1]) : "";
  const text = !n ? null : n.rel === "within" ? "Inside your " + r + " range for the whole day (" + uTemp(sum.lo) + " to " + uTemp(sum.hi) + ")."
    : n.rel === "below" ? "Colder than your " + r + " range for the whole day (high " + uTemp(sum.hi) + ")."
    : n.rel === "above" ? "Warmer than your " + r + " range for the whole day (low " + uTemp(sum.lo) + ")."
    : n.rel === "partly-below" ? "Part of the day is colder than your " + r + " range (down to " + uTemp(sum.lo) + ")."
    : n.rel === "partly-above" ? "Part of the day is warmer than your " + r + " range (up to " + uTemp(sum.hi) + ")."
    : "Both colder and warmer than your " + r + " range at times (" + uTemp(sum.lo) + " to " + uTemp(sum.hi) + ").";
  const day = days[dayI], reads = day ? limitReads(p.mtn, scope, day.facts) : [];
  const week = days.map(function (d) { return limitDay(limitReads(p.mtn, scope, d.facts)); });
  const names = function (s: string) { return week.map(function (w, i) { return w === s ? dayName(days[i] as never, i) : ""; }).filter(Boolean).join(", "); };
  const fits = names("in"), unsure = names("unknown");
  return <div style={{ marginBottom: 10 }}>
    {text || reads.length ? <div style={{ fontSize: 12, fontWeight: 800, color: C.text, marginBottom: 4 }}>{"Your " + name + " conditions"}</div> : null}
    {text ? <div style={{ fontSize: 12.5, color: C.textSub, lineHeight: 1.5, marginBottom: 4 }}>{text}</div> : null}
    {reads.map(function (x: Read) { return <div key={x.key} style={{ display: "flex", gap: 8, fontSize: 12.5, color: C.textSub, lineHeight: 1.5, marginBottom: 2 }}><b style={{ flex: "0 0 66px", color: C.text }}>{STATE[x.state]}</b>{" "}<span style={{ minWidth: 0 }}>{limitName(x.key, scope) + ": " + said(x)}</span></div>; })}
    {week.some(Boolean) ? <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.5, marginTop: 4 }}>{(fits ? "Days inside all your limits: " + fits + "." : "No day here is known to be inside all your limits.") + (unsure ? " Can’t be judged in full: " + unsure + "." : "") + " Your own preferences, not a safety check."}</div> : null}
    <button onClick={function () { setOpen(!open); }} aria-expanded={open} style={{ background: "none", border: "none", padding: "4px 0", minHeight: 44, color: C.blue, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{open ? "Hide your " + name + " conditions" : (text || reads.length ? "Change" : "Set") + " your " + name + " conditions"}</button>
    {open ? <div style={{ background: C.surface, border: "1px solid " + C.border, borderRadius: 12, padding: "12px 12px", marginTop: 6 }}><CondPrefsControls disc={scope} /></div> : null}
  </div>;
}
