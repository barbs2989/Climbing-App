import { C } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY, FONT_MONO } from "../../lib/fonts.js";

/** One figure at a page's top. `v` null means it is loading or could not be read: a dash, never a 0. */
export interface PageFigure { v: number | string | null; label: string }

interface PageFiguresProps {
  figures: ReadonlyArray<PageFigure>;
  /** Space under the row; the switch that follows sits this far below. */
  mb?: number;
}

/**
 * THE LARGE FIGURES AT A PAGE'S TOP (owner picked them for the Logbook from the more-branding mock-up,
 * 2026-12-26): Home's display face over a small mono label, the first in the brand orange. They stand
 * where a sentence about the tab used to. Never write the row out again. NOT ON CREWS OR THE LOGBOOK:
 * the owner had the row taken off both the day it shipped (Ranks, Groups and Profile keep theirs).
 */
export default function PageFigures({ figures, mb = 12 }: PageFiguresProps) {
  return <div data-cm-page-figures="" style={{ display: "flex", gap: 32, alignItems: "flex-end", marginBottom: mb }}>{figures.map(function (t, i) {
    return <div key={t.label}><div style={{ fontFamily: FONT_DISPLAY, fontSize: 32, fontWeight: 700, lineHeight: 1, color: i === 0 ? C.brand : C.text }}>{t.v == null ? "–" : t.v}</div><div style={{ fontFamily: FONT_MONO, fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: C.textMuted, marginTop: 2 }}>{t.label}</div></div>;
  })}</div>;
}
