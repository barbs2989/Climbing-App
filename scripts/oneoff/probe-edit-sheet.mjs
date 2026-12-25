#!/usr/bin/env node
// THE EDIT SHEET, driven in a browser with no database (owner note, 2026-12-25: "Audit and review suggesting an edit to
// route pages"). Mounts the real SuggestFix on a made-up route shaped like the catalog's rows, taps and types, and reads
// what it would SEND. About 30 s:  node scripts/oneoff/probe-edit-sheet.mjs [shotDir]
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-edit-sheet.mjs");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), OUT = process.argv[2];
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const dir = fs.mkdtempSync(path.join(process.env.CLAUDE_JOB_DIR ? process.env.CLAUDE_JOB_DIR + "/tmp" : os.tmpdir(), "edit-sheet-"));
const entry = path.join(ROOT, "scripts/oneoff/.probe-edit-sheet-entry.jsx");
fs.writeFileSync(entry, `
import React from "react"; import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import SuggestFix from "../../src/components/SuggestFix.tsx"; import { __set_UNITS } from "../../ClimbMatchCore.jsx";
let root = null;
window.mount = (route, props = {}, units = "imperial") => { __set_UNITS(units); if (root) root.unmount(); document.getElementById("r").innerHTML = ""; root = createRoot(document.getElementById("r")); window.sent = []; window.nClosed = 0;
  root.render(<QueryClientProvider client={new QueryClient()}><SuggestFix key={Math.random()} route={route} onClose={() => { window.nClosed++; }} onSubmit={(c) => { window.sent.push(JSON.parse(JSON.stringify(c))); return { ok: true }; }} {...props} /></QueryClientProvider>); };
window.ready = true;`);
let browser, fails = 0;
const ok = (c, m, d) => { console.log((c ? "  ok    " : "  FAIL  ") + m + (c || d === undefined ? "" : " — " + JSON.stringify(d).slice(0, 500))); if (!c) fails++; };
try {
  execFileSync(path.join(ROOT, "node_modules/.bin/esbuild"), [entry, "--bundle", "--format=iife", "--jsx=automatic", "--define:import.meta.env={}", "--loader:.png=dataurl", "--loader:.svg=dataurl", "--log-level=error", "--outfile=" + dir + "/b.js"], { cwd: ROOT, stdio: "inherit" });
  fs.writeFileSync(dir + "/i.html", '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#111;font-family:sans-serif"><div id="r"></div><script src="b.js"></script>');
  try { browser = await chromium.launch({ channel: "chrome" }); } catch { browser = await chromium.launch(); }
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto("file://" + dir + "/i.html"); await p.waitForFunction(() => window.ready);
  const R = { id: "x_ridge", name: "Test Ridge", grade: "5.6", discipline: "alpine", pitches: 2, aspect: "N", outingShape: "outback", gainFt: 4000, gainM: 1219, distKm: 7.72,
    hazards: ["Rattlesnakes, poison ivy, and ticks", "Loose rock"], objHaz: ["Serac fall from the hanging ice, all day"], variations: ["Direct Finish: from the ledge, straight up, 5.9"], proTips: ["Start early"],
    waypoints: [{ type: "Trailhead", name: "Lot", lat: 48.5, lng: -121.1, elev: 3200, distMi: 0, directions: "Drive to the end" }, { type: "Junction", name: "Fork", elev: 4100, distMi: 2.5, directions: "Take the left fork", distFrom: "lot" }],
    pitchDetail: [{ pitch: 1, grade: "5.5", lengthM: 30.5, gear: "Nuts", notes: "Up the corner" }, { pitch: 2, grade: "5.6", lengthM: 40, notes: "Face", belay: "Big ledge" }],
    rappelDetail: [{ n: 1, lengthM: 29.5, anchor: "Tree", pull: "Pull the left strand" }],
    bivy: [{ name: "Low Camp", type: "camp", role: "main", elev: 5100, lat: 48.51, lng: -121.11 }],
    approachVariants: [{ name: "Gully", notes: "Snow", objHaz: ["Rockfall"], hazards: ["Moat"], distMi: 3.456 }, { name: "Trail", notes: "Long" }] };
  const mount = async (props, units, over) => { await p.evaluate(([r, pr, u]) => window.mount(r, pr, u), [{ ...R, ...over }, props || {}, units || "imperial"]); await p.waitForTimeout(250); };
  const sec = (k) => p.locator("#sf-section-" + k);
  const rowText = async (k) => (await sec(k).locator("[aria-expanded]").first().innerText()).replace(/\s+/g, " ");
  const footer = () => p.locator("button", { hasText: /^(Submit|Add to|Fill in any|Say why|Fix the)/ }).last();
  const why = (t) => p.getByLabel(/^Why \(/).fill(t);
  const send = async () => { await footer().click(); await p.waitForTimeout(200); return p.evaluate(() => window.sent); };

  await mount({ scrollTo: "waypoints" });
  await p.getByLabel("Name", { exact: true }).nth(1).fill("Fork in the trail");
  let s = await send();
  ok(s.length === 1 && s[0].value[0].directions === "Drive to the end" && s[0].value[1].directions === "Take the left fork" && s[0].value[1].distFrom === "lot", "renaming one pin keeps every pin's directions", s);
  ok(s[0] && !("lat" in s[0].value[1]) && s[0].value[0].lat === 48.5, "a pin with no coordinate is sent without lat/lng", s);

  await mount({ scrollTo: "waypoints" }); await p.getByLabel(/^Latitude/).nth(1).fill("48.6");
  ok((await sec("waypoints").innerText()).includes("Waypoint 2 needs both a latitude and a longitude."), "half a coordinate is named"); ok(await footer().isDisabled(), "and it cannot be sent");

  await mount({ scrollTo: "haz" }); await p.getByRole("button", { name: "Rockfall", exact: true }).first().click(); if (OUT) await p.screenshot({ path: OUT + "/haz.png" });
  s = await send(); ok(s.length === 1 && s[0].value.length === 3 && s[0].value[0] === R.hazards[0], "adding a hazard keeps the ones on file, commas whole", s);
  await mount({ scrollTo: "haz" }); await p.getByRole("button", { name: "Loose rock", exact: true }).first().click(); ok(/Say why/.test(await footer().innerText()), "taking a hazard off asks why", await footer().innerText());
  await mount({ scrollTo: "haz", prefill: { haz: ["Fixed gear: Spinning hanger"] } }); s = await send(); ok(s[0]?.value.length === 3, "a hazard seeded from the page joins the list", s);

  await mount({ scrollTo: "pitchDetail" }); await p.getByLabel("Move pitch 1 down").click(); await p.getByLabel("Move pitch 2 up").click();
  ok(await footer().isDisabled(), "a pitch moved and moved back is not an edit", await footer().innerText());
  await p.getByLabel("Pitch 1 gear").fill("Nuts and cams"); s = await send();
  ok(s[0]?.value[0].lengthM === 30.5 && !("bolts" in s[0].value[0]) && s[0].value[1].belay === "Big ledge", "an untouched length is exact and a blank bolt count is not sent as 0", s);
  await mount({ scrollTo: "pitchDetail" }, "imperial", { pitchDetail: null, pitches: 1 }); await p.getByLabel(/belay station/).first().fill("Slung horn"); s = await send();
  ok(s.length === 1, "a pitch described only by its belay can be sent", s);

  await mount({ scrollTo: "rappelDetail" }); await p.getByLabel("Rappel 1 notes").fill("Lands on snow"); s = await send(); ok(s[0]?.value[0].pull === "Pull the left strand" && s[0].value[0].lengthM === 29.5, "a rappel keeps its pull note and length", s);
  await mount({ scrollTo: "bivy" }); await p.getByLabel("Site 1 elevation").fill("6,200"); ok(!/object Object/.test(await rowText("bivy")), "the camp row reads by name", await rowText("bivy")); await p.getByLabel("Site 1 nights").fill("1-2"); s = await send();
  ok(s[0]?.value[0].elev === 6200 && s[0].value[0].lat === 48.51 && JSON.stringify(s[0].value[0].nights) === "[1,2]", "a camp: 6,200 is 6,200, its pin stays, 1-2 is two nights", s);
  await mount({ scrollTo: "bivy" }); await p.getByText("+ Add another site").click(); await p.getByLabel("Site 2 water").fill("Creek"); ok((await sec("bivy").innerText()).includes("Site 2 needs a name."), "a camp with no name is said, not dropped"); if (OUT) await p.screenshot({ path: OUT + "/bivy.png" });
  await p.getByRole("button", { name: "Cancel" }).last().click(); ok(await p.getByText("Discard your edits?").count() === 1 && await p.evaluate(() => window.nClosed) === 0, "Cancel asks before throwing typed work away"); if (OUT) await p.screenshot({ path: OUT + "/discard.png" });
  await p.getByRole("button", { name: "Keep editing" }).click(); await p.waitForTimeout(100); ok(await p.getByLabel("Site 2 water").inputValue() === "Creek", "Keep editing keeps it");
  await mount({ scrollTo: "approachVariants" }); await p.getByLabel("Approach 1 season").fill("Jul"); s = await send(); ok(s[0]?.value[0].objHaz?.[0] === "Rockfall" && s[0].value[0].distMi === 3.456, "a way in keeps its objective hazards and distance", s);
  const BF = "The corner.\n\nThen the ledge."; await mount({ scrollTo: "approachVariants" }, "imperial", { approachVariants: [{ name: "Gully", notes: "Snow", baseFinding: BF }] }); ok(await footer().isDisabled(), "a way in's base note, opened, is not an edit"); if (OUT) await p.screenshot({ path: OUT + "/base.png" }); await p.getByLabel("Approach 1 season").fill("Jul"); s = await send(); ok(s[0]?.value[0].baseFinding === BF, "an untouched base note is sent as stored", s);
  await mount({ scrollTo: "approachVariants" }); await p.getByLabel("Approach 1: finding the base of the climbing").click(); await p.keyboard.type("At the cairn"); s = await send(); ok(s[0]?.value[0].baseFinding === "At the cairn" && s[0].value[0].name === "Gully", "a base note can be written", s);
  await mount({ scrollTo: "variations" }); await p.getByLabel(/Start from this text/).first().click(); const v = sec("variations").locator("textarea"); await v.fill(await v.inputValue() + "\nLeft start, 5.7"); s = await send(); ok(s[0]?.value.length === 2 && s[0].value[0] === R.variations[0], "variations are one per line, commas whole", s);

  await mount({ scrollTo: "aspect" }); await sec("aspect").getByRole("button", { name: "N", exact: true }).click(); ok(await footer().isDisabled() && /Same as what/.test(await sec("aspect").innerText()), "picking what the page already says is not an edit"); await sec("aspect").getByRole("button", { name: "NE", exact: true }).click(); s = await send(); ok(s[0]?.value === "NE", "a different pick is", s);
  await sec("aspect").count();
  await mount({ scrollTo: "gain" }); await sec("gain").locator("input").fill("4850"); s = await send(); ok(Math.round(s[0]?.value * 3.28084) === 4850, "4,850 ft comes back as 4,850 ft", s);
  await mount({ scrollTo: "outingShape" }); await sec("outingShape").getByRole("button", { name: "Loop" }).click(); ok(/Loop/.test(await rowText("outingShape")), "a pick list shows its label", await rowText("outingShape")); s = await send(); ok(s[0]?.value === "loop", "and sends its code", s);
  await mount({ scrollTo: "aspect" }); await sec("aspect").locator("[aria-expanded]").first().click(); ok(await sec("aspect").locator("[aria-expanded]").first().getAttribute("aria-expanded") === "false", "the row a pencil opened can be closed again");
  await p.locator("button[aria-label=Close]").click(); ok(await p.evaluate(() => window.nClosed) === 1, "an untouched sheet closes at one tap");

  const pend = (value) => ({ id: "1", live: false, mine: true, value });
  await mount({ pending: { pitchDetail: pend([{ n: 1, grade: "5.7", lengthM: 30, note: "New" }]), bivy: pend([{ name: "High Camp" }]), approachVariants: pend([{ name: "Gully" }]), rack: pend([{ item: "cams", sizes: "#1", qty: 2 }, "60m rope"]), outingShape: pend("point"), haz: pend([]) } });
  const all = await p.locator("[role=dialog]").innerText();
  ok(!all.includes("[object Object]"), "no waiting edit reads [object Object]"); ok(/P1: 5\.7, 98ft/.test(all), "a waiting pitch length is in the climber's units", /P1: 5\.7[^\n]*/.exec(all)); ok(/You suggested: Point to point/.test(all) && /You suggested: High Camp/.test(all) && /You suggested: everything removed/.test(all), "waiting edits read as the page would say them");
  if (OUT) await p.screenshot({ path: OUT + "/pending.png" });
  await mount({ scrollTo: "waypoints" }, "metric"); await p.getByLabel("Note (optional)").nth(0).fill("Paved"); s = await send(); ok(s[0]?.value[1].elev === 4100 && s[0].value[1].distMi === 2.5, "metric: untouched heights and distances are exact", s);
  for (const d of ["sport", "bouldering", "ice", "scrambling", "aid", "mountaineering"]) { await mount({}, "imperial", { discipline: d }); const w = await p.evaluate(() => { const c = document.querySelector("[role=dialog] > div"); return c ? c.scrollWidth - c.clientWidth : -1; }); ok(w === 0 && await footer().isDisabled(), d + ": opens, nothing counted as edited, no sideways scroll", w); }
  ok(!errs.length, "no page errors", errs);
} finally { fs.rmSync(entry, { force: true }); if (browser) await browser.close(); fs.rmSync(dir, { recursive: true, force: true }); }
console.log(fails ? `\nFAILED — ${fails}` : "\nPASSED"); process.exit(fails ? 1 : 0);
