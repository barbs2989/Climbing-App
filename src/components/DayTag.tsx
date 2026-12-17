import { C, DLOCALE } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY, FONT_MONO } from "../../lib/fonts.js";

interface DayTagProps {
  /** The day as YYYY-MM-DD: a crew's agreed or locked day (crewStage's `agreed`), or an event's day. Null while a crew is still picking one. */
  date: string | null;
}

/* THE DAY TAG at the head of a Coming up row in Messages (design board "Messages, day tags on Coming up",
   2026-12-16): the weekday, the day of the month large, the month, as a paper calendar's tear-off sheet,
   so the list reads soonest first at a glance. A crew with no day yet shows a dashed tag, "PICK ? A DAY".
   It is decoration: the row says its day in words for a screen reader (lib/Inbox.jsx), so the tag is hidden. */
export default function DayTag({ date }: DayTagProps) {
  const small = { fontFamily: FONT_MONO, fontSize: 10.5, fontWeight: 600, letterSpacing: 0.6, lineHeight: 1.25, color: C.textSub, textTransform: "uppercase" as const, whiteSpace: "nowrap" as const };
  let dow = "", day = "", mon = "";
  if (date) {
    const d = new Date(date + "T12:00:00");
    if (!isNaN(d.getTime())) {
      dow = d.toLocaleDateString(DLOCALE, { weekday: "short" }).replace(/\.$/, "");
      day = d.toLocaleDateString(DLOCALE, { day: "numeric" });
      mon = d.toLocaleDateString(DLOCALE, { month: "short" }).replace(/\.$/, "");
    }
  }
  const open = !day;
  return <div aria-hidden="true" style={{ width: 48, flexShrink: 0, alignSelf: "stretch", minHeight: 58, boxSizing: "border-box", borderRadius: 8, border: open ? "1.5px dashed " + C.field : "1px solid " + C.borderHi, background: open ? "transparent" : C.surface, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1, padding: "4px 0", overflow: "hidden" }}>
    <span style={small}>{open ? "Pick" : dow}</span>
    <span style={{ fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: 700, lineHeight: 1, color: open ? C.textMuted : C.text }}>{open ? "?" : day}</span>
    <span style={small}>{open ? "A day" : mon}</span>
  </div>;
}
