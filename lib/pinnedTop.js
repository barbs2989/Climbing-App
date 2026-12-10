// What is pinned at the top of the screen, and how to scroll something into view BELOW it.
//
// The app bar (Menu, star, bell…) is fixed, and on a route page the sub-tab bar (Overview · Plan ·
// Conditions…) pins under it: 117px together on a 390px phone (measured 2026-11-18). A plain
// `scrollIntoView({block:"start"})` puts its target at y=0, BEHIND both bars, so the heading it was sent to
// is the one thing the climber cannot see. Two places did exactly that:
//   - a route section's "Show less" scrolled the section's own heading under the bars (reported on the
//     trip plan, 2026-11-18: "after it collapses it gets hidden");
//   - the route page's jump chips ("Month by month →", "N trip reports →", "Route breakdown") landed
//     their heading at y=40, under the sub-tab bar — a fixed 80px scroll-margin cleared the app bar only.
// The old section-jump pill row (removed 2026-11-24) measured the bars at tap time; this is that measurement, shared.

/* ONE probe point was not enough. The probe was the exact centre of the window, one pixel down, and on the
   website a page-level box sits right there (where the top toast is drawn), so the 112px header was read as
   "nothing pinned" (measured in the owner's Chrome at 1920px, 2026-11-18: centre misses, every other point
   across the width hits). Two things followed: a jump landed its target UNDER the header, and the route
   page's sub-tab row pinned itself at y=0, behind the header, so it vanished on scroll. The row is now
   probed at five points across the width and the lowest edge found wins. */
const PROBE_X = [0.5, 0.1, 0.9, 0.3, 0.7];
/** The bottom edge of the pinned (fixed or sticky) box covering the row `y` px down the window; 0 for none.
 *  `skip(el)` leaves a pinned box out (the caller's own bar, or a box the target sits inside).
 *  @param {number} y
 *  @param {((el: Element) => boolean)|null} [skip]
 *  @returns {number} */
export function pinnedBottomAt(y, skip) {
  let best = 0;
  const vw = window.innerWidth || 0, vh = window.innerHeight || 0;
  for (const fx of PROBE_X) {
    for (let el = document.elementFromPoint(vw * fx, y); el && el !== document.body; el = el.parentElement) {
      const pos = getComputedStyle(el).position;
      if ((pos === "sticky" || pos === "fixed") && !(skip && skip(el))) { const b = el.getBoundingClientRect().bottom; if (b > y - 1 && b < vh / 2 && b > best) best = b; break; }
    }
  }
  return best;
}

/** The bottom edge, in viewport px, of whatever is pinned (fixed or sticky) at the top of the screen —
 *  probed twice, so a bar pinned under another bar is counted. `exclude` is never counted (a target that
 *  is itself inside a pinned box). 0 when nothing is pinned or layout is not ready.
 *  The route page's sub-tab bar ([data-cm-route-tabs]) is pinned by JS only once the page has scrolled past
 *  it, so from the top of a route it is still in the flow and the probe misses it — yet a scroll to anything
 *  BELOW it will pin it. So for a target below that bar, the bar's height is counted under the app bar
 *  whether or not it is pinned yet (measured: 59px read at the top, 117px once stuck).
 *  @param {Element|null} [exclude]
 *  @returns {number} */
export function pinnedTopBottom(exclude) {
  let bar = 0;
  try {
    for (let pass = 0; pass < 2; pass++) {
      const found = pinnedBottomAt(bar + 1, exclude ? (el) => el.contains(exclude) : null);
      if (!found) break;
      bar = found;
    }
    const rt = exclude ? document.querySelector("[data-cm-route-tabs]") : null;
    if (rt && !rt.contains(exclude) && (rt.compareDocumentPosition(exclude) & Node.DOCUMENT_POSITION_FOLLOWING)) {
      const pinned = rt.hasAttribute("data-cm-pinned");
      const h = rt.getBoundingClientRect().height;
      if (!pinned && h > 0) bar += h; /* it pins right under the app bar, which `bar` already measured */
    }
  } catch { /* elementFromPoint before layout: nothing measured */ }
  return Math.round(bar);
}

/** Scroll `el` so its top sits `gap` px below the pinned bars, not under them.
 *  @param {Element|null|undefined} el
 *  @param {{behavior?: ScrollBehavior, gap?: number}} [opts] */
export function scrollBelowPinned(el, opts) {
  if (!el || !el.isConnected || !el.scrollIntoView) return;
  const o = opts || {};
  const want = pinnedTopBottom(el) + (o.gap == null ? 12 : o.gap);
  /** @type {HTMLElement} */ (el).style.scrollMarginTop = want + "px";
  el.scrollIntoView({ behavior: o.behavior || "auto", block: "start" });
  /* FOLLOW the target until the page stops moving under it. A jump that also switches tab fires while that
     tab is still loading: the Conditions tab's forecast arrived ~1,800px ABOVE "Month by month" after the
     scroll had finished, so the heading it jumped to ended up two screens down (measured 2026-11-18 on
     Crooked Thumb). Each 150ms: once the target has held still for two readings (a smooth scroll still
     running is not still) and is not where it should be, scroll again, instantly. Done when it holds still
     in place, after 3s, or the moment the climber touches, scrolls or types — their scroll always wins. */
  if (typeof window === "undefined" || !window.setTimeout) return;
  let last = NaN, still = 0, polls = 0, stopped = false;
  const stop = () => { stopped = true; for (const ev of ["touchstart", "wheel", "keydown", "pointerdown"]) window.removeEventListener(ev, stop, true); };
  for (const ev of ["touchstart", "wheel", "keydown", "pointerdown"]) window.addEventListener(ev, stop, { capture: true, passive: true });
  const tick = () => {
    if (stopped) return;
    if (!el.isConnected || ++polls > 20) { stop(); return; }
    const top = el.getBoundingClientRect().top;
    still = Math.abs(top - last) < 2 ? still + 1 : 0; last = top;
    if (still >= 2) {
      if (Math.abs(top - want) <= 6) { stop(); return; }
      el.scrollIntoView({ behavior: "auto", block: "start" }); still = 0; last = NaN;
    }
    window.setTimeout(tick, 150);
  };
  window.setTimeout(tick, 150);
}

/** Land on the element with this id once another tab has drawn it: wait for it (up to 3s, a slow phone draws
 *  the new tab late), scroll it below the pinned bars and ring it for two seconds so the eye finds it. The
 *  Overview hazard banner and the Safety tab's link both land on the Reports tab's HAZARDS this way.
 *  @param {string} id
 *  @param {string} ring  the ring colour */
let landSeq = 0;
export function landOn(id, ring) {
  if (typeof document === "undefined" || !window.setTimeout) return;
  /* ONE pending landing at a time, and the climber's next tap or key cancels it: a landing still waiting for its
     target could otherwise ring the same id on ANOTHER route opened inside those 3s (audit of #4275). */
  const seq = ++landSeq;
  /* Both listeners come off when the landing ends, however it ends: `once` removed only the one that fired, so the
     other piled up, one per jump (code review of #4295). */
  const unhook = () => { for (const ev of ["pointerdown", "keydown"]) window.removeEventListener(ev, cancel, true); };
  const cancel = () => { if (seq === landSeq) landSeq++; unhook(); };
  window.setTimeout(() => { /* NOT popstate: lib/backButton.js steps history back itself (disarm), and that pop would cancel a landing the climber asked for (review of #4344) */if (seq === landSeq) for (const ev of ["pointerdown", "keydown"]) window.addEventListener(ev, cancel, true); }, 0);
  let tries = 0;
  const ringIt = (/** @type {Element} */ el) => {
    scrollBelowPinned(el, { behavior: "smooth", gap: 16 });
    if (el.animate) el.animate([{ outline: "2px solid " + ring, outlineOffset: "6px" }, { outline: "2px solid " + ring, outlineOffset: "6px", offset: 0.6 }, { outline: "2px solid transparent", outlineOffset: "6px" }], { duration: 2200 });
  };
  const land = () => {
    if (seq !== landSeq) { unhook(); return; }
    const el = document.getElementById(id);
    /* Up to 3s: the target is drawn by the tab this link just opened. Every caller sends a climber to a list that
       the SAME rule guarantees is there (lib/climberHazards.js), so a miss means a slow phone, not an empty list. */
    if (!el) { if (++tries < 30) window.setTimeout(land, 100); else unhook(); return; }
    /* A link that lands on a list must show ALL of it, and KEEP showing it: the Reports tab's HAZARDS sits inside a
       folded section (Capped), and its last rows were cut off under "Show more" (measured 2026-12-02, 4 hazards, 1
       hidden). The section is told to open and STAY open (Capped's "cm-unfold" event), so a card that grows past the
       cap after the landing (reporter levels loading late) cannot fold back over the rows just landed on (code
       review of #4170, rounds 1-3). Only the box marked data-capped is touched; no other clipping box is scrolled.
       UNFOLD FIRST, THEN SCROLL: scrolling while it was still folded also scrolled INSIDE the box, and the page
       moved by that offset again on unfold, so the landing overshot. Wait until it reads open, up to 1s. */
    const fold = el.closest("[data-capped]");
    if (fold) {
      const wasFolded = fold.getAttribute("data-capped") === "folded";
      fold.dispatchEvent(new Event("cm-unfold"));
      if (!wasFolded) { unhook(); ringIt(el); return; }
      let waits = 0;
      const whenOpen = () => { if (seq !== landSeq) { unhook(); return; } if (fold.getAttribute("data-capped") === "folded" && ++waits < 20) { window.setTimeout(whenOpen, 50); return; } unhook(); ringIt(el); };
      window.setTimeout(whenOpen, 50);
      return;
    }
    unhook();
    ringIt(el);
  };
  window.setTimeout(land, 140);
}

/** Put the page at its very TOP and hold it there until it stops moving: for a link that opens another tab
 *  of the same page, which must start at that tab's top (owner, 2026-11-18, "View all reports & conditions").
 *  The route page already scrolls to the top once on every tab change, and in desktop and emulated-phone
 *  Chrome that one scroll was enough (measured 2026-11-18: 0 from ~2,300px down, on three routes). It was
 *  reported as not enough and not reproduced, so this is the cautious version, not a measured fix: a page
 *  still coasting from a flick, or one that changes height as the new tab loads, can move after a single
 *  scroll. Every 100ms the page is put back at 0 until it has read 0 twice running, for at most 1s, or until
 *  the climber touches, scrolls or types — their scroll always wins, as in scrollBelowPinned.
 *  NOT for a tab change in general: other links switch tab and then scroll to a section on purpose. */
export function scrollPageTop() {
  if (typeof window === "undefined" || typeof document === "undefined" || !window.setTimeout) return;
  const box = () => document.getElementById("appscroll");
  const offset = () => { const sc = box(); return Math.abs(window.scrollY || 0) + (sc ? sc.scrollTop : 0); };
  const go = () => { try { const sc = box(); if (sc && sc.scrollTop) sc.scrollTop = 0; window.scrollTo(0, 0); } catch { /* no window scroll here: nothing to move */ } };
  let held = 0, polls = 0, stopped = false;
  const stop = () => { stopped = true; for (const ev of ["touchstart", "wheel", "keydown", "pointerdown"]) window.removeEventListener(ev, stop, true); };
  for (const ev of ["touchstart", "wheel", "keydown", "pointerdown"]) window.addEventListener(ev, stop, { capture: true, passive: true });
  const tick = () => {
    if (stopped) return;
    if (++polls > 10) { stop(); return; }
    if (offset() < 1) { if (++held >= 2) { stop(); return; } } else { held = 0; go(); }
    window.setTimeout(tick, 100);
  };
  go();
  window.setTimeout(tick, 100);
}
