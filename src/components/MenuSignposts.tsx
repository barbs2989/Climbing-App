import { useState, type CSSProperties } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import { FONT_MONO } from "../../lib/fonts.js";
import ActionIcon from "./ActionIcon.tsx";

/** One sign: [icon, label, what it does, how many wait on you (Requests only), true when it opens no page of ours so the Menu stays open under it (Invite a climber), what the count counts when it is not things waiting on you ("unread", "new", "saved")]. */
export type MenuSign = [string, string, () => void, number?, boolean?, string?];
/** One group of signs under a heading: [heading, signs]. */
export type MenuSignGroup = [string, MenuSign[]];
export interface MenuSignpostsProps {
  groups: MenuSignGroup[];
  /** Wraps a sign's action so the Menu closes first (App's `go`); a sign that stays is not wrapped. */
  go: (f: () => void) => () => void;
  /** The section heading style the Menu's other sections use. */
  headStyle: CSSProperties;
}

/* A board pointing AWAY from the post: left-column boards point left, right-column boards right. */
const POINT_LEFT = "polygon(14px 0, 100% 0, 100% 100%, 14px 100%, 0 50%)";
const POINT_RIGHT = "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)";

/** THE MENU'S SHORTCUTS AS A TRAILHEAD SIGNPOST (design round 2, 2026-12-16): each group's tiles are boards nailed to one post, alternating left and right. Pressing a board nudges it the way it points; nothing moves on its own, and a reduced-motion setting keeps it still. The shape is drawn by two clipped layers INSIDE an unclipped button, so the focus ring and the whole tap area stay rectangular. */
export default function MenuSignposts({ groups, go, headStyle }: MenuSignpostsProps) {
  const [pressed, setPressed] = useState<string | null>(null);
  const still = typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return <>{groups.map(g => <div key={g[0]}>
    <div style={headStyle}>{g[0]}</div>
    <div style={{ position: "relative", display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", columnGap: 12, rowGap: 8, padding: "4px 0", marginBottom: 16 }}>
      <span aria-hidden="true" style={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: 4, marginLeft: -2, borderRadius: 2, background: C.border }} />
      {g[1].map((t, i) => {
        const left = i % 2 === 0, clip = left ? POINT_LEFT : POINT_RIGHT, on = pressed === g[0] + t[1];
        const release = () => setPressed(null);
        return <button key={t[1]} type="button" onClick={t[4] ? t[2] : go(t[2])} onPointerDown={() => setPressed(g[0] + t[1])} onPointerUp={release} onPointerLeave={release} onPointerCancel={release} aria-label={t[3] ? t[1] + ", " + t[3] + " " + (t[5] || "waiting") : undefined} style={{ position: "relative", minHeight: 52, padding: left ? "8px 8px 8px 20px" : "8px 20px 8px 12px", background: "transparent", border: "none", borderRadius: 4, cursor: "pointer", color: C.text, textAlign: "left", display: "flex", alignItems: "center", gap: 8, transform: on && !still ? "translateX(" + (left ? -5 : 5) + "px)" : "none", transition: still ? "none" : "transform .12s ease-out" }}>
          <span aria-hidden="true" style={{ position: "absolute", inset: 0, background: C.borderHi, clipPath: clip }} />
          <span aria-hidden="true" style={{ position: "absolute", inset: 1, background: on ? C.surface : C.card, clipPath: clip }} />
          <span style={{ position: "relative", display: "flex", flexShrink: 0 }}><ActionIcon name={t[0]} size={18} color={C.textSub} /></span>
          <span style={{ position: "relative", flex: 1, minWidth: 0, fontSize: 13, fontWeight: 700, lineHeight: 1.2, overflowWrap: "anywhere" }}>{t[1]}</span>
          {t[3] ? <span aria-hidden="true" style={{ position: "relative", flexShrink: 0, fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600, color: C.brand }}>{t[3]}</span> : null}
        </button>;
      })}
    </div>
  </div>)}</>;
}
