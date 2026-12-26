import { useEffect, useRef, useState } from "react";
import { C } from "../../ClimbMatchCore.jsx";

export interface SetupRopeProps {
  /** How many knots the rope carries: the base, one per question, and the summit. */
  knots: number;
  /** The knot the climber is at now (0 = the base, `knots - 1` = the summit). */
  at: number;
  /** The same thing in words, for a screen reader: "Step 2 of 6". */
  label: string;
}

/**
 * First-run setup drawn as a climb (owner 2026-12-25, the "alive and interactive" mock-ups): one rope up the
 * left side of the phone sheet, a knot for the base, for each question and for the summit. A finished step's
 * knot is filled and the rope below it turns orange; the knot just passed is tied (`cm-tie`, once) when the
 * climber presses Continue. Nothing here moves until a tap. It is the setup's progress bar, so it carries
 * the progressbar role and the step in words. Under reduced motion the rope does not ease
 * (index.html's rule stops animations, not transitions). Reads core (`C`) at render time only.
 */
export default function SetupRope({ knots, at, label }: SetupRopeProps) {
  const last = Math.max(knots - 1, 1);
  const here = Math.min(Math.max(at, 0), last);
  const still = typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const top = here >= last;
  /* The knot to tie: the one just passed, and only on the way UP. Going Back ties nothing. Kept in state, so a re-render mid-animation (the username check answering) does not cut it short. */
  const was = useRef(here);
  const [tied, setTied] = useState<number | null>(null);
  useEffect(() => { setTied(here > was.current ? here - 1 : null); was.current = here; }, [here]);
  return (
    <div role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={last} aria-valuenow={here} aria-valuetext={label} style={{ width: 44, flexShrink: 0, position: "relative" }}>
      <svg aria-hidden="true" width="22" height="18" viewBox="0 0 22 18" style={{ position: "absolute", left: 11, top: "calc(20px + env(safe-area-inset-top))" }}>
        <path d="M1 17 L8 4 L12 10 L15 6 L21 17" fill="none" stroke={top ? C.brand : C.textMuted} strokeWidth="1.8" strokeLinejoin="miter" />
      </svg>
      <div aria-hidden="true" style={{ position: "absolute", left: 21, width: 2, top: "calc(56px + env(safe-area-inset-top))", bottom: 24 }}>
        <div style={{ position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(to bottom, " + C.border + " 0 6px, transparent 6px 10px)" }} />
        <div style={{ position: "absolute", left: 0, bottom: 0, width: 2, height: (here / last) * 100 + "%", background: C.brand, transition: still ? "none" : "height .5s ease-out" }} />
        {Array.from({ length: last + 1 }, (_x, i) => {
          const done = i < here, cur = i === here;
          return <div key={i} style={{ position: "absolute", left: -6, bottom: "calc(" + (i / last) * 100 + "% - 7px)", width: 14, height: 14, boxSizing: "border-box", borderRadius: "50%", border: "2px solid " + (done || cur ? C.brand : C.textMuted), background: done ? C.brand : C.bg, animation: i === tied ? "cm-tie .35s ease-out" : "none" }} />;
        })}
      </div>
    </div>
  );
}
