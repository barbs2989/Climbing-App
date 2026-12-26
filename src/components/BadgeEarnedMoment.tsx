import { C } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY, FONT_MONO } from "../../lib/fonts.js";
import { TYPE } from "../../lib/scale.js";
import { BTN_MAIN, BTN_QUIET } from "../../lib/buttonStyles.js";
import { knotHead } from "../../lib/accents.js";
import PopupFrame from "./PopupFrame.tsx";
import TrophyLedge from "./TrophyLedge.tsx";
import type { Badge } from "./BadgeGrid.tsx";

export interface BadgeEarnedMomentProps {
  /** The badge to show, the newest of those just earned. */
  badge: Badge;
  /** How many other badges the same log earned. */
  more: number;
  /** Open the climber's own profile, where the trophy case is. Left out while something is open over the app (the log form the badge was earned in): the profile would open underneath it. */
  onProfile?: () => void;
  /** Close the sheet (a tap on the dimmed screen, Escape, or Close). */
  onClose: () => void;
}

/**
 * Badge earned, redrawn (owner 2026-12-26, the "alive and interactive" mock-ups: "do rest"). What the app shows when
 * a log earns a badge, in place of the confetti: a sheet from the bottom with the badge set down on the trophy
 * case's ledge, once. It can be turned over there like any badge in the case. Open your profile goes to the case, and is offered only
 * when nothing is open over the app; a badge earned inside the log form shows Close alone.
 */
export default function BadgeEarnedMoment({ badge, more, onProfile, onClose }: BadgeEarnedMomentProps) {
  return (
    <PopupFrame C={C} kind="sheet" z={3000} onClick={onClose} tabIndex={-1} onKeyDown={e => { if (e.key === "Escape") onClose(); }} role="dialog" aria-modal="true" aria-label="Badge earned">
      <div onClick={e => e.stopPropagation()} style={{ width: "100%", maxWidth: 520, boxSizing: "border-box", background: C.surface, borderTop: "1px solid " + C.border, borderRadius: "16px 16px 0 0", padding: "24px 16px", display: "flex", flexDirection: "column", gap: 8, animation: "cm-slideup .28s ease-out" }}>
        <div style={{ fontFamily: FONT_MONO, fontSize: TYPE.xs, letterSpacing: 2, color: C.brand, textTransform: "uppercase" }}>Badge earned</div>
        <h2 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 32, lineHeight: 1, letterSpacing: 0.5, textTransform: "uppercase", color: C.text, overflowWrap: "anywhere", ...knotHead(C.brand) }}>{badge.label}</h2>
        <div style={{ marginTop: 12 }}><TrophyLedge badges={[badge]} fresh={badge.key} /></div>
        <div style={{ fontSize: TYPE.base, color: C.textSub, lineHeight: 1.45 }}>{badge.desc + ". It’s on your profile now." + (more > 0 ? " " + more + " more " + (more === 1 ? "is" : "are") + " there too." : "")}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button onClick={onClose} style={{ ...(onProfile ? BTN_QUIET(C) : BTN_MAIN(C)), flex: 1, minHeight: 48, fontSize: TYPE.base }}>Close</button>
          {onProfile ? <button onClick={onProfile} style={{ ...BTN_MAIN(C), flex: 1, minHeight: 48, fontSize: TYPE.base }}>Open your profile</button> : null}
        </div>
      </div>
    </PopupFrame>
  );
}
