import { useState } from "react";
import type { ReactNode } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import Chevron from "./Chevron.tsx";
import { foldKeepingPlace } from "../../lib/keepPlace.js";
import { TYPE, RADIUS } from "../../lib/scale.js";

export interface FirstFewProps<T> {
  /** Every row the list holds. */
  items: ReadonlyArray<T>;
  /** How many are drawn before the button. One row over is drawn too: a button that hides one row saves nothing. */
  first: number;
  /** What the rows are, plural, for the button ("requests", "vouches"). */
  noun: string;
  /** Draws one row; it carries its own key. */
  children: (item: T, index: number) => ReactNode;
  /** For a parent that must know which rows are drawn (it marks them as seen): it holds the open flag itself. */
  open?: boolean;
  onOpen?: (open: boolean) => void;
}

/**
 * A LIST THAT COULD GROW WITHOUT LIMIT DRAWS ITS FIRST FEW ROWS (owner note, 2026-12-25: "Find all places where
 * lists can take too much room on the screen"). Requests, vouches, saved peaks, pinned posts: each drew a row per
 * item above whatever came next on the page, so a climber with forty of them scrolled past forty to reach it. The
 * rest open in place from one button that says how many there are, and "Show fewer" leaves the reader where they
 * were (lib/keepPlace.js). Nothing is dropped: every row is one tap away.
 */
export default function FirstFew<T>({ items, first, noun, children, open: openProp, onOpen }: FirstFewProps<T>) {
  const [openOwn, setOpenOwn] = useState(false);
  const open = openProp === undefined ? openOwn : openProp;
  const setOpen = (v: boolean) => { setOpenOwn(v); if (onOpen) onOpen(v); };
  const long = items.length > first + 1;
  const shown = long && !open ? items.slice(0, first) : items;
  const rows = shown.map(children);
  return <>
    {rows}
    {long ? <button type="button" data-first-few="" onClick={(e) => foldKeepingPlace(e, () => setOpen(!open), open)} aria-expanded={open} style={{ minHeight: 44, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, gridColumn: "1 / -1", margin: "4px 0 8px", padding: "8px 12px", borderRadius: RADIUS.md, border: "1px solid " + C.border, background: "transparent", color: C.blue, fontSize: TYPE.md, fontWeight: 700, cursor: "pointer" }}>
      {open ? "Show fewer " + noun : "Show all " + items.length + " " + noun}
      <span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}><Chevron open={open} size={15} color="currentColor" /></span>
    </button> : null}
  </>;
}
