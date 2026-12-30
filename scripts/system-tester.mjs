#!/usr/bin/env node
// system:tester — THE TESTER'S HANDS (owner, 2026-12-30: "an agent that job is to go through the website browser and
// actually click through things and test out every aspect of the app in small parts"). A real Chrome, with the screen of
// a phone, on the LIVE site. The Tester is an AI session (brief: scripts/system-team/tester.md); this is what it uses to
// see and touch the app, one command at a time:
//
//   open <walk id> [--wide]     start: a guest's or a signed-in climber's app, as the walk says
//   open --guest | --signed-in [--path "?area=wa_index"] [--wide]     the same without a walk
//   look [words|controls]       what is on the screen: its words, and every control with a number
//   shot                        a picture of the screen (prints the file; open it with the Read tool)
//   tap <n | "words">           tap a control, as a finger does. It says what changed, or that nothing did
//   type <n> "<text>"           replace what is in a field           press <Key>   Enter, Escape, Tab…
//   choose <n> "<option>"       pick from a drop-down                 scroll down|up|top|bottom|<n>
//   go "<?area=…>"              open an address of the app           back          the phone's own Back
//   reload                      load the page again                   wait <seconds>
//   offline on|off              no signal                             size phone|small|wide
//   measure                     what a machine can see wrong with the layout: too wide, cut off, too small, over the edge
//   close                       end, and remove the throwaway accounts
//   walks                       the list of walks, and when each was last done
//   walked <walk id> "<what was tested>" "<what could not be, and why>" [--partly]     the Tester's last act
//
// ONE browser at a time on this Mac. It runs as its own process beside the session and closes itself after 12 minutes
// without a command, or 40 minutes in all (scripts/lib/ui-fixture.mjs sweeps accounts older than 45).
//
// WHAT REACHES THE LIVE DATABASE is decided by scripts/system-tester-gate.mjs, for every request, whatever the Tester taps.
// Live channels (typing, who is on a page) are not connected: a robot must not be shown to climbers as a person.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gate, readOnlyFunctions } from "./system-tester-gate.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "..");
const DIR = process.env.SYSTEM_TESTER_DIR || path.join(os.homedir(), "dev", "climbmatch-tester");
const SESSION = path.join(DIR, "session.json"), DONE = path.join(DIR, "walked.jsonl");
const LIVE = process.env.SYSTEM_TESTER_URL || "https://barbs2989.github.io/Climbing-App/";
const IDLE_MIN = 12, MAX_MIN = 40;
const SIZES = { phone: { width: 390, height: 844 }, small: { width: 360, height: 640 }, wide: { width: 1440, height: 900 } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readSession = () => { try { const s = JSON.parse(fs.readFileSync(SESSION, "utf8")); process.kill(s.pid, 0); return s; } catch { return null; } };
export const WALKS = JSON.parse(fs.readFileSync(path.join(HERE, "system-team", "walks.json"), "utf8")).walks;
/** Every finished walk, oldest first. */
export const walksDone = () => { try { return fs.readFileSync(DONE, "utf8").split("\n").filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }); } catch { return []; } };

// ── inside the page ────────────────────────────────────────────────────────────────────────────────────────────
/** The controls a climber can see now, top layer first. Returns the elements; `describe` turns them into lines. */
function controlsInPage() {
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0" && !e.closest('[aria-hidden="true"],[inert]'); };
  return [...document.querySelectorAll('button,a[href],input,select,textarea,summary,[role="button"],[role="tab"],[role="switch"],[role="checkbox"],[role="radio"],[role="slider"],[role="link"],[role="option"],[role="menuitem"],[contenteditable="true"]')].filter(seen);
}
function describeInPage(els) {
  const vh = innerHeight, vw = innerWidth, dialogs = [...document.querySelectorAll('[role="dialog"],[aria-modal="true"]')].filter((d) => d.getBoundingClientRect().height > 1);
  const top = dialogs[dialogs.length - 1] || null, short = (s, n) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n) + "…" : t; };
  const lines = els.map((e, i) => {
    const r = e.getBoundingClientRect(), lab = e.labels && e.labels[0] ? e.labels[0].textContent : "";
    const name = short(e.getAttribute("aria-label") || lab || (e.tagName === "SELECT" ? "" : e.textContent) || e.placeholder || e.title || e.name, 90);
    const st = [e.disabled || e.getAttribute("aria-disabled") === "true" ? "off" : "", ["aria-selected", "aria-pressed", "aria-checked", "aria-expanded", "aria-current"].map((a) => { const v = e.getAttribute(a); return v && v !== "false" ? a.slice(5) : a === "aria-expanded" && v === "false" ? "folded" : ""; }).filter(Boolean).join(" "), e.type === "checkbox" || e.type === "radio" ? (e.checked ? "ticked" : "not ticked") : "", e.value && /INPUT|TEXTAREA|SELECT/.test(e.tagName) && !["password", "checkbox", "radio"].includes(e.type) ? 'holds "' + short(e.tagName === "SELECT" ? (e.selectedOptions[0] || {}).textContent : e.value, 50) + '"' : ""].filter(Boolean).join(", ");
    const where = r.bottom < 0 ? "above" : r.top > vh ? "below" : r.right < 0 || r.left > vw ? "beside" : "on screen";
    return { i: i + 1, inTop: !top || top.contains(e), where, text: "[" + (i + 1) + "] " + (e.getAttribute("role") || (e.tagName === "A" ? "link" : e.tagName === "INPUT" ? "input " + e.type : e.tagName.toLowerCase())) + " " + JSON.stringify(name || "(NO NAME)") + (st ? " (" + st + ")" : "") + (where === "on screen" ? "" : " · " + where) };
  });
  const main = top || document.body, words = (main.innerText || "").split("\n").map((x) => x.trim()).filter(Boolean).join("\n");
  return { url: location.href, title: document.title, dialogs: dialogs.map((d) => short(d.getAttribute("aria-label") || d.innerText, 60)), scroll: (() => { let e = document.elementFromPoint(vw / 2, vh / 2); while (e && !(e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; const t = e || document.scrollingElement; return Math.round(t.scrollTop) + " of " + Math.max(0, t.scrollHeight - t.clientHeight); })(), lines, words: words.slice(0, 7000), cut: words.length > 7000 };
}
/** What a machine can see wrong. Each is a place to LOOK AT, not yet a fault. */
function measureInPage(els) {
  const out = [], vw = innerWidth, short = (e) => JSON.stringify(((e.getAttribute && e.getAttribute("aria-label")) || e.textContent || e.tagName).replace(/\s+/g, " ").trim().slice(0, 60)), add = (k, e, x) => out.push(k + ": " + short(e) + (x ? " " + x : ""));
  const scroller = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if ((o === "auto" || o === "scroll" || o === "hidden" || o === "clip") && p !== document.body && p !== document.documentElement) return true; } return false; };
  if (document.documentElement.scrollWidth > vw + 1) out.push("THE PAGE IS WIDER THAN THE SCREEN: " + document.documentElement.scrollWidth + " against " + vw + " px");
  els.forEach((e, i) => { const r = e.getBoundingClientRect(); if (r.width < 24 || r.height < 24) add("small to tap [" + (i + 1) + "]", e, Math.round(r.width) + "×" + Math.round(r.height)); if (!(e.getAttribute("aria-label") || e.textContent.trim() || e.title || e.placeholder || (e.labels && e.labels.length))) add("no name [" + (i + 1) + "]", e, e.outerHTML.slice(0, 80)); });
  const pen = document.createElement("canvas").getContext("2d");
  for (const e of document.querySelectorAll("input[placeholder]")) { const s = getComputedStyle(e), room = e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); if (room < 20 || e.value) continue; pen.font = s.font; if (pen.measureText(e.placeholder).width > room + 2) out.push("a hint cut off in its box: " + JSON.stringify(e.placeholder)); }
  for (const e of document.querySelectorAll("body *")) {
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const s = getComputedStyle(e); if (s.visibility === "hidden" || e.closest('[aria-hidden="true"],svg,.leaflet-container,.maplibregl-map')) continue;
    if ((r.right > vw + 2 || r.left < -2) && r.width < vw * 3 && !scroller(e) && !e.children.length) add("runs off the side", e, "left " + Math.round(r.left) + ", right " + Math.round(r.right));
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (own && (s.overflowX === "hidden" || s.overflowY === "hidden") && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 3)) add(s.textOverflow === "ellipsis" || s.webkitLineClamp !== "none" ? "shortened with …" : "text cut off", e);
    if (own && parseFloat(s.fontSize) < 10.5) add("tiny text (" + s.fontSize + ")", e);
    if (own && /\b(undefined|NaN|null|\[object Object\])\b/.test([...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" "))) add("A WORD FROM THE CODE", e);
    if (e.tagName === "IMG" && e.complete && !e.naturalWidth) add("a picture that did not load", e, e.src.slice(0, 90));
  }
  if (document.querySelector("button button, a a, button a, a button")) out.push("a control inside another control: " + document.querySelector("button button, a a, button a, a button").parentElement.outerHTML.slice(0, 120));
  const n = {}; return out.filter((x) => { const k = x.split(":")[0].replace(/\[\d+\]/, ""); n[k] = (n[k] || 0) + 1; return n[k] <= 8; });
}

// ── the browser's own process ──────────────────────────────────────────────────────────────────────────────────
async function serve(o) {
  const say = (m) => fs.appendFileSync(path.join(DIR, "tester.log"), new Date().toISOString() + " " + m + "\n");
  const { SUPABASE_URL, headers, requireServiceKey } = await import("./lib/supabase-env.mjs");
  // playwright-core is the main checkout's: the checkout the manager runs from has no packages of its own
  let pw; for (const base of [ROOT, path.join(os.homedir(), "dev", "Climbing-App")]) { try { pw = await import(pathToFileURL(createRequire(path.join(base, "package.json")).resolve("playwright-core")).href); break; } catch { /* the next one */ } }
  if (!pw) throw new Error("playwright-core is not installed in the main checkout");
  const chromium = pw.chromium || pw.default.chromium;
  const who = { api: new URL(SUPABASE_URL).origin, reads: readOnlyFunctions(ROOT), own: new Set(), crews: new Set(), groups: new Set() };
  let fixture = null, browser = null, server = null, ending = false, last = Date.now();
  const began = Date.now(), token = crypto.randomBytes(16).toString("hex"), events = [];
  const note = (m) => { if (events.length < 200) events.push(m); };
  const end = async (why) => {
    if (ending) return; ending = true; say("closing: " + why);
    try { if (browser) await Promise.race([browser.close(), sleep(20000)]); } catch { /* it is gone already */ }
    let left = []; try { if (fixture) left = await fixture.cleanup(); } catch (e) { left = ["(" + e.message + ")"]; }
    if (left.length) say("NOT REMOVED: " + left.length + " throwaway account(s); the next run sweeps them");
    try { if ((JSON.parse(fs.readFileSync(SESSION, "utf8")) || {}).pid === process.pid) fs.rmSync(SESSION); } catch { /* never written, or gone */ }
    return left;
  };
  for (const s of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(s, () => end(s).then(() => process.exit(0)));
  try {
    if (o.signedIn) {
      const { createFixture, sessionForStorage, STORAGE_KEY } = await import("./lib/ui-fixture.mjs");
      fixture = await createFixture(say);
      for (const x of [fixture.owner, fixture.mate]) {   // not offered to climbers as a partner, not ranked
        const r = await fetch(SUPABASE_URL + "/rest/v1/profiles?id=eq." + x.id, { method: "PATCH", headers: headers(requireServiceKey(), { "Content-Type": "application/json", Prefer: "return=representation" }), body: JSON.stringify({ discoverable: false, show_on_ranks: false, bio: "" }) });
        const j = r.ok ? await r.json() : null;
        if (!Array.isArray(j) || j.length !== 1 || j[0].discoverable !== false) throw new Error("the throwaway account could not be hidden from climbers (" + r.status + ")");
        who.own.add(x.id);
      }
      for (const c of [fixture.crew, fixture.areaCrew]) who.crews.add(c.id);
      who.groups.add(fixture.group.id);
      o.stored = { key: STORAGE_KEY, value: JSON.stringify(sessionForStorage(fixture.session)) };
    }
    browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 240000 });
    const wide = !!o.wide, ctx = await browser.newContext({ viewport: wide ? SIZES.wide : SIZES.phone, isMobile: !wide, hasTouch: !wide, deviceScaleFactor: wide ? 1 : 2, serviceWorkers: "block", locale: "en-US", timezoneId: "America/Los_Angeles", geolocation: { latitude: 48.7519, longitude: -122.4787 }, permissions: ["geolocation"], ...(wide ? {} : { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1" }) });
    ctx.setDefaultTimeout(30000);
    // Set once and not on every page: a climber who signs out in a walk stays signed out.
    if (o.stored) await ctx.addInitScript(({ key, value }) => { try { if (location.pathname.startsWith("/Climbing-App") && !sessionStorage.getItem("tester-in")) { sessionStorage.setItem("tester-in", "1"); localStorage.setItem(key, value); } } catch { /* a page with no storage */ } }, o.stored);
    let offline = false;
    await ctx.route("**/*", async (route) => {
      const req = route.request(), url = req.url();
      if (!/^https?:/.test(url)) return route.continue();
      const g = gate({ method: req.method(), url, body: req.postData() }, who);
      if (g.ok) return route.continue().catch(() => {});
      if (g.report) { let b = {}; try { b = JSON.parse(req.postData()); } catch { /* no words */ } note("THE APP REPORTED A FAULT of its own (" + (b.p_kind || "?") + ", screen " + (b.p_screen || "?") + "): " + String(b.p_message || "").slice(0, 300)); return route.fulfill({ status: 200, contentType: "application/json", body: "null" }).catch(() => {}); }
      if (g.quiet) return route.fulfill({ status: 204, body: "" }).catch(() => {});
      note("HELD: " + g.what + " was not sent, because climbers could see it. If the app now says it could not save, that is this rule, NOT a fault.");
      return route.fulfill({ status: 403, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ code: "TESTER", message: "Held by the Tester: not sent." }) }).catch(() => {});
    });
    if (ctx.routeWebSocket) await ctx.routeWebSocket(/.*/, () => { /* answered here, connected to nothing */ });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => note("CRASH in the page: " + String(e.message).slice(0, 300)));
    page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|TESTER/.test(m.text())) note("console error: " + m.text().slice(0, 260)); });
    page.on("dialog", (d) => { note("the browser's own box opened (" + d.type() + "): " + d.message().slice(0, 200) + " — dismissed"); d.dismiss().catch(() => {}); });
    page.on("response", (r) => { if (r.status() >= 400 && !offline) { const u = new URL(r.url()); if (r.request().method() !== "OPTIONS" && r.status() !== 403) note("answered " + r.status() + ": " + r.request().method() + " " + u.hostname + u.pathname.slice(0, 90)); } });
    page.on("requestfailed", (r) => { const f = (r.failure() || {}).errorText || ""; if (!offline && !/ERR_ABORTED|ERR_BLOCKED/.test(f)) { const u = new URL(r.url()); note("no answer (" + f + "): " + u.hostname + u.pathname.slice(0, 90)); } });
    ctx.on("page", (p) => { if (p !== page) { p.waitForLoadState("commit").catch(() => {}).then(() => { note("a new tab opened: " + p.url().slice(0, 200) + " — closed again; it is outside the app or a second copy of it"); return p.close(); }).catch(() => {}); } });

    let els = [];
    const gather = async () => { for (const h of els) h.dispose().catch(() => {}); els = []; const arr = await page.evaluateHandle(controlsInPage); const n = await arr.evaluate((a) => a.length); for (let i = 0; i < n; i++) els.push((await arr.getProperty(String(i))).asElement()); const d = await arr.evaluate(describeInPage).catch(() => null); arr.dispose().catch(() => {}); return d || page.evaluate(describeInPage, els); };
    /** What the screen says and holds, as one short value: did a tap change anything? */
    const mark = () => page.evaluate(() => { const f = [...document.querySelectorAll("input,textarea,select")].map((e) => e.type === "checkbox" || e.type === "radio" ? e.checked : e.value).join("|"), a = [...document.querySelectorAll("[aria-selected],[aria-pressed],[aria-checked],[aria-expanded]")].map((e) => ["aria-selected", "aria-pressed", "aria-checked", "aria-expanded"].map((x) => e.getAttribute(x)).join()).join("|"); let top = scrollY; for (const e of document.querySelectorAll("*")) if (e.scrollTop) top += e.scrollTop; return { url: location.href, text: document.body.innerText, state: f + a, n: document.querySelectorAll("*").length, top, dialogs: [...document.querySelectorAll('[role="dialog"]')].map((d) => d.getAttribute("aria-label") || "(no name)") }; }).catch(() => null);
    /** Wait until the page has been still for a moment (this Mac can be very slow), 25 s at most. */
    const settle = async () => { let was = null, still = 0; const t0 = Date.now(); while (Date.now() - t0 < 25000) { await sleep(500); const m = await page.evaluate(() => document.body.innerText.length + ":" + document.querySelectorAll("*").length).catch(() => null); if (m && m === was) { if (++still >= 2) break; } else still = 0; was = m; } return Date.now() - t0; };
    const drain = () => { const e = events.splice(0); const n = new Map(); for (const x of e) n.set(x, (n.get(x) || 0) + 1); return e.length ? "\nWHAT HAPPENED BEHIND THE SCREEN:\n" + [...n].map(([x, c]) => "  " + x + (c > 1 ? " (" + c + " times)" : "")).join("\n") : ""; };
    const act = async (what, fn, opt = {}) => {
      const a = await mark(), t0 = Date.now(); await fn(); const did = Date.now() - t0; await settle(); const b = await mark();
      let said = "";
      if (!a || !b) said = "The page moved on.";
      else {
        const s = []; if (a.url !== b.url) s.push("the address is now " + b.url.replace(LIVE, "/"));
        const opened = b.dialogs.filter((d) => !a.dialogs.includes(d)), shut = a.dialogs.filter((d) => !b.dialogs.includes(d));
        if (opened.length) s.push("opened: " + opened.join(", ")); if (shut.length) s.push("closed: " + shut.join(", "));
        const la = new Set(a.text.split("\n").map((x) => x.trim())), lb = new Set(b.text.split("\n").map((x) => x.trim())), plus = [...lb].filter((x) => x && !la.has(x)), minus = [...la].filter((x) => x && !lb.has(x));
        if (plus.length) s.push(plus.length + " new line(s): " + plus.slice(0, 6).map((x) => JSON.stringify(x.slice(0, 80))).join(" · ") + (plus.length > 6 ? " …" : "")); if (minus.length) s.push(minus.length + " line(s) gone");
        if (!s.length && a.state !== b.state) s.push("a field or a switch changed"); if (!s.length && a.top !== b.top) s.push("the screen scrolled"); if (!s.length && a.n !== b.n) s.push("something was drawn that has no words (take a shot)");
        said = s.length ? s.join("; ") + "." : opt.quiet ? "Done." : "NOTHING CHANGED ON THE SCREEN.";
      }
      return what + " (" + (did / 1000).toFixed(1) + " s). " + said + drain();
    };
    const pick = async (x) => {
      if (/^\d+$/.test(x)) { const h = els[+x - 1]; if (!h) throw new Error("there is no control " + x + "; run look again"); if (!(await h.evaluate((e) => e.isConnected).catch(() => false))) throw new Error("control " + x + " is no longer on the page; run look again"); return h; }
      const d = await gather(), hit = d.lines.filter((l) => l.inTop && l.text.toLowerCase().includes(JSON.stringify(x).slice(1, -1).toLowerCase()));
      if (!hit.length) throw new Error("nothing on the screen is called " + JSON.stringify(x));
      const exact = hit.filter((l) => l.text.toLowerCase().includes(JSON.stringify(x).toLowerCase()));
      return els[(exact[0] || hit[0]).i - 1];
    };
    const goTo = async (p) => { const u = new URL(p || "", LIVE); if (u.origin !== new URL(LIVE).origin) throw new Error("the Tester stays in the app: " + u.origin); await page.goto(u.href, { waitUntil: "domcontentloaded", timeout: 120000 }); };
    const cmds = {
      look: async (only) => { const d = await gather(), top = d.lines.filter((l) => l.inTop), under = d.lines.length - top.length; return ["AT " + d.url.replace(LIVE, "/") + " · scrolled " + d.scroll + (d.dialogs.length ? " · OPEN ON TOP: " + d.dialogs.join(" > ") : ""), ...(only === "controls" ? [] : ["", "WORDS" + (d.cut ? " (the first 7,000 characters)" : "") + ":", d.words]), ...(only === "words" ? [] : ["", "CONTROLS (" + top.length + (under ? "; " + under + " more under what is open" : "") + "):", ...top.slice(0, 140).map((l) => "  " + l.text), top.length > 140 ? "  … and " + (top.length - 140) + " more: tap them by their words" : ""])].join("\n") + drain(); },
      shot: async () => { const f = path.join(o.dir, String(Date.now() - began).padStart(7, "0") + ".jpg"); await page.screenshot({ path: f, type: "jpeg", quality: 70, scale: "css", timeout: 90000 }); return "picture: " + f + drain(); },
      tap: async (x) => { const h = await pick(x), name = await h.evaluate((e) => (e.getAttribute("aria-label") || e.textContent || e.tagName).replace(/\s+/g, " ").trim().slice(0, 60)); return act("tapped " + JSON.stringify(name), async () => { await h.scrollIntoViewIfNeeded().catch(() => {}); try { await (page.viewportSize().width < 1000 && !wide ? h.tap({ timeout: 25000 }) : h.click({ timeout: 25000 })); } catch (e) { const cover = /intercepts pointer events/.test(e.message) ? (e.message.match(/<[^>]{1,160}>[^\n]{0,60}intercepts pointer events/) || [""])[0] : ""; throw new Error("could not be tapped in 25 s" + (cover ? ": SOMETHING COVERS IT: " + cover : ": " + e.message.split("\n")[0])); } }); },
      type: async (x, text) => { const h = await pick(x); return act("typed", () => h.fill(String(text ?? "")), { quiet: true }); },
      choose: async (x, text) => { const h = await pick(x); return act("chose " + JSON.stringify(text), () => h.selectOption({ label: String(text) })); },
      press: (k) => act("pressed " + k, () => page.keyboard.press(k)),
      scroll: async (x) => /^\d+$/.test(x) ? act("scrolled to it", async () => (await pick(x)).scrollIntoViewIfNeeded(), { quiet: true }) : act("scrolled " + x, () => page.evaluate((d) => { const at = document.elementFromPoint(innerWidth / 2, innerHeight / 2); let e = at; while (e && !(e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; const t = e || document.scrollingElement, h = innerHeight * 0.85; if (d === "top") t.scrollTop = 0; else if (d === "bottom") t.scrollTop = t.scrollHeight; else t.scrollTop += d === "up" ? -h : h; }, x || "down")),
      go: (p) => act("opened " + (p || "the app"), () => goTo(p)),
      reload: () => act("loaded again", () => page.reload({ waitUntil: "domcontentloaded", timeout: 120000 }), { quiet: true }),
      back: () => act("went back", () => page.evaluate(() => { history.back(); })),
      wait: async (s) => { await sleep(Math.min(30, Math.max(1, +s || 3)) * 1000); return "waited" + drain(); },
      offline: async (v) => { offline = v === "on"; await ctx.setOffline(offline); return offline ? "The phone has no signal now." : "The signal is back."; },
      size: async (v) => { if (!SIZES[v]) throw new Error("size is phone, small or wide"); return act("the screen is " + SIZES[v].width + " × " + SIZES[v].height, () => page.setViewportSize(SIZES[v]), { quiet: true }); },
      measure: async () => { await gather(); const l = await page.evaluate(measureInPage, els); return (l.length ? "PLACES TO LOOK AT (a machine's list: look at each before you call it a fault):\n  " + l.join("\n  ") : "Nothing a machine can see is wrong with this layout.") + drain(); },
    };
    server = http.createServer((req, res) => {
      let b = ""; req.on("data", (c) => { b += c; }); req.on("end", async () => {
        const send = (code, text) => { res.writeHead(code, { "Content-Type": "text/plain; charset=utf-8" }); res.end(text); };
        let m; try { m = JSON.parse(b); } catch { return send(400, "?"); }
        if (m.token !== token) return send(403, "not yours");
        last = Date.now(); say(m.cmd + " " + JSON.stringify(m.args).slice(0, 200));
        if (m.cmd === "close") { const left = await end("asked"); send(200, "closed." + (fixture ? left && left.length ? " A throwaway account could not be removed now; the next run removes it." : " The throwaway accounts are removed." : "")); return setTimeout(() => process.exit(0), 200); }
        if (!Object.hasOwn(cmds, m.cmd)) return send(400, "no such command: " + m.cmd);
        try { send(200, await cmds[m.cmd](...m.args)); } catch (e) { send(500, String(e.message).split("\n")[0].slice(0, 400) + drain()); }
        last = Date.now();
      });
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    await goTo(o.path); await settle();
    fs.writeFileSync(SESSION, JSON.stringify({ pid: process.pid, port: server.address().port, token, dir: o.dir, walk: o.walk || null, at: new Date().toISOString(), ready: true }), { mode: 0o600 });
    say("ready");
    setInterval(() => { const idle = (Date.now() - last) / 60000, all = (Date.now() - began) / 60000; if (idle > IDLE_MIN || all > MAX_MIN) end(idle > IDLE_MIN ? "no command for " + IDLE_MIN + " minutes" : MAX_MIN + " minutes are up").then(() => process.exit(0)); }, 15000);
  } catch (e) { say("FAILED to start: " + e.message); fs.writeFileSync(path.join(DIR, "failed.txt"), e.message.split("\n")[0].slice(0, 300)); await end("could not start"); process.exit(1); }
}

// ── the commands ───────────────────────────────────────────────────────────────────────────────────────────────
async function send(cmd, args) {
  const s = readSession(); if (!s || !s.ready) throw new Error("no browser is open (it closes itself after " + IDLE_MIN + " minutes without a command, or " + MAX_MIN + " in all). Start with: open <walk id>");
  return new Promise((ok, no) => { const r = http.request({ host: "127.0.0.1", port: s.port, method: "POST", timeout: 240000 }, (res) => { let b = ""; res.setEncoding("utf8"); res.on("data", (c) => { b += c; }); res.on("end", () => (res.statusCode === 200 ? ok(b) : no(new Error(b)))); }); r.on("timeout", () => r.destroy(new Error("the browser did not answer in 4 minutes"))); r.on("error", no); r.end(JSON.stringify({ token: s.token, cmd, args })); });
}
async function main() {
  const [cmd, ...rest] = process.argv.slice(2), has = (f) => rest.includes(f);
  if (cmd === "__serve") return serve(JSON.parse(rest[0]));
  fs.mkdirSync(DIR, { recursive: true });
  if (cmd === "walks") { const d = walksDone(); for (const w of WALKS) { const l = d.filter((x) => x.walk === w.id && !x.partly).pop(); console.log((l ? l.at.slice(0, 10) : "never     ") + "  " + w.id.padEnd(24) + (w.as === "guest" ? "guest     " : "signed in ") + w.title); } return; }
  if (cmd === "walked") {
    const partly = has("--partly"), [id, did, not] = rest.filter((x) => x !== "--partly"), w = WALKS.find((x) => x.id === id), cut = (s) => String(s || "").replace(/\s+/g, " ").trim().slice(0, 700);
    if (!w) throw new Error("no walk is called " + id); if (cut(did).length < 20) throw new Error("walked needs what you tested, in plain words, and what you could not");
    fs.appendFileSync(DONE, JSON.stringify({ walk: id, at: new Date().toISOString(), did: cut(did), not: cut(not), ...(partly ? { partly: true } : {}) }) + "\n"); console.log("recorded: " + w.title + (partly ? " is partly walked; it comes round again." : " is walked.")); return;
  }
  if (cmd === "open") {
    const w = rest[0] && !rest[0].startsWith("--") ? WALKS.find((x) => x.id === rest[0]) : null;
    if (!w && !has("--guest") && !has("--signed-in")) throw new Error("open needs a walk id (see: walks), --guest or --signed-in");
    if (readSession()) throw new Error("a browser is open already, and this Mac runs one at a time. `close` it if it is yours; otherwise wait: it closes itself within " + MAX_MIN + " minutes");
    for (const d of fs.readdirSync(DIR)) if (/^\d{4}-/.test(d) && Date.now() - fs.statSync(path.join(DIR, d)).mtimeMs > 21 * 864e5) fs.rmSync(path.join(DIR, d), { recursive: true });   // pictures are kept three weeks
    fs.rmSync(path.join(DIR, "failed.txt"), { force: true });
    const dir = path.join(DIR, new Date().toISOString().slice(0, 16).replace(":", "") + "-" + (w ? w.id : "look")); fs.mkdirSync(dir, { recursive: true });
    const o = { walk: w && w.id, signedIn: w ? w.as === "signed-in" : has("--signed-in"), wide: has("--wide") || !!(w && w.wide), path: has("--path") ? rest[rest.indexOf("--path") + 1] : (w && w.path) || "", dir };
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "__serve", JSON.stringify(o)], { detached: true, stdio: "ignore", cwd: ROOT }); child.unref();
    let gone = false; child.on("exit", () => { gone = true; });
    // The lock is taken at once, so a second `open` a moment later is refused.
    fs.writeFileSync(SESSION, JSON.stringify({ pid: child.pid, ready: false }), { mode: 0o600 });
    const t0 = Date.now(); while (Date.now() - t0 < 9 * 60000) { await sleep(1000); const s = readSession(); if (s && s.ready) { console.log("The live app is open, " + (o.signedIn ? "signed in as a throwaway climber (Quinn Fixture, with a friend Robin Belay)" : "as somebody who has not signed in") + ", on " + (o.wide ? "a computer's" : "a phone's") + " screen. Pictures go to " + dir + ". It took " + Math.round((Date.now() - t0) / 1000) + " s to start.\n"); console.log(await send("look", [])); return; } if (gone) break; }
    if (!gone) process.kill(child.pid); let why = "it did not start in 9 minutes"; try { why = fs.readFileSync(path.join(DIR, "failed.txt"), "utf8"); } catch { /* it never said */ }
    throw new Error("the browser could not be opened: " + why);
  }
  if (!cmd || cmd.startsWith("-")) throw new Error("usage: node scripts/system-tester.mjs open|look|shot|tap|type|choose|press|scroll|go|back|reload|wait|offline|size|measure|close|walks|walked   (see the top of the file)");
  console.log(await send(cmd, rest));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error("system:tester — " + e.message); process.exit(1); });
