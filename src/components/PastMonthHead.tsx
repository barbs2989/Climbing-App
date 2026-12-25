import { C, DLOCALE } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY } from "../../lib/fonts.js";

const TRI = "M7 2 L12.5 12 L1.5 12 Z";
const RING = "M7 2.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 0 0 0-9z";

export interface PastMonthHeadProps {
  /** "2026-12", or "" for the crews with no readable day. */
  month: string;
  /** One entry per crew under this heading, in list order: true = climbed. */
  climbed: boolean[];
}
/** PAST CREWS, design round 2 (owner, 2026-12-16): a month heading, a hairline, then a triangle per climbed crew and a ring per crew not logged. Drawn only while the page is sorted by date. Reads only what the cards under it already read. */
export default function PastMonthHead({ month, climbed }: PastMonthHeadProps) {
  let title = "No date";
  if (month) { const d = new Date(month + "-15T12:00:00"); title = isNaN(d.getTime()) ? month : d.toLocaleDateString(DLOCALE, { month: "long", year: "numeric" }); }
  const n = climbed.filter(Boolean).length, open = climbed.length - n;
  const said = [n ? n + " climbed" : "", open ? open + " not logged" : ""].filter(Boolean).join(", ");
  return <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "8px 2px 8px" }}>
    <h3 aria-label={title + ": " + said} style={{ margin: 0, fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 20, letterSpacing: 0.7, textTransform: "uppercase", lineHeight: 1.15, color: C.text, flexShrink: 0 }}>{title}</h3>
    <span aria-hidden="true" style={{ flex: 1, minWidth: 12, height: 1, background: C.borderLight }} />
    <span aria-hidden="true" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "flex-end", maxWidth: "45%" }}>{climbed.map((c, i) => <svg key={i} width="14" height="14" viewBox="0 0 14 14"><path d={c ? TRI : RING} fill={c ? C.green : "none"} stroke={c ? C.green : C.textMuted} strokeWidth="1.5" strokeLinejoin="round" /></svg>)}</span>
  </div>;
}
