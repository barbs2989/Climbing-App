import { C, DLOCALE } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY, FONT_MONO } from "../../lib/fonts.js";

export interface PastDateTileProps {
  /** The crew's day, YYYY-MM-DD (the caller draws the cover instead when it is not). */
  day: string;
}
/** A past crew's day as a tile in place of its cover (design round 2, 2026-12-16): the date large, the weekday under it, both in the climber's date setting. Decorative: the card's own line says the full date. */
export default function PastDateTile({ day }: PastDateTileProps) {
  const d = new Date(day.slice(0, 10) + "T12:00:00");
  const ok = !isNaN(d.getTime());
  return <div aria-hidden="true" style={{ width: 44, height: 44, flexShrink: 0, boxSizing: "border-box", borderRadius: 8, background: C.surface, border: "1px solid " + C.borderHi, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
    <span style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 700, lineHeight: 1, color: C.text }}>{ok ? d.toLocaleDateString(DLOCALE, { day: "2-digit" }) : ""}</span>
    <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, fontWeight: 600, letterSpacing: 0.6, textTransform: "uppercase", color: C.textSub, maxWidth: 40, overflow: "hidden", whiteSpace: "nowrap" }}>{ok ? d.toLocaleDateString(DLOCALE, { weekday: "short" }) : ""}</span>
  </div>;
}
