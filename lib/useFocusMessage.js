// OPEN A CHAT AT ONE MESSAGE (owner 2026-12-02): a search result in Messages opens its chat scrolled to that
// message, outlined (MessageRow's `focused`). A chat loads its newest page first, so when the message is not on
// screen yet this asks for older pages, one at a time, until it is -- or until the history runs out (20 pages at
// most). Each MessageRow carries data-msg-id (its database id), which is how the message is found.
import { useEffect, useRef } from "react";

export function useFocusMessage(focusId, count, more, paging, loadMore) {
  const tries = useRef(0);
  useEffect(function () { tries.current = 0; }, [focusId]);
  useEffect(function () {
    if (focusId == null || typeof document === "undefined") return undefined;
    const sel = '[data-msg-id="' + String(focusId).replace(/["\\]/g, "") + '"]';
    const el = document.querySelector(sel);
    if (el) {
      // after App's own scroll-to-newest has run for this render
      const t = setTimeout(function () { const e = document.querySelector(sel); if (e) e.scrollIntoView({ block: "center" }); }, 250);
      return function () { clearTimeout(t); };
    }
    if (more !== false && !paging && tries.current < 20 && loadMore) { tries.current += 1; loadMore(); }
    return undefined;
  }, [focusId, count, more, paging]); // eslint-disable-line react-hooks/exhaustive-deps -- loadMore is a new function every App render; the page count is what moves this on
}
