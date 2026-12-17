import { C } from "../../ClimbMatchCore.jsx";

export interface DayTallyProps {
  /** How many must make the day for it to work: the card's `need` (you, id 0, plus every CONFIRMED member — the rule datesAgreed/agreedDate use). */
  total: number;
  /** How many of them can make it: the card's own count, the number its "N of M can make it" line prints. */
  filled: number;
  /** You are one of those who can make it; your segment is drawn first, in the brand colour. */
  mine: boolean;
  /** The card's own "Everyone can make it" test; every segment turns green with it. */
  full: boolean;
}

/**
 * The tally under a proposed day on the crew's Day step: one segment per member who has to make the day,
 * filled for each who can. It draws the card's own count and denominator, never a count of its own, so it
 * can never read "everyone" while the line beside it reads "2 of 3" (or the reverse). Decorative (aria-hidden):
 * the line above says the same in words. A tap that changes a segment eases its colour over .25s, except
 * under reduced motion (index.html's rule stops animations, not transitions). Reads core (`C`) at render time only.
 */
export default function DayTally({ total, filled, mine, full }: DayTallyProps) {
  const n = Math.max(0, total);
  const on = Math.min(Math.max(0, filled), n);
  const still = typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <div aria-hidden="true" style={{ display: "flex", gap: 4, marginTop: 9 }}>
      {Array.from({ length: n }, (_x, i) => {
        const lit = i < on;
        const bg = !lit ? "transparent" : full ? C.green : mine && i === 0 ? C.brand : C.textSub;
        /* Every segment carries a 1px border (a filled one in its own colour), so a filled and an empty segment are the same width. */
        return <span key={i} style={{ flex: 1, minWidth: 0, height: 8, borderRadius: 2, boxSizing: "border-box", background: bg, border: lit ? "1px solid " + bg : "1px dashed " + C.field, transition: still ? "none" : "background .25s ease-out, border-color .25s ease-out" }} />;
      })}
    </div>
  );
}
