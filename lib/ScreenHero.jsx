import { useLayoutEffect, useRef, useState } from "react";
import { FONT_DISPLAY } from "./fonts.js";
import { useWideScreen } from "./wideLayout.js";
// THE HEADLINE BOX at the top of a screen. Every main tab used to hand-inline its own copy, each
// titled for the TAB ("Logbook") while the sub-view under it changed -- so Logbook › Completed drew
// a SECOND box ("✓ My Ascents") mid-screen, and Climbs › Florida stacked Florida's box under a
// generic "Climbs" one. The rule now: ONE box per screen, at the top, titled for what you are
// looking at. A screen whose sub-view changes passes a different title; it does not add a box.
//
// It lives in lib/ rather than ClimbMatchCore.jsx so DbAreaBrowser, which does not import core,
// draws the same box (it used to keep its own copies of these two colours).
// The sign-in screen's look (#2687) carried into every header: a warm glow from the top centre (blue before the 2026-11-23 palette)
// fading into the page background (#12110f is C.bg, written out because DbAreaBrowser does not
// import core), and a soft shadow under the box. Was a flat 160deg navy gradient.
// THE CONTOUR TEXTURE (owner, 2026-11-23: "i liked the topo look"). public/topo.svg is one set of
// contour rings, every fifth an index line in the brand orange, as on a topo map. It is DECORATION
// and describes no real place ("its just for visual"), so it may sit behind any header; it is a
// background layer only, never inside a map or a chart. Drawn 830px wide (1.6x its
// natural 520px; owner, 2026-11-23: "i would like the top on desktop to be larger", then the app too)
// from the box's top-right corner, at ONE size everywhere, the splash and sign-in screen included,
// so the hand-over between them does not jump. A fixed width, never a size tied to the box: stretched
// to the box height it ran orange lines through body text. The index line is 16% orange, not the 27%
// it was drawn at (owner approved, 2026-12-16): text DOES sit over it in a header's right half, and at 27%
// a contour crossing a glyph on the glow's warmest spot (#2a1a12) left C.textMuted at 3.69:1, C.blue
// 4.11, C.brand 4.21, C.green 4.31; at 16% the lowest is textMuted at 4.67, every one AA. Regenerate
// it with scripts/oneoff/gen-topo.mjs. The base path is read the way lib/offline.js reads it, so a
// guard that loads this file under Node (no import.meta.env) still gets a string.
const BASE = (() => { try { return (import.meta.env && import.meta.env.BASE_URL) || "/"; } catch (e) { return "/"; } })();
export const TOPO = 'url("' + BASE + 'topo.svg") right top / 830px auto no-repeat';
export const HERO_BG = TOPO + ", radial-gradient(130% 120% at 50% 0%, #2a1a12 0%, #12110f 78%)";
// Home's banner wears the sign-in screen's own background, unchanged: Home is the screen you land
// on from it, so the hand-over keeps the same light.
export const HOME_GLOW = TOPO + ", radial-gradient(120% 100% at 50% 0%, #2a1a12 0%, #12110f 70%)";
// ONE TOPO ACROSS HOME'S HEADER ON A PHONE (owner 2026-12-16: "the good morning nate top header topo image need to
// share the same topo image, there's 2 seperate ones"). The top bar (search, bell, menu) sits OUTSIDE #appscroll and
// the greeting INSIDE it, so each painted its own HOME_GLOW: the contour rings started again at the greeting's corner
// and the glow lit up twice. Now the greeting paints the SAME picture shifted by where the bar sits (useSharedHomeGlow
// measures it), and the bar's glow is stretched over both boxes through --cm-home-glow-h, so the two read as one
// image. Until the measure lands (or with no bar, the website) each falls back to HOME_GLOW's own look.
const HOME_RADIAL = "radial-gradient(120% 100% at 50% 0%, #2a1a12 0%, #12110f 70%)";
export const HOME_BAR_GLOW = TOPO + ", " + HOME_RADIAL + " left top / 100% var(--cm-home-glow-h, 100%) no-repeat, #12110f";
/** @param {boolean} on @returns {[import("react").RefObject<HTMLDivElement>, string]} */
export function useSharedHomeGlow(on) {
  const ref = useRef(/** @type {HTMLDivElement | null} */ (null));
  const [bg, setBg] = useState(HOME_GLOW);
  useLayoutEffect(function () {
    const el = ref.current;
    const bar = on && typeof document !== "undefined" ? /** @type {HTMLElement | null} */ (document.querySelector("[data-cm-home-bar]")) : null;
    if (!el || !bar) { setBg(HOME_GLOW); return; }
    const measure = function () {
      const b = bar.getBoundingClientRect(), g = el.getBoundingClientRect();
      const sc = document.getElementById("appscroll");
      const dy = Math.round(g.top + (sc ? sc.scrollTop : 0) - b.top), left = Math.round(g.left - b.left), right = Math.round(b.right - g.right);
      const h = dy + Math.round(g.height);
      bar.style.setProperty("--cm-home-glow-h", h + "px");
      setBg('url("' + BASE + 'topo.svg") right ' + (-right) + "px top " + (-dy) + "px / 830px auto no-repeat, " + HOME_RADIAL + " left " + (-left) + "px top " + (-dy) + "px / " + Math.round(b.width) + "px " + h + "px no-repeat, #12110f");
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro) { ro.observe(el); ro.observe(bar); }
    return function () { if (ro) ro.disconnect(); bar.style.removeProperty("--cm-home-glow-h"); };
  }, [on]);
  return [ref, bg];
}
export const HERO_SHEEN = "inset 0 1px 0 rgba(255,255,255,0.07), 0 10px 26px -14px rgba(255,138,61,0.4)";

// `right` sits beside the title (a Save button); `children` run under the line (a count, a button).
// `quiet` (owner, 2026-10-25): the five top tabs (Climbs, Partners, Crew, Logbook, Ranks) lost the
// boxed headline -- the title sits in the sub-tab bar below it already, and the box took a third of a
// phone screen. Quiet keeps the title as a visually hidden <h1> (screen readers still get the screen's
// name), and keeps the one-line caption as plain muted text, with `right` beside it. Nothing else changes.
// On the desktop website the same <h1> is DRAWN (owner 2026-11-04): lib/wideLayout.js's wideCss
// un-hides `data-cm-quiet-title`, so a website page opens on its name while the phone is unchanged.
const SR_ONLY = { position: "absolute", width: 1, height: 1, padding: 0, margin: -1, overflow: "hidden", clip: "rect(0,0,0,0)", whiteSpace: "nowrap", border: 0 };
/** @param {{ C: Record<string, string>, title?: import("react").ReactNode, sub?: import("react").ReactNode, right?: import("react").ReactNode, children?: import("react").ReactNode, mb?: number, quiet?: boolean, bleed?: boolean, under?: boolean, bar?: string }} props */
// `bleed` (owner, 2026-12-02 restyle): the header runs to the screen's edges instead of floating as a
// bordered card. For a host whose page has the usual 16px padding; the caller passes it on a phone only. It is pulled
// up over that padding too, so the contour lines start at the top bar's line (owner, 2026-12-26: "on area pages of
// climbs it doesn't go to the top"); `under` says something is drawn above it, so it stays below that instead.
// `bar` (owner, 2026-12-25): the SHORT name the phone's top bar prints beside Back, with the orange knot, when the
// full title is too long for it ("Find" for "Find a crew or a partner"). Without it the bar prints the title itself.
// lib/pageBack.js reads it.
export function ScreenHero({ C, title, sub, right, children, mb = 14, quiet = false, bleed = false, under = false, bar }) {
  if (quiet) return (
    <div style={{ position: "relative", marginBottom: mb }}>
      <h1 data-cm-quiet-title="" data-cm-bar-title={bar || undefined} style={SR_ONLY}>{title}</h1>
      {sub || right ? (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: C.textMuted, lineHeight: 1.5 }}>{sub || null}</div>
          {right || null}
        </div>
      ) : null}
      {children || null}
    </div>
  );
  return (
    <div style={bleed ? { background: HERO_BG, margin: (under ? "0" : "-16px") + " -16px " + mb + "px", padding: "16px 16px", borderBottom: "1px solid " + C.border } : { background: HERO_BG, boxShadow: HERO_SHEEN, borderRadius: 12, padding: 16, marginBottom: mb, border: "1px solid " + C.border }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        <h1 style={{ flex: 1, minWidth: 0, margin: 0, fontFamily: FONT_DISPLAY, fontSize: 30, fontWeight: 700, letterSpacing: 0, lineHeight: 1.12, color: C.text, overflowWrap: "anywhere" }}>{title}</h1>
        {right || null}
      </div>
      {sub ? <div style={{ fontSize: 13, color: C.textMuted, lineHeight: 1.5, marginTop: 4 }}>{sub}</div> : null}
      {children || null}
    </div>
  );
}

// THE PATH HEADER over an area's Route finder, Objectives and Map (DbAreaBrowser): a boxed card on the website, and on a
// phone a band from the top bar's line to both edges, as the area page's own header is (owner, 2026-12-26). It owns the
// LOOK only: what is inside, the Back above all, is drawn at every width (check:back-button).
/** @param {{ C: Record<string, string>, under?: boolean, children?: import("react").ReactNode }} props */
export function HeroPathBar({ C, under = false, children }) {
  const wide = useWideScreen();
  return (
    <div style={{ position: "sticky", top: 0, zIndex: 30, background: C.bg, paddingBottom: 12, margin: wide ? "0 0 2px" : (under ? "0" : "-16px") + " -16px 2px" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "stretch", gap: 12, background: HERO_BG, padding: "12px 16px", ...(wide ? { boxShadow: HERO_SHEEN, border: "1px solid " + C.border, borderRadius: 12 } : { borderBottom: "1px solid " + C.border }) }}>{children}</div>
    </div>
  );
}
