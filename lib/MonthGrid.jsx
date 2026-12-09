import { useState } from "react";
import { C, DLOCALE } from "../ClimbMatchCore.jsx";
import { gridDaysOf } from "./calendarAgenda.js";

/* THE CALENDAR AS A MONTH (website 2026-10-22; phone and every agenda kind, owner grilling 2026-12-02,
   which replaced the earlier "crew days + group events only" rule). It draws lib/calendarAgenda.js's
   list, the same one the timeline below reads, in three looks:
     FILLED    a firm plan: a crew day that is settled, an event you are going to
     OUTLINED  not settled: every day a forming crew proposed, an event you are not going to
     DOT       your objective's target day, a plan of one
   Website: a day shows two titled entries and a count of the rest; each entry opens what the list would.
   Phone (`compact`): a cell is too narrow for a title, so a day shows up to three marks, and a day
   with marks is a button that filters the timeline to it (`onPickDay`; tapping it again clears it).
   Days are LOCAL calendar keys (YYYY-MM-DD); month and weekday names go through DLOCALE. */
const ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const looks = x => x.kind === "target" ? "dot" : (x.firm ? "filled" : "outlined");
const colorOf = x => x.kind === "event" || x.kind === "other" ? (x.event.accent || C.actionSolid) : x.kind === "target" ? C.textMuted : C.teal;
const labelOf = x => x.kind === "event" || x.kind === "other" ? (x.event.title || "Event") : ((x.route && x.route.name) || "Climb");

function Mark({ x }) {
  const l = looks(x), col = colorOf(x);
  if (l === "dot") return <span style={{ width: 6, height: 6, borderRadius: 3, background: col, display: "inline-block" }} />;
  return <span style={{ width: 9, height: 9, borderRadius: 5, boxSizing: "border-box", display: "inline-block", background: l === "filled" ? col : "transparent", border: "2px solid " + col }} />;
}

export default function MonthGrid({ items, compact, day, onPickDay, onOpenCrew, onOpenEvent, onOpenRoute }) {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const first = new Date(ym.y, ym.m, 1);
  const start = new Date(ym.y, ym.m, 1 - first.getDay());
  const cells = [];
  for (let i = 0; i < 42; i++) cells.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const shown = cells[35].getMonth() !== ym.m ? cells.slice(0, 35) : cells;
  const byDay = {};
  (items || []).forEach(x => gridDaysOf(x).forEach(k => { (byDay[k] = byDay[k] || []).push(x); }));
  const open = x => x.kind === "event" || x.kind === "other" ? (onOpenEvent && onOpenEvent(x.event.groupId, x.event.id)) : x.kind === "target" ? (onOpenRoute && onOpenRoute(x.route)) : (onOpenCrew && onOpenCrew(x.crew));
  const today = ymd(now);
  const title = first.toLocaleDateString(DLOCALE, { month: "long", year: "numeric" });
  const weekdays = [0, 1, 2, 3, 4, 5, 6].map(i => new Date(2026, 0, 4 + i).toLocaleDateString(DLOCALE, { weekday: compact ? "narrow" : "short" }));
  const step = d => setYm(p => { const t = new Date(p.y, p.m + d, 1); return { y: t.getFullYear(), m: t.getMonth() }; });
  const navBtn = { width: 44, height: 44, borderRadius: 8, border: "1px solid " + C.border, background: C.surface, color: C.text, fontSize: 16, cursor: "pointer" };
  return (
    <section aria-label="Month view" style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <button onClick={() => step(-1)} aria-label="Previous month" style={navBtn}>‹</button>
        <div style={{ flex: 1, textAlign: "center", fontSize: 16, fontWeight: 800 }}>{title}</div>
        {ym.y !== now.getFullYear() || ym.m !== now.getMonth() ? <button onClick={() => setYm({ y: now.getFullYear(), m: now.getMonth() })} style={{ ...navBtn, width: "auto", padding: "0 10px", fontSize: 12.5, fontWeight: 700 }}>Today</button> : null}
        <button onClick={() => step(1)} aria-label="Next month" style={navBtn}>›</button>
      </div>
      <div role="grid" aria-label={title} style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", border: "1px solid " + C.border, borderRadius: 12, overflow: "hidden", background: C.border, gap: 1 }}>
        {weekdays.map((w, i) => <div key={i} role="columnheader" style={{ background: C.surface, padding: "6px 4px", fontSize: 11, fontWeight: 800, color: C.label, textAlign: "center", textTransform: "uppercase", letterSpacing: 0.3 }}>{w}</div>)}
        {shown.map(d => {
          const k = ymd(d), its = byDay[k] || [], inMonth = d.getMonth() === ym.m, isToday = k === today, picked = day === k;
          const name = d.toLocaleDateString(DLOCALE, { weekday: "long", month: "long", day: "numeric" }) + (its.length ? ", " + its.length + (its.length === 1 ? " entry" : " entries") : "");
          const num = <div style={{ alignSelf: compact ? "center" : "flex-end", minWidth: 22, height: 22, borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: isToday ? 800 : 600, background: isToday ? C.actionSolid : "transparent", color: isToday ? C.onSolid : inMonth ? C.text : C.textMuted }}>{d.getDate()}</div>;
          if (compact) {
            const marks = <div aria-hidden="true" style={{ display: "flex", gap: 3, alignItems: "center", justifyContent: "center", minHeight: 9 }}>{its.slice(0, 3).map(x => <Mark key={x.key} x={x} />)}</div>;
            const cell = { background: picked ? C.blueBg : inMonth ? C.bg : C.surface, minHeight: 48, padding: "4px 2px", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, minWidth: 0, boxSizing: "border-box" };
            return <div key={k} role="gridcell" style={{ display: "flex" }}>{its.length
              ? <button onClick={() => onPickDay && onPickDay(picked ? null : k)} aria-label={name} aria-pressed={picked} style={{ ...cell, width: "100%", border: 0, boxShadow: picked ? "inset 0 0 0 2px " + C.blue : "none", cursor: "pointer", color: C.text, font: "inherit" }}>{num}{marks}</button>
              : <div aria-label={name} style={{ ...cell, width: "100%" }}>{num}</div>}</div>;
          }
          return <div key={k} role="gridcell" aria-label={name} style={{ background: inMonth ? C.bg : C.surface, minHeight: 78, padding: 4, display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
            {num}
            {its.slice(0, 2).map(x => { const l = looks(x), col = colorOf(x); return <button key={x.key} onClick={() => open(x)} title={labelOf(x)} style={{ display: "flex", alignItems: "center", gap: 4, width: "100%", textAlign: "left", border: (l === "outlined" ? "1px dashed " : "1px solid ") + (l === "dot" ? C.border : col), borderRadius: 8, background: l === "filled" ? C.card : C.bg, color: l === "filled" ? C.text : C.textSub, fontSize: 11, fontWeight: 700, padding: "2px 5px", cursor: "pointer", overflowWrap: "anywhere" }}>{l === "dot" ? <Mark x={x} /> : null}{labelOf(x)}</button>; })}
            {its.length > 2 ? <div style={{ fontSize: 10.5, color: C.textMuted, paddingLeft: 3 }}>{"+" + (its.length - 2) + " more"}</div> : null}
          </div>;
        })}
      </div>
    </section>
  );
}
