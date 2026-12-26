import { C } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY, FONT_MONO } from "../../lib/fonts.js";
import { RADIUS, TYPE } from "../../lib/scale.js";

export interface SummitRegisterProps {
  /** The name that is written in: the climber's display name, or their @username. */
  name: string;
  /** Today, already in the climber's own date format. */
  dateText: string;
  /** Their home town, as setup just saved it; "" leaves the line out. */
  home: string;
  /** The kinds of climbing they picked, as labels ("Rock", "Alpine"). */
  kinds: string[];
  /** The climber has signed: the name is on the line. Until then the line reads "Sign here". */
  signed: boolean;
}

/**
 * The summit register on setup's last screen (owner 2026-12-25, the "alive and interactive" mock-ups): the page a
 * climber signs on top of a peak, with what setup just saved about them. Pressing "Sign the register" writes the
 * name across the line (`cm-write`, once); nothing moves before that tap, and under reduced motion the name is
 * simply there. It is a gesture that ends setup and stores nothing of its own, so it says nothing about being kept.
 * Reads core (`C`) at render time only.
 */
export default function SummitRegister({ name, dateText, home, kinds, signed }: SummitRegisterProps) {
  const mono = { fontFamily: FONT_MONO, letterSpacing: 1.5, color: C.textSub } as const;
  return (
    <div style={{ border: "1px solid " + C.border, borderRadius: RADIUS.lg, background: C.card, padding: "12px 16px", textAlign: "left" }}>
      <div style={{ ...mono, fontSize: TYPE.micro, textTransform: "uppercase" }}>Summit register</div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 12, minHeight: 52, borderBottom: "1px solid " + C.textMuted }}>
        {signed
          ? <span style={{ flex: 1, minWidth: 0, fontFamily: FONT_DISPLAY, fontStyle: "italic", fontWeight: 600, fontSize: 30, lineHeight: 1.2, color: C.brand, overflowWrap: "anywhere", animation: "cm-write .9s ease-out" }}>{name}</span>
          : <span style={{ flex: 1, fontSize: TYPE.md, color: C.textSub, paddingBottom: 8 }}>Sign here</span>}
        <span style={{ ...mono, letterSpacing: 0, fontSize: TYPE.sm, paddingBottom: 8, flexShrink: 0 }}>{dateText}</span>
      </div>
      {home || kinds.length ? <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: TYPE.sm, color: C.textSub, padding: "8px 0", borderBottom: "1px solid " + C.borderLight }}><span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{home ? "From " + home : ""}</span><span style={{ textAlign: "right" }}>{kinds.join(", ")}</span></div> : null}
      <div aria-hidden="true" style={{ height: 28, borderBottom: "1px solid " + C.borderLight }} />
      <div aria-hidden="true" style={{ height: 24 }} />
    </div>
  );
}
