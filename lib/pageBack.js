// The top bar's Back on a phone (owner, 2026-11-18: "persist the back button on the top left so it's always
// visible even as you scroll down ... If there's already a back button on the screen, just have 1 and have
// it be on the top left. This is for app view only").
//
// No screen is rewired. Whatever screen is in the main column keeps its own ← Back and its own handler (a
// climb's route stack, a chat's way back to where it was opened, the area browser's crumbs); this finds that
// control (findPageBacks in lib/dialogA11y.js), marks it so the <style> rule in ClimbMatch.jsx hides it, and
// gives App its name so the sticky top bar draws one Back beside the Menu that taps it. Two stacked at the
// top (a screen's Back, and a step's Back inside it) are both hidden; the bar taps the innermost.
//
// It looks again on every DOM change in a MutationObserver callback, which runs before the browser paints,
// so the screen's own Back is hidden in the same frame it appears rather than flashing for a moment.
// The website does the same since 2026-12-24 (owner: "i don't want it in the route header as it moves the text too
// low"): its one Back sits in the fixed tab strip, left of Home (wideStripBack in lib/wideLayout.js). A website PAGE
// (_pageView: Help, Settings...) replaces #appscroll, so nothing is found there and it keeps its own Back.

import { useEffect, useRef, useState } from "react";
import { findPageBacks, PAGE_BACK_ATTR } from "./dialogA11y.js";

// THE SCREEN'S NAME, for the same bar (owner, 2026-12-25: "settings page has the text on the top left with the
// orange dot. Can we add that to every page possible? Put it right of the back button if there is a back button").
// A tab screen already states its name in a visually hidden <h1 data-cm-quiet-title> (ScreenHero quiet); the bar
// prints that, or the shorter `data-cm-bar-title` beside it when the screen gives one. A screen with no such
// heading puts data-cm-bar-title on any element of its own. The first one in the column that is not inside a
// popup wins. A route page and an area page are not asked: their bar already names the place (_rtHead).
export const BAR_TITLE_ATTR = "data-cm-bar-title";
export function findPageTitle() {
  if (typeof document === "undefined") return null;
  const main = document.getElementById("appscroll");
  if (!main) return null;
  const els = main.querySelectorAll("[" + BAR_TITLE_ATTR + "], h1[data-cm-quiet-title]");
  for (let i = 0; i < els.length; i++) {
    const el = els[i];
    if (el.closest('[aria-hidden="true"], [inert], [role="dialog"]')) continue;
    const s = (el.getAttribute(BAR_TITLE_ATTR) || el.textContent || "").replace(/^[✓✔]\s*/, "").replace(/\s+/g, " ").trim();
    if (s) return s;
  }
  return null;
}

const nameOf = function (b) {
  const s = (b.getAttribute("aria-label") || b.textContent || "").replace(/^←\s*/, "").replace(/\s+/g, " ").trim();
  return s || "Back";
};

/** @returns {{ label: string | null, title: string | null, go: () => void }} label is null when the screen has no Back of its own; title is null when it states no name. */
export function usePageBack(enabled) {
  const [label, setLabel] = useState(/** @type {string | null} */ (null));
  const [title, setTitle] = useState(/** @type {string | null} */ (null));
  const held = useRef(/** @type {Element[]} */ ([]));

  useEffect(function () {
    if (!enabled || typeof document === "undefined" || typeof MutationObserver === "undefined") return undefined;
    const scan = function () {
      const now = findPageBacks();
      held.current.forEach(function (el) { if (now.indexOf(el) < 0) el.removeAttribute(PAGE_BACK_ATTR); });
      now.forEach(function (el) { if (!el.hasAttribute(PAGE_BACK_ATTR)) el.setAttribute(PAGE_BACK_ATTR, ""); });
      held.current = now;
      const b = now.length ? now[now.length - 1] : null;
      const next = b ? nameOf(b) : null;
      setLabel(function (cur) { return cur === next ? cur : next; });
      const t = findPageTitle();
      setTitle(function (cur) { return cur === t ? cur : t; });
    };
    // Attributes are not watched: marking the control is an attribute change, and would wake this again.
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    scan();
    return function () {
      mo.disconnect();
      held.current.forEach(function (el) { el.removeAttribute(PAGE_BACK_ATTR); });
      held.current = [];
      setLabel(null);
      setTitle(null);
    };
  }, [enabled]);

  const go = function () {
    const b = held.current[held.current.length - 1];
    if (b && b.isConnected && b instanceof HTMLElement) b.click();
  };
  return { label: label, title: title, go: go };
}
