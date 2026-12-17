import type { CSSProperties } from "react";
import { C } from "../../ClimbMatchCore.jsx";

export interface EmptyDrawingProps {
  /** Which drawing: ridge (a board nobody is on yet), page (nothing logged), rope (nobody listed),
   *  cairn (a search with no result), peak (no climbs in this scope). */
  kind: "ridge" | "page" | "rope" | "cairn" | "peak";
  /** The colour behind the drawing, which the ridge's summit ring is filled with so the ridge line
   *  does not show through it (default: the card colour). */
  bg?: string;
  /** Layout only (margin) — never the look. */
  style?: CSSProperties;
}

/* Each drawing as three paths on a 96×48 box: the solid line, the dashed part, and the one orange
   accent (filled, or stroked only). An empty string draws nothing. From the "Empty lists, a small
   drawing each" design board (2026-12-16). */
const EMPTY_ART = {
  ridge: { line: "M4 44 L28 20 L40 32 L48 12 L58 30 L70 22 L92 44", dash: "", accent: "M48 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8z", filled: "bg" },
  page: { line: "M30 8 H62 L68 14 V42 H30 Z M38 20 H60 M38 27 H60", dash: "M38 34 H52", accent: "M54 33 l3 3 l6 -7", filled: "" },
  rope: { line: "M10 30 C24 12 36 40 48 26 C56 16 62 30 66 28 M10 30 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0", dash: "M78 28 m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0", accent: "M10 27.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5z", filled: "brand" },
  cairn: { line: "M28 44 H68 L64 34 H32 Z M35 34 H61 L58 25 H38 Z", dash: "M41 25 H55 L53 17 H43 Z", accent: "", filled: "" },
  peak: { line: "M6 44 L34 10 L48 28 L58 18 L90 44", dash: "M20 44 L30 30 L26 24 L34 14", accent: "M20 41.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5z", filled: "brand" },
} as const;

/**
 * A small line drawing over an EMPTY list's sentence: lines in the field grey, a dashed part, one
 * accent in brand orange. Decoration only (aria-hidden); the sentence under it says what is empty.
 * Never drawn over a FAILED read — that keeps its own warning mark, so an unread list never looks
 * like an empty one (check:outage-copy, check:read-failures).
 */
export default function EmptyDrawing({ kind, bg, style }: EmptyDrawingProps) {
  const a = EMPTY_ART[kind];
  const fill = a.filled === "brand" ? C.brand : a.filled === "bg" ? (bg || C.card) : "none";
  const stroke = { fill: "none", stroke: C.field, strokeWidth: 1.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg aria-hidden="true" focusable="false" width={96} height={48} viewBox="0 0 96 48" style={{ display: "block", flexShrink: 0, margin: "0 auto", ...style }}>
      <path d={a.line} {...stroke} />
      {a.dash ? <path d={a.dash} {...stroke} strokeDasharray="3 3" /> : null}
      {a.accent ? <path d={a.accent} fill={fill} stroke={C.brand} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" /> : null}
    </svg>
  );
}
