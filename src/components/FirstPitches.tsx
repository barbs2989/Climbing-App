import { useState } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY, FONT_MONO } from "../../lib/fonts.js";
import { SOLID_LEDGE } from "../../lib/buttonStyles.js";
import { RADIUS, TYPE } from "../../lib/scale.js";

/** One thing a new climber does once. */
export interface FirstPitch {
  k: string;
  /** "Save a climb you want to do" */
  title: string;
  /** One line under it: what it is for, or what was done ("Saved: Outer Space"). */
  sub: string;
  /** Where it happens, for the hint's label: "On a climb". */
  where: string;
  /** How to do it there, in one line. */
  hint: string;
  /** The button that goes there: "Open Climbs". */
  goLabel: string;
  go: () => void;
  /** The real thing exists (an objective, a partner or a request sent, a logged climb). */
  done: boolean;
}

export interface FirstPitchesProps {
  rows: FirstPitch[];
}

/**
 * Home's "First pitches" (owner 2026-12-25, the "alive and interactive" mock-ups: "a tour you do"): the few things a
 * new climber does once, drawn as knots on one rope. A knot is filled when the real thing exists, never because a
 * button was pressed here, so the count beside the heading is the account's own. Tapping an open row shows how to do
 * it and the button that goes there; one row is open at a time, the first not yet done to begin with. The caller
 * leaves the section out once every row is done, and while a read that decides a row has not answered or has
 * failed. Nothing here moves until a tap. Reads core (`C`) at render time only.
 */
export default function FirstPitches({ rows }: FirstPitchesProps) {
  const firstOpen = rows.findIndex((r) => !r.done);
  const [open, setOpen] = useState<string | null>(firstOpen >= 0 ? rows[firstOpen].k : null);
  const n = rows.filter((r) => r.done).length;
  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 4 }}>
        <span style={{ fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 600, lineHeight: 1.15, letterSpacing: 0.7, textTransform: "uppercase", color: C.text }}>First pitches</span>
        <span style={{ fontFamily: FONT_MONO, fontSize: TYPE.sm, fontWeight: 600, color: C.brand }}>{n + " of " + rows.length}</span>
      </div>
      <div style={{ fontSize: TYPE.md, color: C.textSub, lineHeight: 1.45, marginBottom: 8 }}>{rows.length === 3 ? "Three" : rows.length} things to do once. Each one ties a knot.</div>
      {rows.map((r, i) => {
        const isOpen = open === r.k && !r.done;
        const last = i === rows.length - 1;
        return (
          <div key={r.k} style={{ display: "flex", gap: 12 }}>
            <div aria-hidden="true" style={{ width: 16, flexShrink: 0, position: "relative" }}>
              {last ? null : <div style={{ position: "absolute", left: 7, top: 24, bottom: -12, width: 2, background: r.done ? C.brand : "transparent", backgroundImage: r.done ? "none" : "repeating-linear-gradient(to bottom, " + C.border + " 0 6px, transparent 6px 10px)" }} />}
              <div style={{ position: "absolute", left: 1, top: 16, width: 14, height: 14, boxSizing: "border-box", borderRadius: "50%", border: "2px solid " + (r.done || isOpen ? C.brand : C.textMuted), background: r.done ? C.brand : C.bg }} />
            </div>
            <div style={{ flex: 1, minWidth: 0, borderBottom: last ? "none" : "1px solid " + C.borderLight }}>
              <button type="button" disabled={r.done} aria-expanded={r.done ? undefined : isOpen} onClick={() => setOpen(isOpen ? null : r.k)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 44, padding: "12px 0", textAlign: "left", background: "none", border: "none", fontFamily: "inherit", cursor: r.done ? "default" : "pointer" }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: TYPE.base, fontWeight: 700, color: r.done ? C.textSub : C.text, lineHeight: 1.3 }}>{r.title}</span>
                  <span style={{ display: "block", fontSize: TYPE.md, color: C.textSub, marginTop: 4, lineHeight: 1.45, overflowWrap: "anywhere" }}>{r.sub}</span>
                </span>
                <span style={{ fontFamily: FONT_MONO, fontSize: TYPE.xs, letterSpacing: 1.5, textTransform: "uppercase", color: r.done ? C.brand : C.textSub, flexShrink: 0 }}>{r.done ? "Tied" : isOpen ? "" : "Open"}</span>
              </button>
              {isOpen ? (
                <div style={{ paddingBottom: 16 }}>
                  <div style={{ background: C.card, borderRadius: RADIUS.md, padding: "12px 12px" }}>
                    <div style={{ fontFamily: FONT_MONO, fontSize: TYPE.micro, letterSpacing: 1.5, textTransform: "uppercase", color: C.textSub }}>{r.where}</div>
                    <div style={{ fontSize: TYPE.md, color: C.text, lineHeight: 1.45, marginTop: 4 }}>{r.hint}</div>
                  </div>
                  <button type="button" onClick={r.go} style={{ marginTop: 12, minHeight: 44, padding: "0 16px", borderRadius: RADIUS.md, border: "none", background: C.actionSolid, boxShadow: SOLID_LEDGE(C), color: C.onSolid, fontSize: TYPE.base, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>{r.goLabel}</button>
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
