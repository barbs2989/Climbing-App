import { useEffect, useState } from "react";
import { C, ME, shortDate } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY, FONT_MONO } from "../../lib/fonts.js";
import { TYPE } from "../../lib/scale.js";
import { BTN_MAIN, BTN_QUIET } from "../../lib/buttonStyles.js";
import { useProfilesByIds } from "../../lib/db";
import { knotHead } from "../../lib/accents.js";
import PopupFrame from "./PopupFrame.tsx";

interface Person { id?: string | number; name?: string | null; username?: string | null; showName?: boolean | null }

export interface CrewReadyMomentProps {
  /** The crew's own name, else the climb or area it is planned round. */
  crewName: string;
  /** The day everyone agreed, "YYYY-MM-DD"; null leaves it out. */
  day: string | null;
  /** The confirmed members other than the climber, by id, in the crew's own order. */
  memberIds: ReadonlyArray<string | number>;
  /** Open the crew's card. */
  onOpen: () => void;
  /** Close the sheet (a tap on the dimmed screen, or Close). */
  onClose: () => void;
}

/* What a climber's mark on the rope says: two letters of the name they chose to show, else of their handle. */
const marks = (p: Person | null | undefined): string => {
  if (!p) return "";
  if (p.showName && p.name) return p.name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
  const u = String(p.username || p.name || "").replace(/[^A-Za-z0-9]/g, "");
  return u.slice(0, 2).toUpperCase();
};
const still = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const W = 358, TOP = 24, MOST = 5;

/**
 * Crew ready, redrawn (owner 2026-12-26, the "alive and interactive" mock-ups: "do rest"). What the app shows when a
 * crew of the climber's becomes Ready, in place of the confetti: a sheet from the bottom with the crew tied into one
 * rope, hanging slack and then pulled taut. Each confirmed member is a mark on it (the climber last, as "you"); a
 * crew larger than five shows five and says how many more. The rope moves once and ends straight, so under reduced
 * motion it is simply drawn taut. Open the crew goes to its card. Reads core (`C`, `ME`, `shortDate`) at render only.
 */
export default function CrewReadyMoment({ crewName, day, memberIds, onOpen, onClose }: CrewReadyMomentProps) {
  const q = useProfilesByIds(memberIds as Array<string | number>);
  const found: Person[] = (q && q.data) || [];
  const others = memberIds.map(id => marks(found.find(p => String(p.id) === String(id))));
  const all = [...others, marks(ME as Person) || "ME"];
  const shown = all.length > MOST ? [...all.slice(0, MOST - 1), all[all.length - 1]] : all;
  const more = all.length - shown.length;
  /* The slack in the rope, in px at the middle of each span: 70 as it opens, 0 once pulled taut (a little past, then back). */
  const [sag, setSag] = useState(() => (still() ? 0 : 70));
  useEffect(() => {
    if (still()) { setSag(0); return; }
    const t0 = Date.now();
    const t = setInterval(() => {
      const p = Math.min(1, (Date.now() - t0 - 350) / 450);
      if (p < 0) return;
      const e = 1 - Math.pow(1 - p, 3);
      setSag(70 * (1 - e) + (p < 1 ? Math.sin(p * Math.PI) * -6 : 0));
      if (p >= 1) clearInterval(t);
    }, 30);
    return () => clearInterval(t);
  }, []);
  const n = shown.length;
  const xs = shown.map((_, i) => (n === 1 ? W / 2 : 24 + (i * (W - 48)) / (n - 1)));
  const ys = shown.map((_, i) => (i === 0 || i === n - 1 ? TOP : TOP + sag * 0.5));
  let d = "M" + xs[0] + " " + ys[0];
  for (let i = 1; i < n; i++) d += " Q" + (xs[i - 1] + xs[i]) / 2 + " " + (TOP + sag) + " " + xs[i] + " " + ys[i];
  const said = all.length + " climbers tied into one rope, pulled taut";
  return (
    <PopupFrame C={C} kind="sheet" z={3000} onClick={onClose} tabIndex={-1} onKeyDown={e => { if (e.key === "Escape") onClose(); }} role="dialog" aria-modal="true" aria-label="Crew ready">
      <div onClick={e => e.stopPropagation()} style={{ width: "100%", maxWidth: 520, boxSizing: "border-box", background: C.surface, borderTop: "1px solid " + C.border, borderRadius: "16px 16px 0 0", padding: "24px 16px", display: "flex", flexDirection: "column", gap: 8, animation: "cm-slideup .28s ease-out" }}>
        <div style={{ fontFamily: FONT_MONO, fontSize: TYPE.xs, letterSpacing: 2, color: C.green, textTransform: "uppercase" }}>Ready</div>
        <h2 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 32, lineHeight: 1, letterSpacing: 0.5, textTransform: "uppercase", color: C.text, ...knotHead(C.brand) }}>Crew ready</h2>
        <div style={{ fontSize: TYPE.sm, color: C.textSub, overflowWrap: "anywhere" }}>{crewName + (day ? " · " + shortDate(day) : "")}</div>
        <svg viewBox={"0 0 " + W + " 64"} role="img" aria-label={said} style={{ width: "100%", height: "auto", maxHeight: 120 }}>
          <path d={d} fill="none" stroke={C.brand} strokeWidth="2.5" />
          {shown.map((m, i) => <g key={i}>
            <circle cx={xs[i]} cy={ys[i]} r="15" fill={C.card} stroke={C.brand} strokeWidth="2" />
            <text x={xs[i]} y={ys[i] + 4} textAnchor="middle" fontSize="11" fontWeight="600" fill={C.text} fontFamily="system-ui, sans-serif">{m}</text>
          </g>)}
        </svg>
        <div style={{ fontSize: TYPE.base, color: C.textSub, lineHeight: 1.45 }}>{"Everyone is in, on the day, the place and the plan." + (more > 0 ? " " + more + " more on the rope." : "")}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button onClick={onClose} style={{ ...BTN_QUIET(C), flex: 1, minHeight: 48, fontSize: TYPE.base }}>Close</button>
          <button onClick={onOpen} style={{ ...BTN_MAIN(C), flex: 1, minHeight: 48, fontSize: TYPE.lg }}>Open the crew</button>
        </div>
      </div>
    </PopupFrame>
  );
}
