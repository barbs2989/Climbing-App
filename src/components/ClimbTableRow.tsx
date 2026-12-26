import type { ReactNode } from "react";
import { C, dayText } from "../../ClimbMatchCore.jsx";
import { clickable } from "../../lib/clickable.js";
import { FONT_DISPLAY, FONT_MONO } from "../../lib/fonts.js";
import { useWideScreen } from "../../lib/wideLayout.js";
import { tint } from "../../lib/accents.js";
import Chevron from "./Chevron.tsx";
import { regionAbbr } from "../../lib/db-search.js";

export interface ClimbTableRowProps {
  /** Draw the column titles instead of a climb. */
  head?: boolean;
  /** The climb's name, or the first column's title on the head row. */
  name: string;
  /** Where the climb is. Under the name on a phone, a column of its own on the website. */
  area?: string;
  /** The state or province the climb is in, as a full name: drawn as its code after the area ("Index, WA"). */
  state?: string;
  grade?: string;
  /** One short word under the grade: how it was climbed, or that it is logged. */
  tag?: string;
  tagColor?: string;
  /** The climb's day, YYYY-MM-DD: drawn as the day over its year. On the head row, the column's title. */
  date?: string;
  /** What the date is, under it ("Added", "Target"), where a list holds more than one kind of day. */
  dateNote?: string;
  dateColor?: string;
  /** A climb already done reads quieter. */
  quiet?: boolean;
  /** Tinted: just jumped to, or ticked. */
  lit?: boolean;
  /** Set while the list is in Select mode: the whole row is a checkbox and there is no drop-down. */
  picked?: boolean;
  onPick?: () => void;
  onOpen?: () => void;
  open?: boolean;
  onToggle?: () => void;
  id?: string;
  /** One quick action drawn ON the row, beside the drop-down button (Log, on an objective not yet climbed). */
  onAction?: () => void;
  actionLabel?: string;
  /** Keep the action's column on this row even without an action, so every row of a list lines up (and the head row). */
  actionCol?: boolean;
  /** The drop-down's contents, drawn under the row while it is open. */
  children?: ReactNode;
}

/**
 * One line of the Logbook's climb table (Objectives, custom lists, and Completed on a phone): climb and
 * area, grade, date, and a button that drops the rest down. The name-to-date part opens the climb and the
 * drop-down button is its sibling, so no control holds another (axe nested-interactive).
 * Reads core (`C`) at render time only.
 */
export default function ClimbTableRow({ head, name, area, state, grade, tag, tagColor, date, dateNote, dateColor, quiet, lit, picked, onPick, onOpen, open, onToggle, id, onAction, actionLabel, actionCol, children }: ClimbTableRowProps) {
  const wide = useWideScreen();
  const picking = !!onPick;
  const reserve = !!(actionCol || onAction);
  const grid = { flex: 1, minWidth: 0, display: "grid", gridTemplateColumns: wide ? "minmax(0,1.25fr) minmax(0,1fr) 92px 84px" : "minmax(0,1fr) 62px 66px", columnGap: 8, alignItems: "center" };
  if (head) {
    const t = { fontFamily: FONT_MONO, fontSize: 11, fontWeight: 600, letterSpacing: 0.4, color: C.textMuted, textTransform: "uppercase" as const };
    return <div style={{display: "flex",alignItems: "center",gap: 4,padding: "8px 4px 8px 12px",borderBottom: "1px solid " + C.brand,paddingLeft:0,paddingRight:0}}>
      <div style={grid}><span style={t}>{name}</span>{wide ? <span style={t}>Area</span> : null}<span style={t}>{grade}</span><span style={t}>{date}</span></div>
      {reserve ? <span style={{ width: 52, flexShrink: 0 }} /> : null}<span style={{ width: 40, flexShrink: 0 }} />
    </div>;
  }
  /* THE AREA CARRIES ITS STATE OR PROVINCE CODE (owner, 2026-12-25): "Index, WA". A region the table does not know keeps its full name; one the area already names is not repeated. */
  const code = state ? (regionAbbr(state) || state) : "";
  const where = area && code && area !== state ? area + ", " + code : (area || code);
  /* LONG TEXT SHRINKS TO FIT (owner, 2026-12-25) instead of running to three lines: the name steps down from 20px as it grows, and the area from 12px. */
  const nameSize = name.length > 44 ? 15 : name.length > 32 ? 16.5 : name.length > 22 ? 18 : 20;
  const small = { fontSize: 12, lineHeight: 1.3, color: C.textSub, overflowWrap: "anywhere" as const };
  const cells = <>
    <div style={{ minWidth: 0 }}>
      <div style={{ fontFamily: FONT_DISPLAY, fontSize: nameSize, fontWeight: 600, lineHeight: 1.1, letterSpacing: 0.2, color: quiet ? C.textMuted : C.text, overflowWrap: "anywhere" }}>{name}</div>
      {!wide && where ? <div style={{ ...small, fontSize: where.length > 34 ? 11 : 12, marginTop: 2, color: C.textMuted }}>{where}</div> : null}
    </div>
    {wide ? <div style={{ ...small, fontSize: where.length > 34 ? 11 : 12 }}>{where}</div> : null}
    <div style={{ minWidth: 0 }}>
      <div style={{ fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600, lineHeight: 1.3, color: C.text, overflowWrap: "anywhere" }}>{grade}</div>
      {tag ? <div style={{ fontSize: 11, fontWeight: 700, lineHeight: 1.3, color: tagColor || C.textMuted }}>{tag}</div> : null}
    </div>
    <div style={{ minWidth: 0 }}>
      <div style={{ fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600, lineHeight: 1.3, color: dateColor || C.text, whiteSpace: "nowrap" }}>{date ? dayText(date, "day") : ""}</div>
      {date ? <div style={{ fontSize: 11, lineHeight: 1.3, color: dateColor || C.textMuted, whiteSpace: "nowrap" }}>{(dateNote ? dateNote + " " : "") + date.slice(0, 4)}</div> : null}
    </div>
  </>;
  const line = { minHeight: 54, boxSizing: "border-box" as const, padding: "8px 0 8px 12px", cursor: "pointer" };
  return <div id={id} style={{ borderBottom: "1px solid " + C.borderLight, background: lit || picked ? C.blueBg : open && !picking ? "radial-gradient(120% 130px at 100% 0%, " + tint(C.brand, "2e") + ", transparent 70%), " + C.card : "transparent", transition: "background 0.3s" }}>
    {picking
      ? <div {...clickable(onPick, { role: "checkbox" })} aria-checked={!!picked} aria-label={(picked ? "Selected: " : "Select ") + name} style={{ ...line, display: "flex", alignItems: "center", gap: 8, paddingRight: 12 }}>
        <span aria-hidden="true" style={{ width: 20, height: 20, boxSizing: "border-box", borderRadius: 4, border: "1.5px solid " + (picked ? C.blue : C.borderHi), background: picked ? C.actionSolid : "transparent", color: C.onSolid, fontSize: 13, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{picked ? "✓" : ""}</span>
        <div style={grid}>{cells}</div>
      </div>
      : <div style={{ display: "flex", alignItems: "center", gap: 4, paddingRight: 4 }}>
        <div {...clickable(() => onOpen && onOpen())} style={{ ...grid, ...line }}>{cells}</div>
        {onAction ? <button type="button" onClick={(e) => { e.stopPropagation(); onAction(); }} aria-label={(actionLabel || "Log") + ": " + name} style={{ width: 52, minHeight: 44, padding: 0, flexShrink: 0, background: "none", border: "none", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ height: 28, padding: "0 12px", boxSizing: "border-box", borderRadius: 8, border: "1px solid " + C.greenDim, background: C.greenBg, color: C.green, fontSize: 13, fontWeight: 700, display: "inline-flex", alignItems: "center" }}>{actionLabel || "Log"}</span>
        </button> : reserve ? <span style={{ width: 52, flexShrink: 0 }} /> : null}
        <button type="button" onClick={onToggle} aria-expanded={!!open} aria-label={"Details: " + name} style={{ width: 40, minHeight: 44, padding: 0, flexShrink: 0, background: "none", border: "none", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ width: 28, height: 28, boxSizing: "border-box", borderRadius: 8, border: "1px solid " + (open ? C.brand : C.field), background: C.card, display: "inline-flex", alignItems: "center", justifyContent: "center" }}><Chevron open={open} size={15} color={open ? C.brand : C.textSub} /></span>
        </button>
      </div>}
    {open && !picking ? <div style={{ padding: "2px 12px 16px" }}>{children}</div> : null}
  </div>;
}
