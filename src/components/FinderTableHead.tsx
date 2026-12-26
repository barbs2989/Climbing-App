import { TABLE_COLS } from "./RouteRow.tsx";
import type { TableKind } from "./RouteRow.tsx";
import type { CSSProperties } from "react";
import type { C as Palette } from "../../ClimbMatchCore.jsx";

export interface FinderTableHeadProps {
  C: typeof Palette;
  /** Which of RouteRow's tables this heads: the phone's, the website's narrow column (`mid`) or its full one (`wide`, with Type). */
  table: TableKind;
  /** The order the list is in now. */
  sortBy: string;
  /** Every order the finder offers for the picked types: a heading is a button only when its order is one of them. */
  choices: string[];
  onSort: (key: string) => void;
}

/* THE ROUTE FINDER'S COLUMN HEADINGS (owner, 2026-12-25, from a mockup: a table on the website and the phone, as Mountain
   Project's finder). A heading whose order the finder offers is a button: a tap sorts by it, a second tap turns it round
   where both ways exist. The wall orders stay on the Sort button above. Widths come from RouteRow's TABLE_COLS. */
const UP: Record<string, true> = { grade_asc: true, name: true, len_asc: true };
export default function FinderTableHead({ C, table, sortBy, choices, onSort }: FinderTableHeadProps) {
  const W = TABLE_COLS[table];
  const cell = (label: string, keys: string[], width: number | null, right?: boolean) => {
    const can = keys.filter(k => choices.includes(k)), on = keys.includes(sortBy);
    const box: CSSProperties = { ...(width == null ? { flex: 1, minWidth: 0 } : { width, flexShrink: 0 }), textAlign: right ? "right" : "left", fontSize: 10, fontWeight: 700, letterSpacing: 0.4, textTransform: "uppercase", color: on ? C.text : C.label, whiteSpace: "nowrap" };
    const text = label + (on ? (UP[sortBy] ? " ↑" : " ↓") : "");
    if (!can.length) return <span key={label} style={box}>{text}</span>;
    return <button key={label} onClick={() => onSort(sortBy === can[0] && can[1] ? can[1] : can[0])} aria-label={"Sort by " + label.toLowerCase()} aria-pressed={on} style={{ ...box, minHeight: 44, padding: 0, border: "none", background: "transparent", cursor: "pointer", fontFamily: "inherit" }}>{text}</button>;
  };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: W.gap, padding: "4px 2px 0", borderBottom: "1px solid " + C.border, minHeight: 44, boxSizing: "border-box" }}>
      {cell("Grade", ["grade_asc", "grade_desc"], W.grade)}
      {cell("Climb", ["name", "name_desc"], null)}
      {/* A column a table does not draw (width 0) has no heading: the phone's stars sit under the grade, and Most starred is on the Sort menu. */}
      {W.stars ? cell("Stars", ["stars_desc"], W.stars) : null}
      {W.type ? cell("Type", [], W.type) : null}
      {cell(table === "phone" ? "Pitch" : "Pitches", ["pitches_desc"], W.pitch, true)}
      {cell("Length", ["len_desc", "len_asc"], W.len, true)}
    </div>
  );
}
