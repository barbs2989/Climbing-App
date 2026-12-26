// Closing a page puts you back on the page you were on (owner's note, 2026-12-23: "After you x out of
// vouching for someone it automatically goes to my profile page ... it should go back to the page you
// were already on").
//
// The popups are App state, one flag each, and many could not be stacked: Past crews (z 9500) would cover
// the sheet it opens, a trip report (9900) the profile. So a control inside one CLOSED it and opened the
// next, and nothing remembered the first: the ✕ on the second landed on whatever tab was underneath. Ten
// screens did it, each by hand, so the memory lives here once instead of in every handler.
//
//   * A SWAP is a render in which one popup closed and another opened, with the climber still in the same
//     place (`where`). The closed one is the way back from the opened one.
//   * When the opened one then closes with nothing opening in its stead, the one before it reopens.
//   * Any move -- another tab, climb, chat, crew, account -- forgets the trail. A stale popup must never
//     jump up over a screen the climber went to on purpose.
//   * snapshot() / reopen() carry the same memory across a move that has a Back of its own: a climb or a
//     chat opened FROM a popup, whose ← Back returns to the tab, and now to the popup too.
//
// `pages` are the popups worth coming back to: { value, set, rev?, ok? }. value is falsy when closed. `ok`
// refuses to reopen one (a climber you have just blocked); a changed `rev` says the copy we hold is out of
// date (a trip report whose log was edited). `covers` are the others -- forms, pickers, sign-in -- which are
// never reopened themselves; a cover that swaps to another cover hands its way back on.

import { useEffect, useLayoutEffect, useRef, useState } from "react";

// The layout effect puts the page back before the browser paints, so the screen underneath never flashes.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
const MAX = 12;

const idOf = function (v) {
  if (!v) return null;
  return typeof v === "object" ? "o:" + (v.id != null ? v.id : "") : "v:" + String(v);
};

/**
 * What one render means for the trail. Pure, so scripts/check-page-trail.mjs can walk it.
 * @returns {{ stack: any[], reopen: any[] }}
 */
export function stepTrail({ prev, now, stack, incoming, isPage, canReopen }) {
  if (!prev) return { stack: stack, reopen: [] };
  if (prev.where !== now.where) return { stack: incoming || [], reopen: [] };
  const names = Object.keys(now.ids);
  const changed = function (n) { return prev.ids[n] !== now.ids[n]; };
  const opened = names.filter(function (n) { return now.ids[n] && changed(n); });
  const closed = names.filter(function (n) { return prev.ids[n] && changed(n); });
  if (!closed.length) return { stack: stack, reopen: [] };
  const st = stack.slice();
  const topClosed = function () { const t = st[st.length - 1]; return !!t && now.ids[t.child] !== t.id; };
  if (opened.length) {
    const child = opened[opened.length - 1];
    let back = closed.filter(isPage).map(function (n) { return { name: n, value: prev.values[n], rev: prev.revs[n] }; });
    // The popup that closed was itself reached from another. A page keeps its own entry underneath; a cover
    // is not coming back, so its way back becomes this one's.
    if (topClosed() && !(isPage(st[st.length - 1].child) && closed.indexOf(st[st.length - 1].child) >= 0)) back = back.concat(st.pop().back);
    if (back.length) st.push({ child: child, id: now.ids[child], back: back });
    return { stack: st.slice(-MAX), reopen: [] };
  }
  while (topClosed()) {
    const ok = st.pop().back.filter(canReopen);
    if (ok.length) return { stack: st, reopen: ok };
  }
  return { stack: st, reopen: [] };
}

/** What a page's stored copy was made from: `rev` itself, or `rev(value)` when it is a function. */
export function revOf(p, v) { return typeof p.rev === "function" ? (v ? p.rev(v) : undefined) : p.rev; }
/** May the saved entry `b` ({ name, value, rev }) be put back? Its page still exists, its copy is not out of date, and `ok` agrees. */
export function canReopenPage(pages, b) {
  const p = pages[b.name];
  return !!p && b.rev === revOf(p, b.value) && (!p.ok || p.ok(b.value));
}

/**
 * @param {{ pages: Record<string, { value: any, set: (v: any) => void, rev?: any | ((v: any) => any), ok?: (v: any) => boolean }>, covers: Record<string, any>, where: string }} p
 */
export function usePageTrail({ pages, covers, where }) {
  const [epoch, setEpoch] = useState(0);
  const stack = useRef(/** @type {any[]} */ ([]));
  const incoming = useRef(/** @type {any[] | null} */ (null));
  const prev = useRef(/** @type {any} */ (null));

  const now = { where: where + "|" + epoch, ids: {}, values: {}, revs: {} };
  Object.keys(covers).forEach(function (n) { now.ids[n] = idOf(covers[n]); });
  // A page's `rev` is what its stored copy was made from. It is worked out from the VALUE (a function of it), because
  // it is compared when the page is CLOSED: read off the open page, it was undefined by then and never matched, so a
  // trip report was not reopened after the profile opened from it was closed.
  Object.keys(pages).forEach(function (n) { now.ids[n] = idOf(pages[n].value); now.values[n] = pages[n].value; now.revs[n] = revOf(pages[n], pages[n].value); });
  const canReopen = function (b) { return canReopenPage(pages, b); };

  useBeforePaint(function () {
    const r = stepTrail({ prev: prev.current, now: now, stack: stack.current, incoming: incoming.current, isPage: function (n) { return !!pages[n]; }, canReopen: canReopen });
    if (prev.current && prev.current.where !== now.where) incoming.current = null;
    prev.current = now;
    stack.current = r.stack;
    r.reopen.forEach(function (b) { pages[b.name].set(b.value); });
  });

  return {
    /** The popups open in THIS render, and their own way back; null when none is open. */
    snapshot: function () {
      const open = Object.keys(pages).filter(function (n) { return now.ids[n]; }).map(function (n) { return { name: n, value: now.values[n], rev: now.revs[n] }; });
      return open.length ? { open: open, stack: stack.current.slice() } : null;
    },
    /** Put a snapshot back, in the same handler as the move that returns to it. */
    reopen: function (snap) {
      if (!snap) return;
      const ok = snap.open.filter(function (b) { const p = pages[b.name]; return !!p && (!p.ok || p.ok(b.value)); });
      if (!ok.length) return;
      incoming.current = snap.stack;
      ok.forEach(function (b) { pages[b.name].set(b.value); });
    },
    /** The next change is a move to somewhere else, even if the tab stays the same (the desktop header). */
    forget: function () { incoming.current = null; setEpoch(function (n) { return n + 1; }); },
  };
}
