#!/usr/bin/env node
// probe:mobile-fit (hand-run, or on a CI runner) — owner note 2026-12-17: "Audit every page (Home,
// Climbs, Partners, Crews, Groups, Logbook, Ranks, Profile) for mobile responsiveness. Fix any text
// that overflows, buttons that are hard to tap with a thumb, or spacing that looks uneven."
//
// check:overflow already answers "does anything widen the PAGE"; check:axe's target-size answers
// WCAG's 24px floor. Neither sees the three things this note names on a phone:
//   CUT      text cut off INSIDE its own box: an ellipsis / overflow:hidden box narrower than its
//            text, or text running past the edge of an ancestor that clips it;
//   OVERLAP  two different pieces of text drawn on top of each other (a nowrap row squeezed);
//   TAP      a control a finger reaches over less than 44px in a direction (Apple 44pt, Material
//            48dp), counting lib/tapSlop.js's forwarding — the same walk probe-tap-targets.mjs does;
//   INSET    a full-width card whose left and right insets differ, or whose inset is not the one
//            its sibling cards use (the "uneven spacing" a phone shows most);
//   GAPS     a vertical stack of like siblings whose gaps differ by 6px or more.
// It walks the eight NAV screens and the segmented sub-views at the top of each (aria-pressed
// button groups), at 390, 360 and 320px, and screenshots each screen page by page at 390 and 360.
//
//   OUT=dir node scripts/oneoff/probe-mobile-fit.mjs [--widths 390,360,320] [--anyway]
import net from "node:net";
import fs from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { settledText } from "../lib/render-settle.mjs";
import { MENU_SCREENS, openFromMenu, tapMenuItem } from "../lib/menu-screens.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { createFixture, sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { durableFixture, durableCredsPresent } from "../lib/durable-fixture.mjs";

if (!process.env.CI) assertQuietBox("probe-mobile-fit.mjs");
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const argv = process.argv.slice(2);
const WIDTHS = (argv.includes("--widths") ? argv[argv.indexOf("--widths") + 1] : "390,360,320").split(",").map(Number);
const SHOT_WIDTHS = new Set([390, 360]);
const OUT = process.env.OUT || "mobile-fit";
fs.mkdirSync(OUT + "/shots", { recursive: true });
// --fixture: walk as a POPULATED account (check:signed-in's per-run pair: a crew, a group, logged
// climbs, an objective, a list, a friend), created with the service key and removed afterwards.
// Without it the walk is the auto-login account, whose every list is empty.
const FIXTURE = argv.includes("--fixture");
const ONLY = argv.includes("--only") ? argv[argv.indexOf("--only") + 1].split(",") : null;

const APP = fs.readFileSync(ROOT + "ClimbMatch.jsx", "utf8");
const NAV = APP.match(/const NAV=\[(.*?)\];/);
if (!NAV) { console.error("probe:mobile-fit: could not read NAV"); process.exit(1); }
const TABS = [...NAV[1].matchAll(/label:"([^"]+)"/g)].map((m) => m[1]).filter((t) => !ONLY || ONLY.includes(t));

const servers = [];
process.on("exit", () => { for (const s of servers) { try { process.kill(-s.pid, "SIGTERM"); } catch { /* gone */ } } });
process.on("SIGINT", () => process.exit(130));
const claimPort = async (start) => {
  for (let p = start; p < start + 40; p++) {
    const free = await new Promise((res) => { const s = net.createServer(); s.once("error", () => res(false)); s.once("listening", () => s.close(() => res(true))); s.listen(p, "127.0.0.1"); });
    if (free) return p;
  }
  return null;
};
async function startServer() {
  const port = await claimPort(5560);
  const base = `http://127.0.0.1:${port}/Climbing-App/`;
  const srv = spawn(NPX, [...NPX_PRE, "vite", "--config", "scripts/overlay-scroll.config.mjs", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"], detached: true, env: { ...process.env, VITE_DEMO_AUTOLOGIN: FIXTURE ? "false" : "true" } });
  servers.push(srv);
  let died = false; srv.on("exit", () => { died = true; });
  for (let i = 0; i < 360 && !died; i++) { try { if ((await fetch(base)).ok) { await fetch(base + "ClimbMatch.jsx").catch(() => {}); return base; } } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); }
  console.error("probe:mobile-fit: dev server never came up"); process.exit(1);
}

// ── the measurement, run inside the page ─────────────────────────────────────────────────────────
function measure() {
  const SEL = 'a[href], button, [role="button"], [role="tab"], [role="link"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"], [role="option"], input[type="checkbox"], input[type="radio"], select, summary';
  const vw = innerWidth;
  const dialogs = [...document.querySelectorAll('[role="dialog"]')].filter((d) => d.getBoundingClientRect().height > 100);
  const main = dialogs[dialogs.length - 1] || document.querySelector('#appscroll') || document.body;
  const vis = (el) => { const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  // A screen-reader-only heading (1px box, clipped) is not on screen: its text is not "cut".
  const srOnly = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if ((e.clientWidth <= 1 && e.clientHeight <= 1 && /hidden|clip/.test(cs.overflow)) || (cs.clip && cs.clip !== "auto") || (cs.clipPath && /inset\(50%\)/.test(cs.clipPath))) return true; } return false; };
  // aria-hidden hides a thing from a SCREEN READER, not from the eye: drawn text is measured either way (the
  // Ranks ridge is aria-hidden and its labels were cut). Only the tap walk below skips aria-hidden controls.
  const hidden = (el) => !vis(el) || srOnly(el);
  const name = (el) => (el.getAttribute("aria-label") || el.innerText || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 70);
  const path = (el) => { const p = []; let e = el; for (let i = 0; e && e !== document.body && i < 4; i++, e = e.parentElement) { const lab = e.getAttribute && (e.getAttribute("aria-label") || e.getAttribute("data-kind") || e.id); p.unshift(e.tagName.toLowerCase() + (lab ? `[${String(lab).slice(0, 24)}]` : "")); } return p.join(">"); };
  const inScroller = (el) => { for (let e = el.parentElement; e && e !== document.documentElement; e = e.parentElement) { const ox = e.style && e.style.overflowX; const o = e.style && e.style.overflow; if (/auto|scroll/.test(ox || "") || /auto|scroll/.test(o || "")) { if (e.scrollWidth > e.clientWidth + 1) return true; } } return false; };
  const out = { cut: [], clamp: [], overlap: [], tap: [], inset: [], gaps: [] };

  // Leaf text: each element that owns a non-empty text node directly.
  const leaves = [];
  for (const el of main.querySelectorAll("*")) {
    if (el.closest("svg") || hidden(el)) continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own.length) continue;
    const rects = [];
    for (const n of own) { const rg = document.createRange(); rg.selectNodeContents(n); for (const r of rg.getClientRects()) if (r.width > 1 && r.height > 1) rects.push(r); }
    // What is DRAWN of each rect: a folded section or a clamped paragraph still reports the glyph boxes it hides.
    const clips = [];
    for (let a = el; a && a !== document.documentElement; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.overflowX !== "visible" || cs.overflowY !== "visible") clips.push(a.getBoundingClientRect()); }
    const shown = rects.map((r) => { let L = r.left, T = r.top, R = r.right, B = r.bottom; for (const c of clips) { L = Math.max(L, c.left); T = Math.max(T, c.top); R = Math.min(R, c.right); B = Math.min(B, c.bottom); } return { left: L, top: T, right: R, bottom: B, width: R - L, height: B - T }; }).filter((r) => r.width > 1 && r.height > 1);
    if (rects.length) leaves.push({ el, rects, shown });
  }
  // CUT: the element itself is narrower than its text and hides the rest.
  for (const { el, rects } of leaves) {
    const cs = getComputedStyle(el);
    const clipsX = /hidden|clip/.test(cs.overflowX) || cs.textOverflow === "ellipsis";
    if (clipsX && el.scrollWidth > el.clientWidth + 1 && !inScroller(el)) out.cut.push({ how: cs.textOverflow === "ellipsis" ? "ellipsis" : "hidden", t: name(el), w: el.clientWidth, need: el.scrollWidth, at: path(el) });
    if (cs.webkitLineClamp && cs.webkitLineClamp !== "none" && el.scrollHeight > el.clientHeight + 2) out.clamp.push({ lines: cs.webkitLineClamp, t: name(el), at: path(el) });
    // Text running past an ancestor that clips it (not the viewport page-lock, not a scroller).
    for (let a = el.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
      const acs = getComputedStyle(a);
      if (!/hidden|clip/.test(acs.overflowX) && !/hidden|clip/.test(acs.overflowY)) continue;
      if (/auto|scroll/.test(a.style.overflowX || "") || /auto|scroll/.test(a.style.overflow || "")) break;
      const ar = a.getBoundingClientRect();
      const past = rects.some((r) => (/hidden|clip/.test(acs.overflowX) && (r.right > ar.right + 1 || r.left < ar.left - 1)) || (/hidden|clip/.test(acs.overflowY) && (r.bottom > ar.bottom + 1 && r.top < ar.bottom)));
      if (past && !inScroller(el) && a.id !== "appscroll") out.cut.push({ how: "past-clipping-ancestor", t: name(el), at: path(el), clipper: path(a) });
      break;
    }
    // Text past the right edge of the phone, wherever it is (page overflow's text-level twin).
    if (rects.some((r) => r.right > vw + 1) && !inScroller(el)) out.cut.push({ how: "past-viewport", t: name(el), right: Math.round(Math.max(...rects.map((r) => r.right))), at: path(el) });
  }
  // A <select> shows its chosen option in a box it does not grow for (index.html forces 16px).
  const cv = document.createElement("canvas").getContext("2d");
  for (const sel of main.querySelectorAll("select")) {
    if (hidden(sel)) continue;
    const o = sel.options[sel.selectedIndex]; if (!o) continue;
    const cs = getComputedStyle(sel); cv.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    const need = cv.measureText(o.text).width, room = sel.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); // index.html's padding-right already holds the chevron
    if (need > room + 1) out.cut.push({ how: "select", t: o.text.slice(0, 60), w: Math.round(room), need: Math.round(need), at: path(sel) });
  }
  // OVERLAP: two different text leaves whose glyph boxes intersect.
  const flat = [];
  leaves.forEach((l, i) => l.shown.forEach((r) => flat.push({ i, r })));
  flat.sort((a, b) => a.r.top - b.r.top);
  const seenPair = new Set();
  for (let a = 0; a < flat.length; a++) for (let b = a + 1; b < flat.length && flat[b].r.top < flat[a].r.bottom; b++) {
    const A = flat[a], B = flat[b]; if (A.i === B.i) continue;
    const ea = leaves[A.i].el, eb = leaves[B.i].el; if (ea.contains(eb) || eb.contains(ea)) continue;
    const ix = Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left), iy = Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top);
    if (ix > 2 && iy > 3) {
      // A clipped copy (one hidden behind a scroller or a stacking layer) is not visible text.
      const k = A.i + ":" + B.i; if (seenPair.has(k)) continue; seenPair.add(k);
      const cx = (Math.max(A.r.left, B.r.left) + Math.min(A.r.right, B.r.right)) / 2, cy = (Math.max(A.r.top, B.r.top) + Math.min(A.r.bottom, B.r.bottom)) / 2;
      if (cy < 0 || cy > innerHeight) { out.overlap.push({ a: name(ea), b: name(eb), ix: Math.round(ix), iy: Math.round(iy), at: path(ea), offscreen: true }); continue; }
      out.overlap.push({ a: name(ea), b: name(eb), ix: Math.round(ix), iy: Math.round(iy), at: path(ea), x: Math.round(cx), y: Math.round(cy) });
    }
  }
  // INSET: full-width boxes (painted background or border, >= 70% of the phone wide) and their insets.
  const cards = [];
  for (const el of main.querySelectorAll("div,section,article,button,a,form,ul,li")) {
    if (hidden(el)) continue;
    const r = el.getBoundingClientRect(); if (r.width < vw * 0.7 || r.width >= vw - 1 || r.height < 24) continue;
    const cs = getComputedStyle(el);
    const painted = (cs.backgroundColor && cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent") || parseFloat(cs.borderLeftWidth) > 0 || parseFloat(cs.borderTopWidth) > 0;
    if (!painted || inScroller(el) || cs.position === "fixed") continue;
    cards.push({ el, l: Math.round(r.left), rr: Math.round(vw - r.right), t: name(el).slice(0, 40), at: path(el) });
  }
  const top = cards.filter((c) => !cards.some((o) => o !== c && o.el.contains(c.el)));
  const modeOf = (xs) => { const m = new Map(); xs.forEach((x) => m.set(x, (m.get(x) || 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const modeL = modeOf(top.map((c) => c.l));
  for (const c of top) {
    if (Math.abs(c.l - c.rr) > 2) out.inset.push({ why: "asymmetric", l: c.l, r: c.rr, t: c.t, at: c.at });
    else if (modeL != null && Math.abs(c.l - modeL) > 2) out.inset.push({ why: "differs-from-siblings", l: c.l, r: c.rr, mode: modeL, t: c.t, at: c.at });
  }
  out.insetMode = modeL; out.cards = top.length;
  // GAPS: a vertical stack of >= 3 like siblings (same tag and same painted look) with uneven gaps.
  for (const p of main.querySelectorAll("*")) {
    const kids = [...p.children].filter((k) => !hidden(k) && getComputedStyle(k).position !== "absolute" && getComputedStyle(k).position !== "fixed");
    if (kids.length < 3) continue;
    const look = (k) => { const cs = getComputedStyle(k); return k.tagName + "|" + cs.backgroundColor + "|" + cs.borderTopWidth + "|" + cs.borderRadius; };
    const groups = new Map(); kids.forEach((k) => { const g = look(k); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(k); });
    for (const g of groups.values()) {
      if (g.length < 3) continue;
      // consecutive in the DOM, stacked vertically, each >= 20px tall
      const rs = g.map((k) => k.getBoundingClientRect());
      if (rs.some((r) => r.height < 20)) continue;
      let stacked = true; const gaps = [];
      for (let i = 1; i < g.length; i++) { if (g[i].previousElementSibling !== g[i - 1]) { stacked = false; break; } if (rs[i].top < rs[i - 1].bottom - 1 || Math.abs(rs[i].left - rs[i - 1].left) > 2) { stacked = false; break; } gaps.push(Math.round(rs[i].top - rs[i - 1].bottom)); }
      if (!stacked || gaps.length < 2) continue;
      const lo = Math.min(...gaps), hi = Math.max(...gaps);
      if (hi - lo >= 6) out.gaps.push({ gaps, t: name(g[0]).slice(0, 40), at: path(p) });
    }
  }
  // TAP: probe-tap-targets.mjs's reach walk, reported only where reach stays under 44px.
  const seen = new Set([...document.body.querySelectorAll(SEL)]);
  for (const el of seen) {
    if (el.closest('[aria-hidden="true"]') || el.disabled || srOnly(el)) continue;
    let r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    if (r.width >= 44 && r.height >= 44) continue;
    if (r.top < 60 || r.bottom > innerHeight - 90 || r.left < 0 || r.right > innerWidth) { el.scrollIntoView({ block: "center", inline: "nearest" }); r = el.getBoundingClientRect(); }
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) continue;
    { const h0 = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); if (!h0 || !(h0 === el || el.contains(h0) || h0.contains(el))) continue; } // covered by a dialog or a sticky bar: not reachable here
    const p = el.parentElement; const inline = cs.display === "inline" && !!p && (p.innerText || "").trim().length > (el.innerText || "").trim().length + 15;
    const slop = window.__slopTarget;
    const reaches = (x, y) => { const h = document.elementFromPoint(x, y); if (h && (h === el || el.contains(h))) return "me"; const s = slop && slop(x, y); if (s === el) return "me"; return s || (h && h.closest(SEL)) ? "shared" : "lost"; };
    const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    const walk = (dx, dy, need) => { let k = 1; for (; k <= need; k++) { const x = dx ? (dx < 0 ? r.left - k : r.right + k) : cx, y = dy ? (dy < 0 ? r.top - k : r.bottom + k) : cy; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return { got: k - 1, why: "edge" }; const w = reaches(x, y); if (w !== "me") return { got: k - 1, why: w }; } return { got: need, why: "ok" }; };
    const ex = Math.ceil(Math.max(0, (44 - r.width) / 2)), ey = Math.ceil(Math.max(0, (44 - r.height) / 2));
    const side = { up: walk(0, -1, ey), down: walk(0, 1, ey), left: walk(-1, 0, ex), right: walk(1, 0, ex) };
    const effW = Math.round(r.width) + side.left.got + side.right.got, effH = Math.round(r.height) + side.up.got + side.down.got;
    // The walk rounds: 42 counts as reaching 44 (probe-tap-targets' convention).
    if (effW >= 42 && effH >= 42) continue;
    const why = Object.entries(side).filter(([, v]) => v.why !== "ok").map(([k, v]) => k + ":" + v.why).join(" ");
    out.tap.push({ t: name(el), w: Math.round(r.width), h: Math.round(r.height), exactH: +r.height.toFixed(1), effW, effH, why, inline, fs: cs.fontSize, at: path(el) });
  }
  return out;
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
let fixture = null;
const results = []; const unreached = [];
let exitCode = 0;
try {
  // On a CI runner: the two standing test accounts, anon key only (scripts/lib/durable-fixture.mjs).
  // By hand: a pair made for this run with the service key and removed in the finally below.
  if (FIXTURE) { const durable = durableCredsPresent(); console.log(durable ? "signing in to the durable CI accounts..." : "creating fixture accounts..."); fixture = durable ? await durableFixture((m) => console.log(m)) : await createFixture((m) => console.log(m)); }
  const base = await startServer();
  async function load(page, qs) {
    await page.goto(base + qs, { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.waitForFunction(() => (document.body?.innerText || "").length > 120, null, { timeout: 60000 }).catch(() => {});
    await page.waitForFunction(() => window.__overlaysReady === true, null, { timeout: 30000 }).catch(() => {});
    await settledText(page, { timeout: 45000 }).catch(() => {});
  }
  const clickNamed = (page, label) => page.evaluate((t) => {
    const el = [...document.querySelectorAll('nav button, button, [role="button"], a')]
      .find((e) => [e.getAttribute("aria-label") || "", (e.textContent || "").trim()].some((s) => { s = s.trim(); return s === t || s.startsWith(t + " ") || new RegExp("^" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\d").test(s); }));
    if (!el) return false; el.click(); return true;
  }, label);
  // A control INSIDE the screen (not the bars), by the start of its visible text or name.
  const clickIn = (page, label, nth = 0) => page.evaluate(([t, n]) => {
    const root = document.querySelector('#appscroll') || document.body;
    const all = [...root.querySelectorAll('button, [role="button"], a')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
      .filter((e) => [e.getAttribute("aria-label") || "", (e.innerText || "").trim()].some((s) => s.trim() === t || s.trim().startsWith(t)));
    if (!all[n]) return false; all[n].click(); return true;
  }, [label, nth]);
  async function goTab(page, t) {
    await load(page, "?zt=today");
    if (t === "Home") return true;
    const ok = MENU_SCREENS[t] ? await openFromMenu(page, t) : await clickNamed(page, t);
    if (ok) await settledText(page, { timeout: 30000 }).catch(() => {});
    return ok;
  }
  // Segmented controls near the top of a screen: the siblings of a button that says it is the
  // selected one (aria-current / aria-pressed / aria-selected).
  const segments = (page) => page.evaluate(() => {
    const main = document.querySelector('#appscroll') || document.body;
    const groups = new Set();
    for (const b of main.querySelectorAll('button[aria-current="true"],button[aria-current="page"],button[aria-pressed="true"],button[aria-selected="true"]')) {
      const p = b.parentElement; if (!p) continue;
      const sibs = [...p.children].filter((k) => k.tagName === "BUTTON");
      if (sibs.length >= 2 && sibs.length <= 7 && p.getBoundingClientRect().top < 460) groups.add(p);
    }
    const out = [];
    [...groups].slice(0, 2).forEach((p) => [...p.children].filter((k) => k.tagName === "BUTTON" && !/true|page/.test(k.getAttribute("aria-current") || k.getAttribute("aria-pressed") || k.getAttribute("aria-selected") || "")).forEach((k) => out.push((k.getAttribute("aria-label") || k.innerText || "").trim().split("\n")[0].slice(0, 40))));
    return out;
  });
  // The pane that scrolls: the open dialog's, else whichever of #appscroll / the document moves.
  const scrollBy = (page, dy) => page.evaluate((d) => {
    const dl = [...document.querySelectorAll('[role="dialog"]')].filter((x) => x.getBoundingClientRect().height > 100).pop();
    const cands = [];
    if (dl) { cands.push(dl, ...dl.querySelectorAll("*")); } else { const m = document.querySelector('#appscroll'); if (m) cands.push(m); cands.push(document.scrollingElement); }
    let best = null, room = 8;
    for (const e of cands) { if (!e) continue; const r = e.scrollHeight - e.clientHeight; if (r > room && (e === document.scrollingElement || /auto|scroll/.test(getComputedStyle(e).overflowY))) { best = e; room = r; } }
    if (!best) return false;
    if (d === 0) { best.scrollTop = 0; return true; }
    const before = best.scrollTop; best.scrollTop += d; return best.scrollTop > before + 4;
  }, dy);
  async function shots(page, where, width) {
    if (!SHOT_WIDTHS.has(width)) return;
    const slug = where.replace(/[^a-z0-9]+/gi, "_");
    await page.evaluate(() => { for (const e of document.querySelectorAll("*")) if (e.scrollLeft) e.scrollLeft = 0; });
    await scrollBy(page, 0);
    for (let i = 0; i < 9; i++) {
      await page.waitForTimeout(350);
      await page.screenshot({ path: `${OUT}/shots/${width}_${slug}_${i}.png` });
      if (!(await scrollBy(page, 844 - 200))) break;
    }
    await scrollBy(page, 0);
  }
  async function scan(page, where, width) {
    try {
      await scrollBy(page, 0);
      const r = await page.evaluate(measure);
      results.push({ where, width, ...r });
      console.log(`  ${String(width).padEnd(4)} ${where.padEnd(40)} cut ${r.cut.length} overlap ${r.overlap.length} tap ${r.tap.length} inset ${r.inset.length} gaps ${r.gaps.length}`);
      await shots(page, where, width);
    } catch (e) { unreached.push(`${width}:${where} (${String(e.message).split("\n")[0]})`); }
  }
  const settle = async (page, ms = 600) => { await settledText(page, { timeout: 25000 }).catch(() => {}); await page.waitForTimeout(ms); };
  const SUBTABS = ["Overview", "Plan", "Conditions", "Reports", "Safety", "Find", "Photos"];

  for (const width of WIDTHS) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    page.setDefaultTimeout(30000);
    if (fixture) await page.addInitScript(({ key, value }) => { try { window.localStorage.setItem(key, value); } catch { /* private mode */ } }, { key: STORAGE_KEY, value: JSON.stringify(sessionForStorage(fixture.session)) });
    const step = async (where, how) => { try { if (!(await how())) { unreached.push(`${width}:${where}`); return false; } await settle(page); await scan(page, where, width); return true; } catch (e) { unreached.push(`${width}:${where} (${String(e.message).split("\n")[0]})`); return false; } };
    for (const t of TABS) {
      if (!(await step(t, () => goTab(page, t)))) continue;
      const segs = await segments(page);
      for (const lab of segs) await step(`${t} › ${lab}`, async () => (await goTab(page, t)) && (await page.waitForTimeout(500), await clickIn(page, lab)));
      if (t === "Climbs") {
        // A state, then an area page, then the page one level down (a crag or a peak).
        const pick = async () => page.evaluate(() => { const s = [...document.querySelectorAll("select")].find((x) => [...x.options].some((o) => o.text === "Washington")); if (!s) return false; const o = [...s.options].find((x) => x.text === "Washington"); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(s, o.value); s.dispatchEvent(new Event("change", { bubbles: true })); return true; });
        if (await step("Climbs › Washington", async () => (await goTab(page, "Climbs")) && pick())) {
          const rowIn = () => page.evaluate(() => { const root = document.querySelector('#appscroll') || document.body; const b = [...root.querySelectorAll("button, a, [role=button]")].find((e) => /\d\s*climbs?\b/.test(e.getAttribute("aria-label") || e.innerText || "") && !/Route finder|by type/i.test(e.getAttribute("aria-label") || e.innerText || "") && e.getBoundingClientRect().width > 200); if (!b) return false; b.click(); return true; });
          if (await step("Climbs › area page (region)", rowIn)) {
            if (await step("Climbs › area page (deeper)", rowIn)) await step("Climbs › area page (deepest)", rowIn);
          }
        }
        for (const st of SUBTABS) await step(`route · ${st}`, async () => {
          await load(page, "?zr=1");
          await page.waitForFunction(() => window.__routeOpen === true, null, { timeout: 30000 }).catch(() => {});
          await page.waitForSelector("[data-cm-route-tabs]", { timeout: 30000 }).catch(() => {});
          if (st === "Overview") return true;
          return page.evaluate((t2) => { const bar = document.querySelector("[data-cm-route-tabs]"); if (!bar) return false; const b = [...bar.querySelectorAll("button,[role=tab]")].find((x) => { const s = (x.textContent || "").trim().replace(/\s*\d+$/, ""); return s === t2 || s.endsWith(t2); }); if (!b) return false; b.click(); return true; }, st);
        });
      }
      if (t === "Crews") for (const m of ["Friends", "Requests"]) await step(`Crews › ${m} (from the Menu)`, async () => { await load(page, "?zt=today"); return tapMenuItem(page, m); });
    }
    await step("Menu", async () => { await load(page, "?zt=today"); return page.evaluate(() => { const b = document.querySelector('[role="banner"] button[aria-label^="Menu"]'); if (!b) return false; b.click(); return true; }); });
    await page.close();
  }
} catch (e) {
  console.error("probe:mobile-fit: " + String(e && e.stack || e)); exitCode = 1;
} finally {
  await browser.close().catch(() => {});
  if (fixture) { const left = await fixture.cleanup().catch((e) => [String(e)]); console.log(left.length ? "FIXTURE NOT FULLY REMOVED: " + left.join(", ") : "fixture accounts removed"); if (left.length) exitCode = 1; }
}
fs.writeFileSync(OUT + "/mobile-fit.json", JSON.stringify({ unreached, results }, null, 1));
console.log(`screens ${results.length}; unreached ${unreached.length}`);
for (const u of unreached) console.log("  UNREACHED " + u);
process.exit(exitCode);
