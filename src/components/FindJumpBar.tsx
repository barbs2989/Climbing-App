import { useEffect, useRef, useState } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import { FONT_MONO } from "../../lib/fonts.js";
import { scrollBelowPinned } from "../../lib/pinnedTop.js";
import { usePinnedBar } from "../../lib/usePinnedBar.js";
import ActionIcon from "./ActionIcon.tsx";
import MatchBraid from "./MatchBraid.tsx";

/** The two halves of Crews › Find. */
type FindHalf = "crews" | "climbers";

interface FindJumpBarProps {
  /** How many open crews this search found; null until the list has counted them. */
  crewCount: number | null;
  /** Changes when a hand-off asked for the crews (Home's Find crews): scroll to them once. 0 = nobody asked. */
  crewsFocus?: number;
}

const TARGET: Record<FindHalf, string> = { crews: "[data-cm-open-crews]", climbers: "[data-cm-climbers]" };
const BRAID = [{ k: "a", max: 1, tone: "good" }, { k: "b", max: 1, tone: "good" }];

/**
 * Crews › Find's two-button bar, Open crews · Climbers. Both lists are on the page, one under the other, so a tap
 * SCROLLS to a half. It says which half you are in (owner note 2026-12-24: "This should be clearer on which one you
 * select"): the one tapped, then whichever list is under the bar as you scroll. It pins under the app's top bar,
 * because a bar that scrolled away with the tap could not show what the tap had picked.
 */
export default function FindJumpBar({ crewCount, crewsFocus }: FindJumpBarProps) {
  const { wrapRef, barRef, pin } = usePinnedBar();
  const [half, setHalf] = useState<FindHalf>("crews");
  /* A tap wins until the climber scrolls for themselves: a short list cannot be scrolled up to the bar, and reading
     the position there would hand the selection straight back to the other half. */
  const held = useRef(false);
  const go = (h: FindHalf) => {
    held.current = true;
    setHalf(h);
    /* Not pinned yet: the jump will pin it, and it will then cover its own height of the page. */
    const w = wrapRef.current;
    scrollBelowPinned(document.querySelector(TARGET[h]), { gap: 12 + (pin || !w ? 0 : w.getBoundingClientRect().height) });
  };
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const b = barRef.current, el = document.querySelector(TARGET.climbers);
      if (held.current || !b || !el) return;
      const line = b.getBoundingClientRect(), at = el.getBoundingClientRect();
      if (!line.width) return; /* hidden under a route page: nothing to measure */
      const box = b.closest("#appscroll"), sc = box && box.scrollHeight > box.clientHeight + 1 ? box : document.scrollingElement;
      /* The foot of the page is the climbers' half, however short their list is. */
      const atEnd = !!sc && sc.scrollTop > 0 && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2;
      setHalf(at.top < line.bottom + 48 || atEnd ? "climbers" : "crews");
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    const release = () => { held.current = false; };
    const own = ["wheel", "touchmove", "keydown", "pointerdown"];
    document.addEventListener("scroll", onScroll, true);
    own.forEach(ev => window.addEventListener(ev, release, { capture: true, passive: true }));
    return () => {
      document.removeEventListener("scroll", onScroll, true);
      own.forEach(ev => window.removeEventListener(ev, release, true));
      if (raf) cancelAnimationFrame(raf);
    };
  }, [barRef]);
  useEffect(() => {
    if (!crewsFocus) return;
    const t = setTimeout(() => go("crews"), 700);
    return () => clearTimeout(t);
  }, [crewsFocus]); // eslint-disable-line react-hooks/exhaustive-deps -- once per hand-off; `go` is remade each render
  const opts: [FindHalf, string][] = [["crews", "Open crews"], ["climbers", "Climbers"]];
  return <div ref={wrapRef} data-cm-find-jump={half} style={{ height: 66, marginBottom: 12 }}>
    <div ref={barRef} style={pin ? { position: "fixed", top: pin.top, left: pin.left - 14, width: pin.width + 28, padding: "8px 16px", background: C.bg, borderBottom: "1px solid " + C.border, boxSizing: "border-box", zIndex: 6 } : { padding: "8px 0" }}>
      <div role="group" aria-label="Jump to" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", border: "1px solid " + C.borderHi, borderRadius: 12, overflow: "hidden", background: C.surface }}>{opts.map(([h, label]) => {
        const on = half === h, n = h === "crews" ? crewCount : null;
        return <button key={h} type="button" onClick={() => go(h)} aria-current={on ? "true" : undefined} aria-label={n != null ? label + ", " + n : undefined} style={{ minHeight: 52, minWidth: 0, display: "flex", alignItems: "center", gap: 8, padding: "0 12px", background: on ? "transparent" : "none", border: "none", boxShadow: on ? "inset 0 0 0 1.5px " + C.blue + ", inset 0 -4px 0 " + C.blue : "none", borderRadius: h === "crews" ? "11px 0 0 11px" : "0 11px 11px 0", color: on ? C.text : C.textSub, fontSize: 14, fontWeight: on ? 800 : 500, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
          <span style={{ display: "inline-flex", flexShrink: 0, opacity: on ? 1 : 0.6 }}>{h === "crews" ? <ActionIcon name="crews" size={18} color={C.brand} /> : <MatchBraid you={C.brand} them={C.text} rows={BRAID} width={26} height={12} />}</span>
          <span style={{ flex: 1, minWidth: 0 }}>{label}</span>
          {n != null ? <span style={{ fontFamily: FONT_MONO, fontSize: 16, fontWeight: 600, flexShrink: 0 }}>{n}</span> : null}
        </button>;
      })}</div>
    </div>
  </div>;
}
