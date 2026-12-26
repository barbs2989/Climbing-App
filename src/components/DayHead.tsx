import { C } from "../../ClimbMatchCore.jsx";
import CardHead from "./CardHead.tsx";
import { FONT_MONO } from "../../lib/fonts.js";

/* A day section's heading with its own ‹ › (see `nav` in ForecastBox): steps the one selected day, so every
   section moves together and the strip at the top agrees. A missing neighbour is a disabled button, not a gap,
   so the heading never shifts. */
export interface DayHeadStep { go: () => void; name: string }
export interface DayHeadNav { prev: DayHeadStep | null; next: DayHeadStep | null }
export interface DayHeadProps {
  /** The section's title; absent where a section heading above already names it (the crag card's FORECAST MODELS), and the row then names the day alone. */
  title?: string;
  /** The selected day's name ("Today", "Tue"). */
  dayLabel: string;
  /** The selected day's date ("Dec 16"), so "Tue" cannot be read as a week away (owner 2026-12-16, forecast models). */
  date?: string;
  /** Steps the one selected day; absent or a null side is a disabled button. */
  nav?: DayHeadNav | null;
}
export default function DayHead({ title, dayLabel, date, nav }: DayHeadProps) {
  const when = dayLabel + (date ? ", " + date : "");
  /* ONE STEPPER, NOT A STRING AND TWO BOXES (owner 2026-12-25: the Conditions tab "feels like it was created by ai"):
     the heading was "WEATHER ALERTS · TODAY" beside two bordered arrow buttons, five times down the tab. The title now
     stands alone and the day sits BETWEEN the chevrons, which is what they step. Each chevron keeps its 44px tap
     area and its spoken name; only the box around it is gone. A title of two parts ("CONDITIONS · ALPINE ROCK")
     draws the second as a quiet word after the heading. */
  const btn = function (n: DayHeadStep | null | undefined, glyph: string, dir: string) {
    return <button onClick={n ? n.go : undefined} disabled={!n} aria-label={n ? dir + " day: " + n.name : "No " + dir.toLowerCase() + " day in the forecast"} style={{ minWidth: 44, minHeight: 44, boxSizing: "border-box", padding: 0, border: "none", background: "transparent", color: n ? C.text : C.textMuted, opacity: n ? 1 : 0.35, fontSize: 18, fontWeight: 700, lineHeight: 1, cursor: n ? "pointer" : "default" }}>{glyph}</button>;
  };
  const parts = title ? title.split(" · ") : [], kind = parts.slice(1).join(", ").toLowerCase();
  return <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", columnGap: 8, marginBottom: 8 }}>
    {title ? <div style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: 8, minWidth: 0 }}><CardHead style={{ margin: 0, fontSize: 18 }}>{parts[0]}</CardHead>{kind ? <span style={{ fontSize: 13, color: C.textSub }}>{kind.charAt(0).toUpperCase() + kind.slice(1)}</span> : null}</div> : null}
    <div role="group" aria-label={"Change day for every section, now " + dayLabel} style={{ display: "flex", alignItems: "center", flexShrink: 0, marginLeft: title ? "auto" : -16 }}>{btn(nav && nav.prev, "‹", "Previous")}<span style={{ fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600, color: C.text, minWidth: 48, textAlign: "center" }}>{when}</span>{btn(nav && nav.next, "›", "Next")}</div>
  </div>;
}
