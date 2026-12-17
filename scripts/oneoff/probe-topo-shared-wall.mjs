// HAND-RUN PROBE (topo grilling, 2026-12-02; 0578): draw a climb's line on a photo ANOTHER climb at the same
// wall already posted, in the real app, with NOTHING written to the database. Every topo read and every
// write is answered in the browser; other reads go through with the public key.
//   1. + Add photo offers the photo of the wall that is already up (the chooser), and Escape closes it;
//   2. picking it opens the drawing sheet, which names the climb already drawn on it;
//   3. the saved line is posted against THAT photo and this route;
//   4. the photo then shows in this route's strip, with the neighbour's line numbered in the enlarged topo;
//   5. the key's row opens the neighbour's page.
// Run: node scripts/oneoff/probe-topo-shared-wall.mjs   (screenshots in ./probe-out)
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { SUPABASE_URL, anonKey } from "../lib/supabase-env.mjs";

assertQuietBox("probe-topo-shared-wall.mjs");

const OUT = process.env.PROBE_OUT || path.resolve("probe-out");
fs.mkdirSync(OUT, { recursive: true });
// The shared loader (CLAUDE.md: never hand-rolled env loading); it names the missing file when run from a bare worktree.
const SB = SUPABASE_URL, ANON = anonKey();
const PORT = 5392;
const UID = "11111111-2222-4333-8444-555555555555";
const OTHER = "99999999-2222-4333-8444-555555555555";

function png(w, h) {
  const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let r = 0xffffffff; for (const x of b) r = t[(r ^ x) & 255] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 90 + (x * 80 / w | 0); raw[o + 1] = 100; raw[o + 2] = 110 + (y * 60 / h | 0); }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const PHOTO = png(640, 800);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 7200;
const token = b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", exp, aud: "authenticated", email: "probe@example.test" }) + ".x";
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "probe@example.test", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: token, refresh_token: "r", expires_in: 7200, expires_at: exp, token_type: "bearer", user };
const results = []; const ok = (name, pass, detail) => { results.push({ name, pass, detail }); console.log((pass ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : "")); };

// Two real trad routes filed in ONE area: this page's route, and its neighbour on the wall.
const hdr = { headers: { apikey: ANON, Authorization: "Bearer " + ANON } };
const pick = await (await fetch(SB + "/rest/v1/routes?select=id,name,area_id&discipline=eq.trad&limit=400", hdr)).json();
const byArea = {}; for (const r of pick) (byArea[r.area_id] = byArea[r.area_id] || []).push(r);
const pair = Object.values(byArea).find((rs) => rs.length >= 2);
if (!pair) throw new Error("no area with two trad routes in the first 400");
const [ROUTE, NB] = pair; const AREA = ROUTE.area_id;
console.log("route:", ROUTE.id, ROUTE.name, "| neighbour:", NB.id, NB.name, "| area:", AREA);

const T1 = "aaaaaaaa-0000-4000-8000-000000000001";
const lines = [{ id: "eeeeeeee-0000-4000-8000-000000000001", topo_id: T1, route_id: NB.id, points: [{ x: 30, y: 90 }, { x: 35, y: 50 }, { x: 40, y: 10 }], pins: [], variants: [], variant_labels: [], label: null, created_by: OTHER, created_at: "2026-11-30T00:00:00Z", moderation: "visible", routes: { name: NB.name } }];
const topo = () => ({ id: T1, area_id: AREA, route_id: NB.id, area_photo: false, storage_path: OTHER + "/wall.png", alt: "The wall", caption: "Main wall from the trail", created_by: OTHER, created_at: "2026-11-30T00:00:00Z", moderation: "visible", topo_lines: lines });
const log = { linePosts: [], passedWrites: [] };

const server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
for (let i = 0; ; i++) { try { const r = await fetch("http://127.0.0.1:" + PORT + "/Climbing-App/"); if (r.ok) break; } catch (e) { /* not up yet */ } if (i > 120) { server.kill(); throw new Error("vite did not start"); } await new Promise((r) => setTimeout(r, 1000)); }

const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await ctx.addInitScript(([k, s]) => { try { localStorage.setItem(k, JSON.stringify(s)); } catch (e) { /* ignore */ } }, ["climbmatch-auth", session]);
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message));

await page.route(SB + "/**", async (route) => {
  const req = route.request(); const url = new URL(req.url()); const m = req.method(); const p = url.pathname; const q = url.searchParams;
  const json = (body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  if (p.startsWith("/auth/v1/")) return json(p.endsWith("/user") ? user : session);
  if (p.startsWith("/storage/v1/object/public/topo-photos/") || p.startsWith("/storage/v1/render/")) return route.fulfill({ status: 200, contentType: "image/png", body: PHOTO });
  // The probe account has onboarded (a username and a discipline), or the onboarding screen covers the route page.
  if (p === "/rest/v1/rpc/my_profile") {
    const row = { id: UID, username: "probe", name: "Probe Climber", disciplines: ["trad"], created_at: "2026-01-01T00:00:00Z" };
    return json(/vnd\.pgrst\.object/.test(req.headers()["accept"] || "") ? row : [row]);
  }
  if (p === "/rest/v1/topos" && m === "GET") {
    if (q.get("route_id") === "eq." + ROUTE.id) return json([]);                       // nothing posted from this page
    if ((q.get("id") || "").startsWith("in.")) return json((q.get("id") || "").includes(T1) ? [topo()] : []);
    if (q.get("area_id") === "eq." + AREA) return json([topo()]);                       // the wall's photo
    return json([]);
  }
  if (p === "/rest/v1/topo_lines" && m === "GET") {
    const rid = (q.get("route_id") || "").replace(/^eq\./, "");
    return json(lines.filter((l) => l.route_id === rid).map((l) => ({ topo_id: l.topo_id })));
  }
  if (p === "/rest/v1/topo_lines" && m === "POST") {
    const b = req.postDataJSON(); log.linePosts.push(b);
    const row = { id: "bbbbbbbb-0000-4000-8000-000000000001", ...b, created_by: UID, created_at: new Date().toISOString(), moderation: "visible", routes: { name: ROUTE.name } };
    lines.push(row); return json(row, 201);
  }
  if (m === "GET" || m === "HEAD") { const h = { ...req.headers(), authorization: "Bearer " + ANON }; return route.continue({ headers: h }); }
  log.passedWrites.push(m + " " + p); // never forwarded
  return json([], 200);
});

const shot = (n) => page.screenshot({ path: path.join(OUT, "shared-" + n + ".png") });
try {
  await page.goto("http://127.0.0.1:" + PORT + "/Climbing-App/?route=" + encodeURIComponent(ROUTE.id), { waitUntil: "commit", timeout: 180000 });
  const add = page.getByRole("button", { name: /Add a topo photo|\+ Add photo/ }).first();
  await add.waitFor({ timeout: 90000 });
  await page.addStyleTag({ content: "[data-probe-hide]{display:none !important}" });
  const hideNotice = () => page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/I accept/.test(b.textContent || "")) { let e = b; while (e.parentElement && getComputedStyle(e).position !== "fixed") e = e.parentElement; e.setAttribute("data-probe-hide", "1"); } });
  await page.getByRole("button", { name: /I accept/ }).waitFor({ timeout: 15000 }).catch(() => {});
  await hideNotice(); await add.scrollIntoViewIfNeeded(); await page.waitForTimeout(1500);

  // 1. the chooser, and Escape
  let fileDialog = false; page.on("filechooser", () => { fileDialog = true; });
  await add.click();
  const chooser = page.getByRole("dialog", { name: "Add a topo" });
  await chooser.waitFor({ timeout: 10000 }); await page.waitForTimeout(500); await shot("1-chooser");
  ok("+ Add photo offers the wall's photo first, without opening the file picker", !fileDialog && await chooser.getByRole("button", { name: /Draw on this photo/ }).isVisible());
  ok("...and still offers a new upload", await chooser.getByRole("button", { name: "Upload a new photo" }).isVisible());
  await chooser.getByRole("button", { name: "Close" }).focus(); await page.keyboard.press("Escape");
  await chooser.waitFor({ state: "detached", timeout: 5000 }).then(() => ok("Escape closes the chooser", true)).catch(() => ok("Escape closes the chooser", false));

  // 2. pick the wall's photo
  await add.click(); await chooser.waitFor({ timeout: 10000 });
  await chooser.getByRole("button", { name: /Draw on this photo/ }).click();
  const dlg = page.getByRole("dialog", { name: /Draw this/ }); await dlg.waitFor({ timeout: 10000 });
  ok("the drawing sheet names the climb already on the photo", await dlg.getByText("Already drawn on this photo: " + NB.name, { exact: false }).isVisible());
  ok("...and asks for no caption (it is not your photo)", (await dlg.getByRole("textbox", { name: /Caption/ }).count()) === 0);
  await hideNotice(); await shot("2-draw-sheet");

  // 3. draw and save
  const frame = dlg.getByRole("application"); await frame.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
  const bb = await frame.boundingBox();
  await page.mouse.click(bb.x + bb.width * 0.65, bb.y + bb.height * 0.85); await page.waitForTimeout(250);
  await page.mouse.click(bb.x + bb.width * 0.7, bb.y + bb.height * 0.2); await page.waitForTimeout(250);
  const save = dlg.getByRole("button", { name: /Save topo/ });
  await save.evaluate((el) => el.click()); await dlg.waitFor({ state: "detached", timeout: 15000 });
  const posted = log.linePosts[0] || {};
  ok("the line is posted against the WALL's photo, for this route", posted.topo_id === T1 && posted.route_id === ROUTE.id, JSON.stringify({ topo_id: posted.topo_id, route_id: posted.route_id }));
  ok("no other write was sent", log.passedWrites.length === 0 || log.passedWrites.every((w) => !/topos|topo_lines/.test(w)), log.passedWrites.join(", "));

  // 4. the strip and the viewer
  const thumb = page.getByRole("button", { name: /Open topo photo: The wall/ });
  await thumb.waitFor({ timeout: 10000 }); await thumb.scrollIntoViewIfNeeded(); await page.waitForTimeout(600); await shot("3-strip");
  ok("the wall's photo now shows in this route's strip", await thumb.isVisible());
  await thumb.click();
  const viewer = page.getByRole("dialog", { name: "Topo" }); await viewer.waitFor({ timeout: 10000 });
  const keyRow = viewer.getByRole("button", { name: new RegExp("Line A: " + NB.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) });
  await page.waitForTimeout(600); await shot("4-viewer");
  await keyRow.scrollIntoViewIfNeeded(); await shot("4b-viewer-key");
  ok("the enlarged topo's key names the neighbour as line A", await viewer.getByText("ALSO ON THIS PHOTO").isVisible() && await keyRow.isVisible());
  ok("this route's own line is offered for editing (you drew it)", await viewer.getByRole("button", { name: "Edit your line" }).isVisible());

  // 5. the key opens the neighbour
  const rowReads = []; page.on("request", (r) => { const u = r.url(); if (u.includes("/rest/v1/routes") && u.includes("id=eq.")) rowReads.push(u); });
  await keyRow.click();
  // The full row is FETCHED (a `_thin` stub shows "Loading climb…" until it lands): wait for the page, not a fixed time.
  await page.getByRole("heading", { name: NB.name }).first().waitFor({ timeout: 20000 }).catch(() => {}); await page.waitForTimeout(800);
  ok("the key's row opens the neighbour's page", (await viewer.count()) === 0 && await page.getByRole("heading", { name: NB.name }).first().isVisible().catch(() => false), "heading: " + NB.name);
  // ...as a FULL page: App reads the whole row for a `_thin` stub; a bare {id,name} rendered every field as missing (code review of #4174)
  ok("...and reads the neighbour's FULL route row", rowReads.some((u) => u.includes(encodeURIComponent(NB.id)) || u.includes(NB.id)), rowReads.length + " routes reads after the tap");
  ok("...which renders its page body (not only the name)", await page.getByText(/TOPO/).first().isVisible().catch(() => false));
  await shot("5-neighbour");
} catch (e) {
  console.log("PROBE ERROR:", e.message); await shot("error").catch(() => {});
  results.push({ name: "probe ran to the end", pass: false });
} finally {
  await browser.close(); server.kill();
}
const bad = results.filter((r) => !r.pass);
console.log("\n" + (results.length - bad.length) + "/" + results.length + " passed");
process.exit(bad.length ? 1 : 0);
