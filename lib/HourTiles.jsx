// The labelled boxes the Conditions tabs draw an hour (or a day) with, so one reading is one box with
// its own name, its own period and its own unit -- on the crag card, the weather list and the alpine
// card alike (owner, 2026-10-08: "temp, rain, wind and gusts need their own boxes... be clearer").
//
// WHY EVERY BOX NAMES ITS PERIOD. Open-Meteo stamps an hour T and means two different things by it
// (open-meteo.com/en/docs, verified 2026-10-08): temperature, wind speed, humidity, cloud cover and the
// freezing level are the reading AT T, but precipitation, rain, snowfall, the chance of precipitation
// and the 10 m GUST are the sum / probability / maximum of the PRECEDING hour (T-1 to T). One label for
// both -- "2 PM" -- is wrong for half of the numbers beside it, so the boxes carry `at(T)` or
// `spanEnding(T)` and never share a time.
import { knotHead } from "./accents.js";
import { useRef, useEffect } from "react";
import { C } from "../ClimbMatchCore.jsx";
import { FONT_MONO } from "./fonts.js";
import { boxZoom } from "./wideLayout.js";
import { FONT_DISPLAY } from "./fonts.js";

const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
// The direction the wind blows FROM, as 16-point compass text; null when there is no direction.
export function compass(deg) {
  if (deg == null || isNaN(deg)) return null;
  return COMPASS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}
// "2 PM" for a local hour 0-23.
export function clockHr(hr) { const h = ((hr % 24) + 24) % 24; return (h % 12 || 12) + (h < 12 ? " AM" : " PM"); }
// The hour that ENDS at `endHr`: "1–2 PM", "11 AM–12 PM", "11 PM–12 AM".
export function spanEnding(endHr) {
  const e = ((endHr % 24) + 24) % 24, s = (e + 23) % 24, sm = s < 12 ? "AM" : "PM", em = e < 12 ? "AM" : "PM", sh = s % 12 || 12, eh = e % 12 || 12;
  return sm === em ? sh + "–" + eh + " " + em : sh + " " + sm + "–" + eh + " " + em;
}

// One reading. `tone` is a palette colour for the value (and a tinted edge); `wide` takes the full row.
// `when` is said in words: "at 2 PM" reads "At 2 PM" (the reading at that moment), a bare span like
// "1–2 PM" reads "During 1–2 PM" (the total or peak over that hour).
export function whenText(when) {
  if (!when) return null;
  if (/^\d/.test(when)) return "During " + when;
  return when.charAt(0).toUpperCase() + when.slice(1);
}
// A value with a number in it is set in the number face (lib/fonts.js); a word ("None", "Trace") stays in the body face.
// The face's space is a full digit wide, so it is drawn in: "14 mph", not "14  mph".
const FIGURE = { fontFamily: FONT_MONO, fontSize: 20, fontWeight: 600, wordSpacing: "-0.25em" };
/** @param {{label: string, when?: string|null, value?: import("react").ReactNode, sub?: import("react").ReactNode, tone?: string|null, wide?: boolean}} props */
export function Tile({ label, when, value, sub, tone, wide }) {
  return <div style={{ padding: "2px 0", margin: "3px 0", minWidth: 0, gridColumn: wide ? "1 / -1" : undefined }}>
    <div style={{fontSize: 12,fontWeight: 800,color: C.label,textTransform: "uppercase",letterSpacing: 0.5,...knotHead(tone || C.borderHi),fontFamily:FONT_DISPLAY,fontSize:18,fontWeight:600,letterSpacing:0.7,textTransform:"uppercase",color:C.text,lineHeight:1.2}}>{label}</div>
    {when ? <div style={{ fontSize: 12, fontWeight: 600, color: C.textMuted, marginTop: 2 }}>{whenText(when)}</div> : null}
    <div style={{ ...(typeof value === "string" && /\d/.test(value) ? FIGURE : { fontSize: 21, fontWeight: 800 }), color: tone || C.text, marginTop: 4, lineHeight: 1.15, overflowWrap: "anywhere" }}>{value}</div>
    {sub ? <div style={{ fontSize: 12, color: C.textSub, marginTop: 3, lineHeight: 1.4 }}>{sub}</div> : null}
  </div>;
}
// A titled group of tiles ("Temperature", "Wind", ...) so a dozen readings read as three small topics.
/** @param {{title: string, children?: import("react").ReactNode, min?: number}} props */
export function TileGroup({ title, children, min }) {
  return <div style={{ marginTop: 12 }}>
    <div style={{ fontSize: 13, fontWeight: 800, color: C.text, margin: "0 0 8px", paddingBottom: 4, borderBottom: "1px solid " + C.borderLight }}>{title}</div>
    <TileGrid min={min}>{children}</TileGrid>
  </div>;
}
// A reading the forecast did not carry: said, never a blank and never a zero.
export const NOT_MEASURED = <span style={{ color: C.textMuted, fontSize: 13, fontWeight: 600 }}>Not measured</span>;

/** @param {{children?: import("react").ReactNode, min?: number}} props */
export function TileGrid({ children, min }) {
  // A lone tile keeps a tile's width instead of stretching across the whole card.
  const lone = [children].flat(Infinity).filter(Boolean).length === 1;
  return <div style={{ display: "grid", gridTemplateColumns: lone ? "minmax(" + (min || 130) + "px,220px)" : "repeat(auto-fit,minmax(" + (min || 130) + "px,1fr))", gap: 8 }}>{children}</div>;
}

/* THE HOUR STRIP: a scrolling row of hour chips with an Earlier / Later step on either side (owner, 2026-10-15:
   "hour by hour doesn't click well when going to the next hour"). Two things made the next hour hard to reach:
   there was no step control, so the only way on was to tap the next chip; and every tap re-centred the row with an
   INSTANT scrollLeft jump, so the chip you meant to tap next leapt out from under your finger. Now the row only
   moves when the picked chip (with a neighbour either side) is not already in view, and it glides there; a new
   day, or the first paint, still lands at once. `children` are the chips, one per index, in order. */
/** @param {{index: number, count: number, onPick: (j: number) => void, label: (j: number) => string, children?: import("react").ReactNode}} props */
export function HourStepper({ index, count, onPick, label, children }) {
  const rowRef = useRef(null), seen = useRef(null);
  useEffect(function () {
    const row = rowRef.current, b = row && row.children[index];
    if (!b) return;
    const first = seen.current !== count; seen.current = count;
    const rr = row.getBoundingClientRect(), br = b.getBoundingClientRect(), pad = b.offsetWidth + 5;
    if (!first && br.left - pad >= rr.left && br.right + pad <= rr.right) return;
    const left = row.scrollLeft + (br.left - rr.left) / boxZoom(row) - (row.clientWidth - b.offsetWidth) / 2;
    if (first || !row.scrollTo) row.scrollLeft = left; else row.scrollTo({ left: left, behavior: "smooth" });
  }, [index, count]);
  const step = function (d) { const j = index + d; if (j >= 0 && j < count) onPick(j); };
  const arrow = function (d) {
    const off = d < 0 ? index <= 0 : index >= count - 1;
    return <button onClick={function () { step(d); }} disabled={off} aria-label={(d < 0 ? "Earlier hour" : "Later hour") + (off ? "" : ", " + label(index + d))} style={{ flex: "0 0 auto", width: 44, minHeight: 44, borderRadius: 8, border: "1px solid " + C.border, background: C.surface, color: off ? C.textMuted : C.text, fontSize: 20, fontWeight: 800, lineHeight: 1, cursor: off ? "default" : "pointer", opacity: off ? 0.4 : 1, touchAction: "manipulation" }}>{d < 0 ? "‹" : "›"}</button>;
  };
  return <div style={{ display: "flex", alignItems: "flex-start", gap: 4 }}>
    {arrow(-1)}
    <div ref={rowRef} role="group" aria-label="Pick an hour" style={{ flex: 1, minWidth: 0, display: "flex", gap: 4, overflowX: "auto", overscrollBehaviorX: "contain", WebkitOverflowScrolling: "touch", paddingBottom: 8 }}>{children}</div>
    {arrow(1)}
  </div>;
}
