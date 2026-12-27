// A page that a screen keeps in its OWN state (a climb's All trip reports page, its Tracks and trip reports page) is
// closed from App through here.
//
// App's popups are App state, so a control that opens the next one can close the first (lib/pageTrail.js then
// remembers the way back). These pages are not: their open/closed flag lives in the component that draws them, far
// above the layer of what App opens. So your own trip report opened from one, then Edit, put the log form (layer 850)
// UNDER the page (9500): the tap looked dead, and the form's ✕ was never on screen (owner, 2026-12-26: "X out button
// didn't work on edit trip report. Do any other buttons don't work?"). The same for the report's climb name and a
// climber's name. App calls closeOwnPages() in those handlers; each such page listens with useCloseOwnPages.
import { useEffect, useRef } from "react";

const EVENT = "cm:close-own-pages";

export function closeOwnPages() {
  if (typeof window === "undefined") return;
  try { window.dispatchEvent(new Event(EVENT)); } catch { /* an old browser without the Event constructor: the page stays, as before */ }
}

/** @param {() => void} close closes this component's own page(s) */
export function useCloseOwnPages(close) {
  const ref = useRef(close);
  useEffect(function () { ref.current = close; });
  useEffect(function () {
    if (typeof window === "undefined") return undefined;
    const on = function () { ref.current(); };
    window.addEventListener(EVENT, on);
    return function () { window.removeEventListener(EVENT, on); };
  }, []);
}
