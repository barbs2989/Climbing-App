import { tx } from "../../lib/tapWords.js";
import { useRef, useState, type ReactNode, type TouchEvent } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import { useWideScreen } from "../../lib/wideLayout.js";
import { BTN_SM } from "../../lib/buttonStyles.js";

export interface SwipeRowProps {
  /** Fires when the row is released past the threshold; nothing happens without it. */
  onDelete?: () => void;
  /** Corner radius of the clipped row (default 13). */
  radius?: number;
  /** The verb the reveal names: "delete" unless a caller says otherwise (Past crews clears). */
  action?: string;
  /** Swiping RIGHT fires this, when given: the opposite gesture to delete, as Mail and Gmail pair them (notifications archive this way). */
  onArchive?: () => void;
  /** On the website, draw the actions as a hover-revealed column beside the row. ONLY for a row whose
   *  content carries no other way to act (the inbox's threads): a Past crew card has its own Archive and
   *  Clear buttons and a notification its ⋯ menu, and beside those the column said the same thing twice
   *  and, in the narrow Notifications drop-down, squeezed the text to a sliver (owner 2026-11-04). */
  hover?: boolean;
  /** With `hover`: draw the website's buttons OVER the row's right end, shown on hover or focus, instead
   *  of in a column beside it that keeps its width while hidden. Only for a row with no controls of its
   *  own to cover (Home's Notifications, owner 2026-12-16: the reserved column left every card 156px
   *  short of the page column). A row with its own buttons keeps the column (the Past crews lesson). */
  overlay?: boolean;
  /** A row inside a divided list (a Saved list, a list's climbs): no gap under it and square corners, so the list's own dividers stay where they were. */
  flush?: boolean;
  /** Space under the row, when the list's own rhythm is not the default 8px (Objectives' cards sit 13px apart). */
  gap?: number;
  /** The fill the sliding row is drawn on, so the red reveal behind it does not show through a transparent row. */
  bg?: string;
  children?: ReactNode;
}

/**
 * Swipe a row LEFT to act on it, and RIGHT to archive it when the caller passes `onArchive`. The reveal is aria-hidden: it is a picture of the gesture, not a
 * control, and a screen reader cannot swipe. The current offset lives in a ref as well as state, so
 * releasing reads it directly instead of acting from inside a state updater (which React may run
 * twice). touchcancel — the browser taking the gesture for a scroll, a call arriving — springs the row
 * back WITHOUT acting; touchAction pan-y leaves vertical scrolling to the browser and horizontal drags
 * to this. Reads core (`C`) at render time only.
 */
export default function SwipeRow({ onDelete, radius, action, onArchive, hover, overlay, flush, gap, bg, children }: SwipeRowProps) {
  const [dx, setDx] = useState(0);
  const sx = useRef(0), sy = useRef(0), act = useRef(false), cur = useRef(0);
  const put = function (v: number) { cur.current = v; setDx(v); };
  const start = function (e: TouchEvent<HTMLDivElement>) { const p = e.touches[0]; sx.current = p.clientX; sy.current = p.clientY; act.current = true; };
  const move = function (e: TouchEvent<HTMLDivElement>) {
    if (!act.current) return;
    const p = e.touches[0];
    const ddx = p.clientX - sx.current, ddy = p.clientY - sy.current;
    if (Math.abs(ddy) > Math.abs(ddx) + 6) { act.current = false; put(0); return; }
    if (ddx > 0 && onArchive) { const effR = ddx - 30; put(effR <= 0 ? 0 : Math.min(effR, 170)); return; }
    const eff = ddx + 30;
    put(eff >= 0 ? 0 : Math.max(eff, -170));
  };
  const end = function () { const go = act.current && cur.current < -140, arch = act.current && cur.current > 140; act.current = false; put(0); if (go && onDelete) onDelete(); if (arch && onArchive) onArchive(); };
  const cancel = function () { act.current = false; put(0); };
  const verb = action || "delete";
  const hot = dx < -140, hotR = dx > 140;
  /* A MOUSE CANNOT SWIPE (owner 2026-11-04, desktop audit): on the website the same two actions are
     buttons in a column at the row's right edge, shown while the row is pointed at or holds keyboard
     focus (wideCss: .cm-swipe / .cm-swipe-acts). Real buttons with names, unlike the swipe's picture.
     The column KEEPS ITS WIDTH while hidden and the row's content sits beside it, never under it: drawn
     as an overlay it landed on a Past crew card's own text and buttons (owner, later that day: "clear
     button needs fixing — it overlaps stuff ie on past crews"). */
  const wide = useWideScreen();
  const acts = wide && !!hover && !!(onDelete || onArchive);
  const beside = acts && !overlay;
  const Verb = verb.charAt(0).toUpperCase() + verb.slice(1);
  const actBtn = { ...BTN_SM, border: "1px solid " + C.border, background: C.card, color: C.text, whiteSpace: "nowrap" as const };
  return (
    <div className={wide ? "cm-swipe" : undefined} style={{ position: "relative", overflow: "hidden", borderRadius: flush ? 0 : radius || 13, marginBottom: gap != null ? gap : flush ? 0 : 8, display: beside ? "flex" : undefined, alignItems: beside ? "center" : undefined }}>
      <div aria-hidden="true" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, background: hot ? C.redSolid : C.redBg, display: "flex", alignItems: "center", justifyContent: "flex-end", paddingRight: 16, color: hot ? C.onSolid : C.red, fontWeight: 800, fontSize: 13, opacity: dx < -6 ? 1 : 0, transition: "background .12s" }}>
        {hot ? "Release to " + verb : tx("← Swipe further to ") + verb}
      </div>
      {onArchive ? <div aria-hidden="true" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, background: hotR ? C.actionSolid : C.blueBg, display: "flex", alignItems: "center", justifyContent: "flex-start", paddingLeft: 16, color: hotR ? C.onSolid : C.onSolid, fontWeight: 800, fontSize: 13, opacity: dx > 6 ? 1 : 0, transition: "background .12s" }}>
        {hotR ? "Release to archive" : tx("Swipe further to archive →")}
      </div> : null}
      <div onTouchStart={start} onTouchMove={move} onTouchEnd={end} onTouchCancel={cancel} style={{ transform: "translateX(" + dx + "px)", transition: dx ? "none" : "transform .2s ease", position: "relative", touchAction: "pan-y", background: bg, flex: beside ? "1 1 0" : undefined, minWidth: 0 }}>
        {children}
      </div>
      {acts ? <div className="cm-swipe-acts" style={overlay
        ? { position: "absolute", top: 1, bottom: 1, right: 1, display: "flex", alignItems: "center", gap: 8, paddingLeft: 28, paddingRight: 12, background: "linear-gradient(to right, transparent, " + C.card + " 24px)", borderRadius: "0 " + ((radius || 13) - 1) + "px " + ((radius || 13) - 1) + "px 0" }
        : { display: "flex", alignItems: "center", gap: 8, paddingLeft: 8, flexShrink: 0 }}>
        {onArchive ? <button onClick={function () { onArchive(); }} style={actBtn}>Archive</button> : null}
        {onDelete ? <button onClick={function () { onDelete(); }} style={{ ...actBtn, color: C.red }}>{Verb}</button> : null}
      </div> : null}
    </div>
  );
}
