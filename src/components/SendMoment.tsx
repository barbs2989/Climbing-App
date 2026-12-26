import type { CSSProperties } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY, FONT_MONO } from "../../lib/fonts.js";
import { RADIUS, TYPE } from "../../lib/scale.js";

export interface SendMomentProps {
  /** How it went, in the form's own word: "Redpoint", "Flash", "Send". */
  tick: string;
  /** The climb's grade as the app prints it; "" when the catalog has none (then the name stands in its place). */
  grade: string;
  /** The climb's name. */
  name: string;
  /** One true line from the climber's own logbook ("Your hardest trad climb logged so far."); "" leaves it out. */
  line: string;
  /** Where the save stands, in the log form's own words. */
  status: string;
  /** The save did not go through: the status is drawn as a warning. */
  statusBad: boolean;
}

/* Where each puff of chalk drifts to, in px from the middle of the grade. */
const PUFFS: ReadonlyArray<readonly [number, number]> = [[-74, -38], [70, -44], [-48, 34], [54, 30], [0, -62], [-96, 2], [98, -4]];

/**
 * The send moment (owner 2026-12-26, the "alive and interactive" mock-ups: "build the send moment"). A send is
 * smaller than a summit, so it answers INSIDE the log form and gets out of the way: this card stands where the green
 * Logged band stood, at the head of the form's second step, with How was it? straight below. The style in capitals,
 * the grade set down large with one puff of chalk, the climb's name, and one line from the climber's own logbook when
 * there is a true one to say. It follows the tap on Log it and plays once; the puffs end invisible and the grade ends
 * as drawn, so under reduced motion everything is simply there. The save is still in flight when it appears, so it
 * carries the form's own line on where the save stands. Reads core (`C`) at render time only.
 */
export default function SendMoment({ tick, grade, name, line, status, statusBad }: SendMomentProps) {
  const big = grade || name;
  return (
    <div role="status" aria-label={tick + ": " + name + (grade ? ", " + grade : "")} style={{ position: "relative", overflow: "hidden", border: "1px solid " + C.border, borderRadius: RADIUS.lg, background: C.card, padding: "24px 16px 16px", marginBottom: 12, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, textAlign: "center" }}>
      <div style={{ fontFamily: FONT_MONO, fontSize: TYPE.xs, letterSpacing: 2, color: C.brand, textTransform: "uppercase" }}>{tick}</div>
      <div style={{ position: "relative", maxWidth: "100%" }}>
        <div aria-hidden="true" style={{ position: "absolute", left: "50%", top: "50%", width: 0, height: 0 }}>
          {PUFFS.map((p, i) => <span key={i} style={{ position: "absolute", left: -9, top: -9, width: 18, height: 18, borderRadius: "50%", background: C.text, opacity: 0, animation: "cm-chalk .7s ease-out", "--x": p[0] + "px", "--y": p[1] + "px" } as CSSProperties} />)}
        </div>
        <div style={{ position: "relative", fontFamily: grade ? FONT_MONO : FONT_DISPLAY, fontWeight: grade ? 500 : 600, fontSize: grade ? (grade.length > 7 ? 40 : 64) : 32, lineHeight: 1.1, color: C.text, overflowWrap: "anywhere", animation: "cm-pop .32s ease-out" }}>{big}</div>
      </div>
      {grade ? <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 24, lineHeight: 1.15, color: C.text, overflowWrap: "anywhere" }}>{name}</div> : null}
      {line ? <div style={{ fontSize: TYPE.sm, color: C.text, marginTop: 8, lineHeight: 1.45 }}>{line}</div> : null}
      <div style={{ fontSize: TYPE.sm, color: statusBad ? C.amber : C.textSub, marginTop: 8, lineHeight: 1.45 }}>{status}</div>
    </div>
  );
}
