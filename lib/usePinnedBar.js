import { useRef, useState, useEffect } from "react";

// PINS a bar under the app's own top bar once the page scrolls past it. Not CSS sticky: #appscroll
// is overflow:auto but grows to its content on a phone, where the DOCUMENT scrolls, and a sticky
// child of a scroll container that never scrolls never sticks. The pin line is the bottom of the
// app's sticky top bar (phone), or the top of #appscroll when that is what scrolls (desktop); both
// are measured, because the bar's height differs between the two shells.
// `endRef` (optional) marks where the list the bar searches ENDS: once that marker rises to the
// bar's bottom edge the bar lets go and scrolls away with the list, as CSS sticky would inside it.
/** @param {import("react").RefObject<HTMLElement | null>} [endRef] */
export function usePinnedBar(endRef) {
  const wrapRef = useRef(/** @type {HTMLDivElement | null} */ (null)), barRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const [pin, setPin] = useState(/** @type {{ top: number, left: number, width: number, height: number } | null} */ (null)); // null, or { top, left, width, height } while pinned
  useEffect(() => {
    const lineY = () => {
      const w = wrapRef.current, sc = w && w.closest("#appscroll");
      if (sc && sc.scrollHeight > sc.clientHeight + 1) return sc.getBoundingClientRect().top;
      let bottom = 0;
      for (const e of document.elementsFromPoint(window.innerWidth / 2, 1)) {
        if (w && w.contains(e)) continue;
        for (let n = e; n && n !== document.body; n = n.parentElement) {
          const pos = getComputedStyle(n).position;
          if (pos === "sticky" || pos === "fixed") {
            /* A full-screen popup open while the bar mounts is not a top bar: counted, it put the pin line at the
               foot of the window and the bar off screen (2026-12-24). Same half-window test as lib/pinnedTop.js. */
            const y = n.getBoundingClientRect().bottom;
            if (y < window.innerHeight / 2) bottom = Math.max(bottom, y);
            break;
          }
        }
      }
      return bottom;
    };
    let line = lineY(), raf = 0;
    const check = () => {
      raf = 0;
      const w = wrapRef.current, b = barRef.current;
      if (!w || !b) return;
      const r = w.getBoundingClientRect(), end = endRef && endRef.current;
      // A HIDDEN bar is never pinned. While a route page covers the finder its wrapper lays out at 0x0
      // at the top of the window, which reads as "scrolled past the line", and the bar pinned at
      // width 0 — so Back from a climb showed the search bar gone and the count line spilling down the
      // left edge one word per line, until the page was scrolled (2026-11-18).
      if (!r.width) { setPin(p => p && null); return; }
      // The website draws the page column ZOOMED (lib/wideLayout.js ZOOM): the rects are window pixels,
      // but the fixed bar's top/left/width are its own CSS pixels and get multiplied by that zoom
      // again, so they are divided by it. 1 on a phone.
      const z0 = w.offsetWidth > 0 && r.width > 0 ? r.width / w.offsetWidth : 1, z = Math.abs(z0 - 1) < 0.02 ? 1 : z0; // offsetWidth is whole pixels
      const past = !!end && end.getBoundingClientRect().top < line + b.offsetHeight * z;
      const next = r.top < line && !past ? { top: Math.round(line / z), left: Math.round(r.left / z), width: Math.round(r.width / z), height: b.offsetHeight } : null;
      setPin(p => (!p && !next) || (p && next && p.top === next.top && p.left === next.left && p.width === next.width && p.height === next.height) ? p : next);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
    const onResize = () => { line = lineY(); onScroll(); };
    document.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    // ...and it is measured again the moment it is shown or changes width, with no scroll needed.
    const ro = typeof ResizeObserver === "undefined" || !wrapRef.current ? null : new ResizeObserver(() => onResize());
    if (ro && wrapRef.current) ro.observe(wrapRef.current);
    check();
    return () => { document.removeEventListener("scroll", onScroll, true); window.removeEventListener("resize", onResize); if (ro) ro.disconnect(); if (raf) cancelAnimationFrame(raf); };
  }, [endRef]);
  return { wrapRef, barRef, pin };
}
