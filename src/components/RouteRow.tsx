import { ftFromWholeMetres } from "../../lib/unitFactors.js";
import { useContext } from "react";
import { DISC_LABELS as DL } from "../../lib/discLabels";
import { clickable } from "../../lib/clickable";
import { rowGrade } from "../../lib/areaBrowserShared.js";
import { ClimberCtx } from "../../lib/climberCtx.js";
import DiscIcon from "./DiscIcon.tsx";
import { FONT_MONO } from "../../lib/fonts.js";
import type { CSSProperties, ReactNode } from "react";
import { hlMatch, uElev } from "../../ClimbMatchCore.jsx";
import type { C as Palette } from "../../ClimbMatchCore.jsx";

export interface RouteRowRoute {
  id?: string | number;
  name?: string;
  stars?: number | null;
  pitches: number;
  /** The climb's length in metres (routes.length_m): the route page's Height stat. The row prints it after the pitches. */
  length_m?: number | null;
  discipline?: keyof typeof DL;
  /** The wall position, left to right. The row does not print it; the lists that draw these rows sort by it. */
  sort_order?: number | null;
  /** The catalog's classic flag (routes.classic / area_classics). */
  classic?: boolean | null;
  /** A list row, not the full route (lib/db.js): opening it reads the full row first. */
  _thin?: boolean;
  /** The route's own Protection fact (PG13, R, X): the grade resolver prints it beside a grade that does not already carry it. */
  prot_rating?: string | null;
}
/** The table's column widths, shared with FinderTableHead so a heading sits over its column. A width of 0 is a column
    that table does not draw. THE FIXED COLUMNS MUST LEAVE THE NAME ROOM (UI audit, 2026-12-25): the website's page column
    is 592 to 700px drawn at 110%, so 506 to 604px of table, and the first widths (480px of fixed columns and gaps) left the
    name 26px at 1280: "He / llo / Wo / rld". So: `phone` has no Stars column (few climbs are rated, and the empty column
    cost the name 52px; the stars sit under the grade); `mid` is the website where its column is narrow (no Type column,
    the type's glyph leads the name as on the phone); `wide` is the full website column, with Type. */
export const TABLE_COLS = { phone: { gap: 8, grade: 56, stars: 0, type: 0, pitch: 36, len: 52 }, mid: { gap: 12, grade: 72, stars: 56, type: 0, pitch: 52, len: 60 }, wide: { gap: 12, grade: 72, stars: 56, type: 92, pitch: 52, len: 60 } } as const;
export type TableKind = keyof typeof TABLE_COLS;
/** Marks a thin row for lib/routePrefetch.js, which starts that full-row read on touch or hover. */
export const prefetchAttr = (r: RouteRowRoute): { "data-route-id"?: string } =>
  r._thin && r.id != null ? { "data-route-id": String(r.id) } : {};
export interface RouteRowProps {
  r: RouteRowRoute;
  onOpen: (r: RouteRowRoute) => void;
  C: typeof Palette;
  /** Names the wall/area the row sits in; null or absent shows none. */
  areaName?: string | null;
  /** A TABLE row (the Route finder; owner, 2026-12-25, from a mockup: "I like the table on the desktop. i kind of like the
      table for phone too"): grade first in figures, then the climb, stars, (the type on the website,) pitches and length,
      each in the column FinderTableHead labels. No box: the page's black, a thin line under it. */
  table?: TableKind;
  /** Off where the list already says it: the finder's rows carry their own ★ save button, the objectives panel IS the saved list. */
  savedMark?: boolean;
  /** A hairline-separated row with no card around it (Mountain Project's list). */
  flat?: boolean;
  /** A control drawn INSIDE the row's card, at its right end (the area page's save star). It sits beside the part that
      opens the climb, never within it, so a tap on one is not a tap on the other. The card layout only: not dense, not flat. */
  action?: ReactNode;
  /** Off in a list of classics, where every row would carry the chip. */
  classicMark?: boolean;
  /** A search's text: the matching part of the name is drawn bold (hlMatch, as the seed search did). */
  highlight?: string;
}

/* WHAT THE SEED ROWS SHOWED AND THE REAL ONES DID NOT (seed-vs-real audit, 2026-11-11): the discipline
   glyph, a classic marker, and whether YOU have done or saved the climb. Done and saved come from
   ClimberCtx, which DbAreaBrowser already provides around every list that draws these rows (area page,
   finder, suggestions, objectives); outside it the defaults are empty and no marker shows. */
export default function RouteRow({ r, onOpen, C, areaName, table, savedMark = true, classicMark = true, highlight, flat, action }: RouteRowProps) {
  const { completedIds, wishlist } = useContext(ClimberCtx);
  const name = highlight ? hlMatch(r.name || "", highlight) : r.name;
  const stars = r.stars ? Math.round(r.stars) : 0;
  // The PITCH COUNT sits beside the discipline, as Mountain Project's lists write it ("Trad, 5 pitches"):
  // the stored count, exactly as the route page's Pitches stat shows it. A boulder has no pitches, and neither
  // does a scramble (never roped: owner note, 2026-10-25), so a scrambling row shows none here either.
  const pitches = r.pitches > 0 && r.discipline !== "bouldering" && r.discipline !== "scrambling" ?r.pitches + " pitch" + (r.pitches !== 1 ? "es" : "") : null;
  // No "#3 in this area" (owner, 2026-11-18): the wall position read as a ranking beside the stars. The area list is
  // already in wall order, and NEXT DOOR on the route page names the climbs either side.
  // The grade at the right carries its protection rating right beside it ("5.8 PG13"; owner, 2026-11-18).
  const grade = rowGrade(r);
  // The LENGTH follows the pitches ("Trad · 5 pitches · 600 ft", owner 2026-11-23: show it when searching for climbs),
  // in the climber's units through uElev, exactly as the route page's Height stat. No stored length, no text.
  const length = r.length_m != null && r.length_m > 0 ? uElev(ftFromWholeMetres(r.length_m)) : null;
  const sub = [areaName || null, r.discipline ? (DL[r.discipline] || r.discipline) : null, pitches, length].filter(Boolean).join(" · ");
  const id = r.id == null ? null : String(r.id);
  const done = id != null && !!completedIds && (completedIds.has(id) || completedIds.has(r.id as string | number));
  const saved = savedMark && !done && id != null && (wishlist || []).some(w => String(w) === id);
  const chip = (col: string, bg: string): CSSProperties => ({ fontSize: 11, fontWeight: 800, color: col, background: bg, borderRadius: 999, padding: "1px 8px", flexShrink: 0, whiteSpace: "nowrap", lineHeight: 1.5 });
  const marks = <>
    {classicMark && r.classic ? <span style={chip(C.amber, C.amberBg)}>Classic</span> : null}
    {done ? <span style={chip(C.green, C.greenBg)}>✓ Done</span> : saved ? <span style={chip(C.amber, C.amberBg)}>★ Saved</span> : null}
  </>;
  const icon = r.discipline ? <span aria-hidden="true" style={{ display: "inline-flex", flexShrink: 0 }}><DiscIcon d={r.discipline} size={table ? 13 : 15} /></span> : null;
  if (table) {
    const W = TABLE_COLS[table], wideT = table !== "phone";
    const fig: CSSProperties = { fontFamily: FONT_MONO, fontSize: 12, color: C.textSub, flexShrink: 0, textAlign: "right", overflowWrap: "anywhere" };
    return (
      <div {...clickable(() => onOpen(r))} {...prefetchAttr(r)} style={{ display: "flex", alignItems: "center", gap: W.gap, minHeight: 44, boxSizing: "border-box", padding: "4px 2px", borderBottom: "1px solid " + C.borderLight, cursor: "pointer", minWidth: 0 }}>
        <span style={{ fontFamily: FONT_MONO, fontSize: 13, color: C.text, width: W.grade, flexShrink: 0, overflowWrap: "anywhere", lineHeight: 1.3 }}>{grade}{!W.stars && stars ? <span role="img" aria-label={stars + (stars === 1 ? " star" : " stars")} style={{ display: "block", color: C.amber, fontSize: 11, fontWeight: 700, lineHeight: 1.3, whiteSpace: "nowrap" }}>{"★".repeat(stars)}</span> : null}</span>
        {/* The name wraps when it is long; nothing is cut off with "…" (owner, 2026-11-13). A table with no Type column leads the name with the type's glyph. */}
        <div style={{ flex: 1, minWidth: 0, lineHeight: 1.35, overflowWrap: "anywhere" }}>
          {!W.type && icon ? <span style={{ display: "inline-flex", marginRight: 4, verticalAlign: "-2px" }}>{icon}</span> : null}
          <span style={{ fontSize: wideT ? 14 : 13, fontWeight: 700, color: C.text, marginRight: 8 }}>{name}</span>
          {classicMark && r.classic || done || saved ? <span style={{ display: "inline-flex", gap: 4, verticalAlign: "1px" }}>{marks}</span> : null}
          {areaName ? <div style={{ fontSize: 11, color: C.textMuted }}>{areaName}</div> : null}
        </div>
        {W.stars ? <span style={{ width: W.stars, flexShrink: 0, color: C.amber, fontWeight: 700, fontSize: 12, whiteSpace: "nowrap" }}>{stars ? "★".repeat(stars) : ""}</span> : null}
        {W.type ? <span style={{ width: W.type, flexShrink: 0, fontSize: 12, color: C.textSub, overflowWrap: "anywhere" }}>{r.discipline ? (DL[r.discipline] || r.discipline) : ""}</span> : null}
        <span style={{ ...fig, width: W.pitch }}>{pitches ? r.pitches : ""}</span>
        <span style={{ ...fig, width: W.len }}>{length || ""}</span>
      </div>
    );
  }
  const card: CSSProperties = { marginBottom: 8, background: C.card, border: "1px solid " + C.border, borderRadius: 12 };
  const row = (
    <div {...clickable(() => onOpen(r))} {...prefetchAttr(r)} style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer", flex: 1, minWidth: 0, ...(flat ? { padding: "12px 2px", borderBottom: "1px solid " + C.border } : action ? { padding: "12px 0 12px 12px" } : { padding: "12px 12px", ...card }) }}>
      {icon}
      <div style={{ flex: 1, minWidth: 0 }}>
        {/* The marks FOLLOW the name as inline text, so a long name wraps with its Classic chip at its end instead of the chip dropping to a line of its own. */}
        <div style={{ minWidth: 0, lineHeight: 1.35 }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: C.text, overflowWrap: "anywhere" }}>{name}</span>
          {classicMark && r.classic || done || saved ? <span style={{ display: "inline-flex", gap: 4, marginLeft: 8, verticalAlign: "1px" }}>{marks}</span> : null}
        </div>
        <div style={{ fontSize: 11, color: C.textMuted, display: "flex", alignItems: "center", gap: 4 }}>
          {stars ? <span style={{ color: C.amber, fontWeight: 700, flexShrink: 0 }}>{"★".repeat(stars)}</span> : null}
          <span style={{ overflowWrap: "anywhere" }}>{sub}</span>
        </div>
      </div>
      <span style={{ fontSize: 12, color: C.textMuted, flexShrink: 0, maxWidth: "38%", fontWeight: 700, overflowWrap: "anywhere" }}>{grade}</span>
    </div>
  );
  return action && !flat ? <div style={{ display: "flex", alignItems: "stretch", ...card }}>{row}{action}</div> : row;
}
