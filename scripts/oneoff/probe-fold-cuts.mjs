#!/usr/bin/env node
// probe-fold-cuts (hand-run) — WHERE does every folded route section get cut? (owner note 2026-12-24: "audit all
// dropdowns and find a clean spot"). Opens real routes at 390px, walks the route tabs, and for each section folded
// by Capped prints the cut (lib/foldCut.js) and what crosses it: a line of text, a card, or nothing. The same
// question is asked of the old flat 400px cut, for comparison. Fails when a line of text is cut through.
// Needs the database env. PORT=5899 reuses a dev server already running there. ROUTES=a,b OUT=dir (screenshots) node scripts/oneoff/probe-fold-cuts.mjs
import net from "node:net";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { settledText } from "../lib/render-settle.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";

assertQuietBox("probe-fold-cuts.mjs");

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const ROUTES = (process.env.ROUTES || "wa_big_four_mountain_tower_route,wa_mount_rainier_disappointment_cleaver,wa_mount_baker_coleman_deming,wa_liberty_bell_beckey_route").split(",");
const TABS = ["Overview", "Plan", "Conditions", "Reports", "Safety"];
const OUT = process.env.OUT || null;
const port = process.env.PORT ? +process.env.PORT : await new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });
const base = `http://127.0.0.1:${port}/Climbing-App/`;
const srv = process.env.PORT ? null : spawn(NPX, [...NPX_PRE, "vite", "--config", "scripts/overlay-scroll.config.mjs", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"], detached: true, env: { ...process.env, VITE_DEMO_AUTOLOGIN: "true" } });
process.on("exit", () => { try { if (srv) process.kill(-srv.pid, "SIGTERM"); } catch { /* already gone */ } });
for (let i = 0; i < 240; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); }

const browser = await chromium.launch({ channel: "chrome", headless: true });
const measure = () => [...document.querySelectorAll("[data-capped=folded]")].filter((o) => o.getBoundingClientRect().height > 0).map((o) => {
  const inner = o.firstElementChild, top = o.getBoundingClientRect().top, cut = Math.round(o.getBoundingClientRect().height);
  const lines = [];
  const w = document.createTreeWalker(inner, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.data.trim()) continue; const pr = n.parentElement.getBoundingClientRect(); if (pr.width <= 1 || pr.height <= 1) continue; /* screen-reader-only text */ const r = document.createRange(); r.selectNodeContents(n); for (const b of r.getClientRects()) if (b.width > 1) lines.push([b.top - top, b.bottom - top, n.data.trim().slice(0, 40)]); }
  const boxes = [...inner.querySelectorAll("*")].filter((e) => parseFloat(getComputedStyle(e).borderTopWidth) > 0).map((e) => { const b = e.getBoundingClientRect(); return [b.top - top, b.bottom - top]; });
  // 3px: a line box's ascent and descent reach a little past its ink.
  const at = (y) => { const l = lines.find((q) => q[0] < y - 3 && q[1] > y + 3); return l ? `TEXT "${l[2]}"` : boxes.some((q) => q[0] < y - 2 && q[1] > y + 2) ? "inside a card" : "clean"; };
  let name = null; for (let p = o; p && !name; p = p.parentElement) for (let s = p.previousElementSibling; s && !name; s = s.previousElementSibling) { const h = s.matches("h2,[role=heading]") ? s : [...s.querySelectorAll("h2,[role=heading]")].pop(); if (h) name = h.textContent.trim(); }
  const own = inner.querySelector("h2,[role=heading]");
  return { name: (own ? own.textContent.trim() : "") + " (after " + name + ")", h: Math.round(inner.getBoundingClientRect().height), cut, now: at(cut), was: at(400) };
});
let bad = 0, n = 0;
await Promise.all([0, 1, 2].map(async (k) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  for (const id of ROUTES.filter((_, i) => i % 3 === k)) {
    await page.goto(base + "?route=" + id, { waitUntil: "domcontentloaded", timeout: 120000 });
    const ok = await page.waitForFunction(() => [...document.querySelectorAll('[role="tab"],button')].some((x) => x.textContent.trim() === "Overview"), null, { timeout: 60000 }).then(() => true, () => false);
    if (!ok) { console.log(`${id}: DID NOT OPEN`); bad++; continue; }
    for (const t of TABS) {
      await page.evaluate((t) => [...document.querySelectorAll('[role="tab"],button')].find((x) => x.textContent.trim().replace(/ \d+$/, "") === t)?.click(), t);
      await settledText(page, { timeout: 15000 }).catch(() => {});
      for (const r of await page.evaluate(measure)) { n++; if (r.now.startsWith("TEXT")) bad++; console.log(`${id} · ${t} · ${r.name}: ${r.h}px, cut ${r.cut} ${r.now} | at 400 was ${r.was}`); }
      if (OUT) await page.screenshot({ path: `${OUT}/${id}-${t}.png`, fullPage: true });
    }
  }
}));
await browser.close();
console.log(`${n} folded sections, ${bad} cut through a line of text or not reached`);
process.exit(bad || !n ? 1 : 0);
