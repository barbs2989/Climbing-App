import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import { FONT_MONO } from "../../lib/fonts.js";
import { useWideScreen } from "../../lib/wideLayout.js";
import Chevron from "./Chevron.tsx";

/* WHICH FIND CARD IS OPEN: one value for the whole page, so opening a card closes the one before it and the
   stepper can hand "open" from one card to the next. It lives outside React because the cards are drawn by
   three different lists (PartnerSearch, RoutePartnersTab, CrewFinder) with no parent of their own in common.
   `_jump` names the card that should bring itself to the top of the screen once it has opened. */
let _openKey: string | null = null;
let _jump: string | null = null;
const _subs = new Set<() => void>();
const _sub = (fn: () => void) => { _subs.add(fn); return () => { _subs.delete(fn); }; };
const _get = () => _openKey;
/* The cards of one kind on the page, in the order they are drawn: the list itself is the source, so every list that draws a card gets the stepper without counting for it. */
const _deck = (kind: string) => Array.from(document.querySelectorAll('[data-find-more^="' + kind + ':"]'));
const _set = (key: string | null, jump: boolean) => { _openKey = key; _jump = jump ? key : null; _subs.forEach(function (fn) { fn(); }); };

export interface FindCardMoreProps {
  /** Cards of one kind step among themselves: a climber's Next is the next climber, never a crew. */
  kind: "climber" | "crew";
  id: string;
  /** Shown only while the card is closed: the few things that make it worth opening. */
  teaser?: ReactNode;
  /** A line above the bar, where the card's top section does not already end in one. */
  lineAbove?: boolean;
  /** The bar's own left and right padding, where the card it sits in has none. */
  inset?: boolean;
  /** Everything under the top section. Not mounted while closed. */
  children: ReactNode;
}

/**
 * THE REST OF A FIND CARD, BEHIND "VIEW MORE" (owner note 2026-12-25: "should we just show the top section of the
 * card and have a view more and a dropdown ... I would also like a better view of going from person to person or
 * open crew to open crew"). A climber's card ran a phone screen tall and an open crew's nearly so, so a list was
 * one card per screen. Closed, a card is its top section and this bar. Open, the bar also carries the stepper:
 * Previous, "3 of 14", Next. Next closes this card, opens the one after it and brings that card's top to the top
 * of the screen, so the arrows land under the thumb again and a climber can flip through the list.
 */
export default function FindCardMore({ kind, id, teaser, lineAbove, inset, children }: FindCardMoreProps) {
  const key = kind + ":" + id;
  const open = useSyncExternalStore(_sub, _get, _get) === key;
  const wide = useWideScreen();
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ i: number; n: number }>({ i: 0, n: 0 });
  useLayoutEffect(function () {
    if (!open || !ref.current) return;
    const d = _deck(kind), i = d.indexOf(ref.current);
    setPos({ i: i, n: d.length });
    if (_jump === key) {
      _jump = null;
      const card = (ref.current.closest("[data-find-card]") || ref.current) as HTMLElement;
      /* Under the pinned bar: the website's header and tab strip are taller than the phone's top bar. */
      card.style.scrollMarginTop = (wide ? 140 : 72) + "px";
      const calm = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      card.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    }
  }, [open, kind, key, wide]);
  /* Opening a card while another is open closes that one, which can pull this card out from under the finger: so it brings itself into view then too. */
  const toggle = function () { if (open) _set(null, false); else _set(key, _openKey !== null); };
  const step = function (dir: number) { const d = _deck(kind), t = ref.current ? d[d.indexOf(ref.current) + dir] : undefined; const k = t ? t.getAttribute("data-find-more") : null; if (k) _set(k, true); };
  const noun = kind === "crew" ? "crew" : "climber";
  const arrow = function (dir: number, off: boolean) {
    return <button type="button" aria-label={(dir < 0 ? "Previous " : "Next ") + noun} disabled={off} onClick={function () { step(dir); }} style={{ width: 44, height: 44, flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: 0, borderRadius: 8, border: "1px solid " + C.borderHi, background: C.surface, cursor: off ? "default" : "pointer", opacity: off ? 0.4 : 1 }}><span aria-hidden="true" style={{ display: "inline-flex", transform: dir < 0 ? "rotate(180deg)" : "none" }}><Chevron size={18} color={C.text} /></span></button>;
  };
  return <div ref={ref} data-find-more={key}>
    {open ? null : teaser || null}
    <div style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 48, padding: inset ? "0 8px 0 16px" : 0, borderTop: lineAbove ? "1px solid " + C.borderLight : "none", borderBottom: open ? "1px solid " + C.borderLight : "none" }}>
      <button type="button" aria-expanded={open} onClick={toggle} style={{ flex: 1, minWidth: 0, minHeight: 48, display: "flex", alignItems: "center", justifyContent: open ? "flex-start" : "center", gap: 4, padding: 0, background: "none", border: "none", color: C.blue, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>{open ? "View less" : "View more"}<span aria-hidden="true" style={{ display: "inline-flex", transform: open ? "rotate(-90deg)" : "rotate(90deg)" }}><Chevron size={16} color={C.blue} /></span></button>
      {open && pos.n > 1 ? <>{arrow(-1, pos.i <= 0)}<span aria-live="polite" style={{ minWidth: 56, textAlign: "center", fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600, color: C.text, whiteSpace: "nowrap" }}>{(pos.i + 1) + " of " + pos.n}</span>{arrow(1, pos.i >= pos.n - 1)}</> : null}
    </div>
    {open ? children : null}
  </div>;
}
