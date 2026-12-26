import { C } from "../../ClimbMatchCore.jsx";
import { FONT_MONO } from "../../lib/fonts.js";
import { scrollBelowPinned } from "../../lib/pinnedTop.js";
import { usePinnedBar } from "../../lib/usePinnedBar.js";
import ActionIcon from "./ActionIcon.tsx";
import MatchBraid from "./MatchBraid.tsx";

/** The two lists one Find search returns. */
export type FindView = "crews" | "climbers";

interface FindViewSwitchProps {
  /** The list on screen. */
  view: FindView;
  /** The climber picked a list. */
  onView: (v: FindView) => void;
  /** How many open crews this search found; null until the list has counted them. */
  crewCount: number | null;
  /** How many climbers this search found, after every filter; null while a read or check is out, or failed. */
  climberCount?: number | null;
  /** The climbers' list stopped at its limit, so there may be more: the count reads "50+". */
  climberMore?: boolean;
  /** False on a page set to one place (a climb's Find tab, an area's Partners here): the bar scrolls with the page. */
  pinned?: boolean;
}

const BRAID = [{ k: "a", max: 1, tone: "good" }, { k: "b", max: 1, tone: "good" }];
const OPTS: [FindView, string][] = [["crews", "Open crews"], ["climbers", "Climbers"]];

/**
 * Find's switch between the two lists one search returns, Open crews · Climbers (owner note 2026-12-25: "How do
 * filters work when finding crews and partners are on the same page? ... choosing to look for partners or other
 * crews first"). ONE list is on screen at a time, with only that list's filters above it, so no control is left
 * narrowing a list the climber cannot see. Until then both lists sat on the page and this bar only scrolled between
 * them (FindJumpBar). The search itself (Search by, the place, discipline, distance) is still one, so each
 * button keeps its count while the other list is showing. It pins under the app's top bar on Crews › Find.
 */
export default function FindViewSwitch({ view, onView, crewCount, climberCount = null, climberMore = false, pinned = true }: FindViewSwitchProps) {
  const { wrapRef, barRef, pin: pinAt } = usePinnedBar();
  const pin = pinned ? pinAt : null;
  const go = (v: FindView) => {
    onView(v);
    /* Pinned: the other list starts right under the bar, not wherever the last one was scrolled to. */
    if (pin && v !== view) scrollBelowPinned(wrapRef.current, { gap: 0 });
  };
  return <div ref={wrapRef} data-cm-find-view={view} style={{ height: 66, marginBottom: 12 }}>
    <div ref={barRef} style={pin ? { position: "fixed", top: pin.top, left: pin.left - 14, width: pin.width + 28, padding: "8px 16px", background: C.bg, borderBottom: "1px solid " + C.border, boxSizing: "border-box", zIndex: 6 } : { padding: "8px 0" }}>
      <div role="group" aria-label="Show open crews or climbers" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", border: "1px solid " + C.borderHi, borderRadius: 12, overflow: "hidden", background: C.surface }}>{OPTS.map(([h, label]) => {
        const on = view === h, n = h === "crews" ? crewCount : climberCount, more = h === "climbers" && climberMore ? "+" : "";
        return <button key={h} type="button" onClick={() => go(h)} aria-pressed={on} aria-label={n != null ? label + ", " + n + (more ? " or more" : "") : undefined} style={{ minHeight: 52, minWidth: 0, display: "flex", alignItems: "center", gap: 8, padding: "0 12px", background: on ? "transparent" : "none", border: "none", boxShadow: on ? "inset 0 0 0 1.5px " + C.brand + ", inset 0 -4px 0 " + C.brand : "none", borderRadius: h === "crews" ? "11px 0 0 11px" : "0 11px 11px 0", color: on ? C.text : C.textSub, fontSize: 14, fontWeight: on ? 800 : 500, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
          <span style={{ display: "inline-flex", flexShrink: 0, opacity: on ? 1 : 0.6 }}>{h === "crews" ? <ActionIcon name="crews" size={18} color={C.brand} /> : <MatchBraid you={C.brand} them={C.text} rows={BRAID} width={26} height={12} />}</span>
          <span style={{ flex: 1, minWidth: 0 }}>{label}</span>
          {n != null ? <span style={{ fontFamily: FONT_MONO, fontSize: 16, fontWeight: 600, flexShrink: 0 }}>{n + more}</span> : null}
        </button>;
      })}</div>
    </div>
  </div>;
}
