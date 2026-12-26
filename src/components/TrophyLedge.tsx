import { useState } from "react";
import type { CSSProperties } from "react";
import { C, shortDate } from "../../ClimbMatchCore.jsx";
import { FONT_MONO } from "../../lib/fonts.js";
import { TYPE } from "../../lib/scale.js";
import ActionIcon from "./ActionIcon.tsx";
import type { Badge } from "./BadgeGrid.tsx";

export interface TrophyLedgeProps {
  /** Earned badges, in the order to stand them. */
  badges: ReadonlyArray<Badge>;
  /** The key of a badge earned just now: it is set down on the ledge as the case is drawn. */
  fresh?: string | null;
}

const still = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const face: CSSProperties = { position: "absolute", inset: 0, boxSizing: "border-box", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", borderRadius: "12px 12px 0 0", borderBottom: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, padding: "0 8px", textAlign: "center" };

/**
 * The trophy case (owner 2026-12-26, the "alive and interactive" mock-ups: "do rest"): earned badges standing on a
 * ledge. Tap one to turn it over: the back gives the day it was earned and, when that day's log names one climb, the
 * climb (else what it was for). A badge earned just now is set down on the ledge (`fresh`), once. Turning is the only
 * motion and follows the tap; under reduced motion a badge changes face at once. A screen reader hears the back in the
 * button's own name, so nothing is hidden behind the turn. Reads core (`C`, `shortDate`) at render time only.
 */
export default function TrophyLedge({ badges, fresh }: TrophyLedgeProps) {
  const [turned, setTurned] = useState<Record<string, boolean>>({});
  const quiet = still();
  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", rowGap: 16 }}>
        {badges.map(b => {
          const col = b.col || C.blue, back = !!turned[b.key];
          const why = b.climb ? "Earned on " + b.climb : b.desc;
          return (
            <div key={b.key} style={{ padding: "0 4px", borderBottom: "3px solid " + C.textMuted }}>
              <button onClick={() => setTurned(t => ({ ...t, [b.key]: !t[b.key] }))} aria-pressed={back} aria-label={b.label + ", earned" + (b.on ? " " + shortDate(b.on) : "") + ". " + why + ". Turn over"} style={{ display: "block", width: 96, height: 100, padding: 0, background: "none", border: 0, cursor: "pointer", perspective: 600, color: C.text, animation: fresh === b.key ? "cm-drop .55s ease-in" : undefined }}>
                <span style={{ display: "block", width: 96, height: 100, position: "relative", transformStyle: "preserve-3d", transition: quiet ? undefined : "transform .4s", transform: back ? "rotateY(180deg)" : "rotateY(0deg)" }}>
                  <span style={{ ...face, border: "1px solid " + col, borderBottom: 0, background: C.card }}>
                    <ActionIcon name={b.icon} size={28} color={col} />
                    <span style={{ fontSize: TYPE.xs, fontWeight: 600, color: C.text, lineHeight: 1.25, overflowWrap: "anywhere" }}>{b.label}</span>
                  </span>
                  <span style={{ ...face, transform: "rotateY(180deg)", border: "1px solid " + col, borderBottom: 0, background: C.surface }}>
                    {b.on ? <span style={{ fontFamily: FONT_MONO, fontSize: TYPE.micro, color: C.textSub }}>{shortDate(b.on)}</span> : null}
                    <span style={{ fontSize: TYPE.micro, color: C.text, lineHeight: 1.3, overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{why}</span>
                  </span>
                </span>
              </button>
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: TYPE.xs, color: C.textMuted, marginTop: 8 }}>Tap a badge to turn it over.</div>
    </div>
  );
}
