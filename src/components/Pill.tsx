import type { ReactNode } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import { blueOnBlue, readableOn } from "../../lib/contrast.js";

export interface PillProps {
  /** The text (or node) inside the pill. */
  label?: ReactNode;
  /** Text colour. */
  color?: string;
  /** Background colour. */
  bg?: string;
  /** The compact size used in rows and headers. */
  sm?: boolean;
  /** The larger size the route header's discipline, grade and protection pills use. */
  lg?: boolean;
  /** An optional leading icon, drawn before the label. */
  icon?: ReactNode;
}

/** The rounded tag every badge in the app is drawn with: a background, a colour, an optional icon, a label.
 *  The text is lifted to 4.5:1 against its own tinted background (WCAG 1.4.3): at 11px, purple and red
 *  on their own tint read 3.9:1 and 4.1:1. A colour that already passes is drawn as given. Blue on a blue
 *  tint is drawn white instead (owner note, 2026-10). */
export default function Pill({ label, color, bg, sm, lg, icon }: PillProps) {
  return (
    <span
      style={{
        background: bg,
        color: color && bg ? (blueOnBlue(color, bg, C.card) ? C.onSolid : readableOn(color, bg, C.card)) : color,
        padding: lg ? "4px 12px" : sm ? "2px 8px" : "3px 12px",
        borderRadius: 20,
        fontSize: lg ? 14 : sm ? 11 : 12,
        fontWeight: lg ? 700 : 600,
        whiteSpace: "nowrap",
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
      }}
    >
      {icon}
      {label}
    </span>
  );
}
