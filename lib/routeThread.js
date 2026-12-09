/* ONE DISCUSSION PER ROUTE (owner, 2026-12-02: "discussion section for the whole app and being better").
   A route used to carry five threads, one under each of Overview, Plan, Find, Safety and Reports
   (targets "<id>", "<id>__planner", "<id>__partners", "<id>__safety", "<id>__conditions"). Five threads
   split a small audience five ways, so a question asked on Safety went unseen by everyone reading
   Overview. There is now ONE, at the foot of Overview; every other tab links to it.

   Nothing stored moves: the four old targets are READ into the one thread (`ROUTE_THREAD_LEGACY`), so a
   comment written on the Plan tab last month is still there; a new comment goes to "<id>". */
export const ROUTE_THREAD_LEGACY = ["__planner", "__partners", "__safety", "__conditions"];

/** The old per-tab targets a route's one thread also reads. */
export function routeThreadExtraTargets(routeId) {
  return ROUTE_THREAD_LEGACY.map(function (s) { return routeId + s; });
}

/** Every target id the route's one thread reads, its own first. */
export function routeThreadTargets(routeId) {
  return [routeId].concat(routeThreadExtraTargets(routeId));
}

/* The count the links on the other tabs print. It is the SAME rule `Comments` uses for "Discussion (N)",
   so the link and the heading it leads to never disagree: top-level comments not written by a climber
   you blocked, and a deleted one only while a reply under it is still drawn. */
export function routeThreadCount(comments, routeId, blockedIds) {
  if (!routeId || !comments || !comments.length) return 0;
  const ids = routeThreadTargets(routeId);
  const blocked = (blockedIds || []).map(String);
  const isBlocked = function (c) { return c.userId != null && blocked.indexOf(String(c.userId)) >= 0; };
  return comments.filter(function (c) {
    if (c.parentId || ids.indexOf(c.targetId) < 0 || isBlocked(c)) return false;
    if (!c.deleted) return true;
    return comments.some(function (r) { return r.parentId === c.id && !r.deleted && !isBlocked(r); });
  }).length;
}

/* Bring an element into view once it exists: the thread is drawn only after the tab switch renders, and
   Overview's sections can arrive a frame or two later. Gives up quietly after ~1.5s. The heading must land BELOW the
   bars pinned to the top (the app bar, and the route's sub-tab row, which is position:fixed on the website), or the
   climber arrives at a composer with no heading: measured, not a constant, because those bars differ by layout. */
function topBarsBottom() {
  let bottom = 0;
  const vh = window.innerHeight;
  document.querySelectorAll("body *").forEach(function (n) {
    const p = getComputedStyle(n).position;
    if (p !== "fixed" && p !== "sticky") return;
    const r = n.getBoundingClientRect();
    if (r.height > 0 && r.top < vh / 4 && r.bottom < vh / 3 && r.width > 200 && r.bottom > bottom) bottom = r.bottom;
  });
  return Math.round(bottom);
}
export function scrollToWhenReady(id, tries) {
  const left = tries == null ? 90 : tries;
  const el = typeof document !== "undefined" ? document.getElementById(id) : null;
  if (el && el.scrollIntoView) {
    /* JUMP, then SETTLE (live walk 2026-12-09: the Discussion link on Plan opened Overview with the thread 6,400px down,
       the page at its top). A smooth glide is cancelled by the next scroll, and the route page itself scrolls to its top
       when the tab changes (RouteDetail's [tab] effect), while Overview's sections are still arriving and pushing the
       thread down. So: jump, then re-check for ~3s and jump again while the heading is not just under the pinned bars,
       until it has held still three times -- the crew card's lesson (ClimbMatch.jsx, "no glide"). A climber who scrolls
       or touches the page in that time takes over: the settling stops. */
    const go = function () { el.style.scrollMarginTop = (topBarsBottom() + 8) + "px"; el.scrollIntoView({ block: "start" }); };
    let stopped = false, n = 0, still = 0;
    const stop = function () { stopped = true; };
    const opts = { once: true, passive: true };
    ["wheel", "touchstart", "keydown"].forEach(function (ev) { window.addEventListener(ev, stop, opts); });
    go();
    const settle = function () {
      if (stopped) return;
      const off = el.getBoundingClientRect().top - (topBarsBottom() + 8);
      if (Math.abs(off) > 6) { still = 0; go(); } else still++;
      if (still < 3 && ++n < 25) setTimeout(settle, 120);
      else ["wheel", "touchstart", "keydown"].forEach(function (ev) { window.removeEventListener(ev, stop); });
    };
    setTimeout(settle, 120);
    return;
  }
  if (left > 0 && typeof requestAnimationFrame !== "undefined") requestAnimationFrame(function () { scrollToWhenReady(id, left - 1); });
}
