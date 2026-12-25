// HAND-RUN PROBE (photos audit, 2026-12-25): the route photo viewer, the Add a photo sheet and the area photo viewer,
// in the real app as a signed-in climber, with NO database: every Supabase request is answered here, so nothing is
// read from or written to production. Run: node scripts/oneoff/probe-photo-viewers.mjs   (PROBE_OUT, PROBE_PORT)
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";

assertQuietBox("probe-photo-viewers.mjs");

const OUT = process.env.PROBE_OUT || path.resolve("probe-out"); fs.mkdirSync(OUT, { recursive: true });
const PORT = Number(process.env.PROBE_PORT) || 5513;
const SB = "https://probe.supabase.co", BASE = `http://127.0.0.1:${PORT}/Climbing-App/`;
const POLICY = fs.readFileSync("lib/policy.js", "utf8").match(/POLICY_VERSION = "([^"]+)"/)[1];
const ME = "11111111-2222-4333-8444-555555555555", OTHER = "99999999-2222-4333-8444-555555555555";
const PIC = fs.readFileSync("public/" + fs.readdirSync("public").find((f) => /\.png$/.test(f)));
const pub = (k) => `${SB}/storage/v1/object/public/topo-photos/${k}`;
const AREA = "probe_wall", ROUTE = "probe_route";
const area = { id: AREA, name: "Probe Wall", area_type: "crag", parent_id: "wa_town", path: "wa.wa_town.probe_wall", lat: 47.5, lng: -121.5, route_count: 1 };
const areas = [{ id: "wa", name: "Washington", area_type: "state", parent_id: null, path: "wa" }, { id: "wa_town", name: "Probe Town", area_type: "region", parent_id: "wa", path: "wa.wa_town" }, area];
const route = { id: ROUTE, name: "Probe Route", area_id: AREA, discipline: "trad", grade: "5.8", pitches: 1, lat: 47.5, lng: -121.5, areas: { ...area, parent: { name: "Probe Town" } } };
const photo = (n, who) => ({ id: `aaaaaaaa-0000-4000-8000-00000000000${n}`, route_id: ROUTE, kind: "photo", contributor: who, value: { url: pub(`${who}/p${n}.jpg`) }, created_at: `2026-12-0${n}T00:00:00Z` });
let contribs = [photo(1, OTHER), photo(2, ME), photo(3, OTHER)];
const areaPics = [1, 2, 3, 4].map((n) => ({ id: `bbbbbbbb-0000-4000-8000-00000000000${n}`, storage_path: n === 3 ? null : `x/a${n}.jpg`, url: n === 3 ? pub("x/a3.jpg") : null, alt: null, caption: null, route_id: n === 3 ? ROUTE : null, route_name: n === 3 ? "Probe Route" : null, area_id: AREA, area_name: "Probe Wall", created_at: `2026-12-0${n}T00:00:00Z`, mine: n === 2 }));
let areaFeed = areaPics;
const likes = new Map([[contribs[0].value.url, { likes: 2, mine: false }]]);
const seen = { likes: [], unlikes: 0, removed: [], uploads: 0, inserts: 0, topoDeletes: 0, reports: [], topoReports: [], captions: [] };
const mode = { failLike: false, failDelete: false, failInsertAt: 0 };
const exp = Math.floor(Date.now() / 1000) + 7200, b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const user = { id: ME, aud: "authenticated", role: "authenticated", email: "probe@example.test", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: ME, role: "authenticated", exp, aud: "authenticated" })}.x`, refresh_token: "r", expires_in: 7200, expires_at: exp, token_type: "bearer", user };
let bad = 0; const ok = (name, pass, d) => { if (!pass) bad++; console.log((pass ? "PASS " : "FAIL ") + name + (d !== undefined ? " — " + d : "")); };

// PROBE_KEEP=1: a server already running on the port, with this env, is used and left up (a second run is then quick).
const server = process.env.PROBE_KEEP ? { on() {}, kill() {} } : spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_SUPABASE_URL: SB, VITE_SUPABASE_ANON_KEY: "probe", VITE_USE_DB: "true" } });
let up = true; server.on("exit", () => { up = false; });
let browser;
try {
  for (let i = 0; ; i++) { if (!up || i > 200) throw new Error("vite did not start on " + PORT); try { if ((await fetch(BASE)).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 300)); }
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(([s]) => localStorage.setItem("climbmatch-auth", JSON.stringify(s)), [session]);
  const page = await ctx.newPage(); page.on("pageerror", (e) => ok("no page error", false, e.message)); if (process.env.PROBE_LOG) page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log("console:", m.text().slice(0, 300)); });
  await page.route(SB + "/**", async (r) => {
    const q = r.request(), u = new URL(q.url()), m = q.method(), p = u.pathname.replace("/rest/v1", "");
    const json = (b, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "content-range": "0-0/1" }, body: JSON.stringify(b) });
    const one = /vnd\.pgrst\.object/.test(q.headers().accept || ""), rows = (a) => json(one ? a[0] || null : a);
    if (m === "OPTIONS") return r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (p.startsWith("/auth/v1/")) return json(p.endsWith("/user") ? user : session);
    if (p.startsWith("/storage/")) {
      if (m === "GET") return r.fulfill({ status: 200, contentType: "image/png", body: PIC });
      if (m === "DELETE") { seen.removed.push(...(q.postDataJSON().prefixes || [])); return json([]); }
      seen.uploads++; return json({ Key: "x", Id: "x" });
    }
    if (p === "/rpc/photo_likes_for") { const want = q.postDataJSON().p_urls; return json([...likes].filter(([k, v]) => want.includes(k) && v.likes).map(([k, v]) => ({ photo_url: k, ...v }))); }
    if (p === "/photo_likes") {
      if (mode.failLike) return json({ message: "violates row-level security", code: "42501" }, 403);
      const b = m === "POST" ? q.postDataJSON() : { photo_url: u.searchParams.get("photo_url").slice(3) }, cur = likes.get(b.photo_url) || { likes: 0 };
      if (m === "POST") seen.likes.push(b); else seen.unlikes++;
      likes.set(b.photo_url, { likes: cur.likes + (m === "POST" ? 1 : -1), mine: m === "POST" }); return json([]);
    }
    if (p === "/contributions") {
      if (m === "DELETE") { if (mode.failDelete) return json([]); const id = u.searchParams.get("id").slice(3), gone = contribs.filter((c) => c.id === id); contribs = contribs.filter((c) => c.id !== id); return json(gone); }
      if (m === "POST") { seen.inserts++; if (mode.failInsertAt === seen.inserts) return json({ message: "new row violates row-level security policy", code: "42501" }, 403); const row = { ...photo(4 + seen.inserts, ME), value: [].concat(q.postDataJSON())[0].value }; contribs = contribs.concat(row); return json(one ? row : [row], 201); }
      return rows(contribs);
    }
    if (p === "/content_reports" && m === "POST") { seen.reports.push(q.postDataJSON()); return json([], 201); }
    if (p === "/rpc/report_content") { seen.topoReports.push(q.postDataJSON()); return json("cccccccc-0000-4000-8000-000000000001"); }
    if (p === "/topos" && m === "PATCH") { const b = q.postDataJSON(); seen.captions.push(b.caption); areaFeed = areaFeed.map((x) => x.mine ? { ...x, ...b } : x); return rows([{ id: "x", ...b }]); }
    if (p === "/topos" && m === "DELETE") { seen.topoDeletes++; const id = u.searchParams.get("id").slice(3); areaFeed = areaFeed.filter((x) => x.id !== id); return json([{ id }]); }
    if (p === "/rpc/area_photos") return json({ place: true, photos: areaFeed });
    if (p === "/routes") return rows([route]);
    if (p === "/areas") { const id = u.searchParams.get("id") || ""; return rows(id ? areas.filter((a) => id.replace(/^(eq\.|in\.\()|\)$/g, "").split(",").map((x) => x.replace(/"/g, "")).includes(a.id)) : []); }
    if (p === "/rpc/my_profile" || (p === "/profiles" && u.search.includes(ME))) return rows([{ id: ME, username: "probe", name: "Probe Climber", disciplines: ["trad"], created_at: "2026-01-01T00:00:00Z", terms_accepted_version: POLICY, terms_accepted_at: "2026-12-24T00:00:00Z", onboarded_at: "2026-01-01T00:00:00Z" }]);
    return json(one ? null : []);
  });
  const shot = (n) => page.screenshot({ path: path.join(OUT, n + ".png") });
  const T = 20000;

  // ── the route's Photos tab ──  (PROBE_PART=route or area runs one half)
  if (process.env.PROBE_PART !== "area") {
  await page.goto(BASE + "?route=" + ROUTE, { waitUntil: "commit", timeout: 60000 });
  await page.locator("[data-cm-route-tabs]").getByText("Photos", { exact: true }).click({ timeout: 60000 }).catch(async (e) => { await shot("0-stuck"); throw e; });
  await page.getByRole("button", { name: /^Open photo 1 of 3/ }).click({ timeout: T });
  const dlg = page.getByRole("dialog", { name: "Photo", exact: true });
  await dlg.getByText("2 likes").waitFor({ timeout: T }); await shot("1-viewer");
  await dlg.getByRole("button", { name: "Like this photo" }).click();
  await dlg.getByText("3 likes").waitFor({ timeout: T }); ok("a like is stored for this climber", seen.likes.length === 1 && seen.likes[0].user_id === ME && seen.likes[0].route_id === ROUTE);
  await dlg.getByRole("button", { name: /^Liked/ }).click(); await dlg.getByText("2 likes").waitFor({ timeout: T }); await page.waitForTimeout(300); ok("taking it back deletes the row", seen.unlikes === 1);
  mode.failLike = true; await dlg.getByRole("button", { name: "Like this photo" }).click(); await dlg.getByRole("alert").waitFor({ timeout: T });
  ok("a refused like is undone and said", await dlg.getByText("2 likes").isVisible() && await dlg.getByRole("button", { name: "Like this photo" }).isVisible()); mode.failLike = false;
  await dlg.getByRole("button", { name: "Next photo" }).click(); await dlg.getByText("Photo 2 of 3").waitFor({ timeout: T });
  const takeDown = async () => { await dlg.getByText("Remove", { exact: true }).click(); await page.getByRole("button", { name: "Remove photo" }).click({ timeout: T }); };
  mode.failDelete = true; await takeDown(); await page.waitForTimeout(900); ok("a refused removal keeps the viewer open", await dlg.isVisible());
  mode.failDelete = false; await takeDown(); await dlg.waitFor({ state: "hidden", timeout: T }); ok("a removal closes it", contribs.length === 2);

  // ── Add a photo: the second of two is refused ──
  await page.getByRole("button", { name: "+ Add photo" }).click();
  const add = page.getByRole("dialog", { name: "Add a photo" }), pick = (n) => add.locator("input[type=file]").setInputFiles(n.map((x) => ({ name: x + ".png", mimeType: "image/png", buffer: PIC })));
  await pick(["one"]); await pick(["two", "three"]); await add.getByRole("button", { name: "Add 3 photos" }).waitFor({ timeout: T }); await shot("2-add");
  await add.getByRole("button", { name: "Remove selected photo 3" }).click(); ok("a second pick adds, and one can be dropped", await add.getByRole("button", { name: "Add 2 photos" }).isVisible());
  mode.failInsertAt = seen.inserts + 2; seen.removed = []; await add.getByRole("button", { name: "Add 2 photos" }).click();
  await add.getByRole("button", { name: "Add 1 photo" }).waitFor({ timeout: T }); ok("a refused photo keeps the sheet with only the one that did not go up", true);
  ok("the refused photo's file is taken back down", seen.removed.length === 1, seen.removed.length);
  await add.getByRole("button", { name: "Add 1 photo" }).click(); await add.waitFor({ state: "hidden", timeout: T }); ok("trying again adds it once", contribs.length === 4, contribs.length);
  }

  // ── the area page's viewer ──
  if (process.env.PROBE_PART !== "route") {
  await page.goto(BASE + "?route=" + ROUTE, { waitUntil: "commit", timeout: 60000 });
  await page.locator("[data-cm-route-trail]").getByText("Probe Wall").first().click({ timeout: 60000 }).catch(async (e) => { await shot("0-stuck"); throw e; });
  await page.getByRole("button", { name: /^Open photo 1 of 4/ }).click({ timeout: T }).catch(async (e) => { await shot("0-stuck"); throw e; });
  const av = page.getByRole("dialog", { name: "Photo viewer" }); await av.getByText("1 of 4").waitFor({ timeout: T });
  await av.getByRole("button", { name: "Report" }).click(); const sheet = page.getByRole("dialog").filter({ hasText: /Report/ }).last(); await sheet.waitFor({ timeout: T }); await page.waitForTimeout(300); await shot("3-area-report");
  ok("Report opens over the viewer", await page.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !e.closest("[data-sheet=viewer]"); }));
  await sheet.getByRole("button", { name: /Close|Cancel/ }).first().click(); await page.waitForTimeout(400); ok("closing the report returns to the photo", await av.isVisible());
  await av.getByRole("region").focus(); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(900); ok("one arrow press inside the swiper moves one photo", await av.getByText("2 of 4").isVisible());
  ok("your own offers Remove, not Report", await av.getByRole("button", { name: "Remove" }).isVisible() && !(await av.getByRole("button", { name: "Report" }).isVisible()));
  await av.getByRole("button", { name: "+ Add a caption" }).click(); const box = av.getByRole("textbox"); await box.fill("The left side"); await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(500); ok("an arrow typed in the caption stays there", await av.getByText("2 of 4").isVisible()); await shot("4-area-caption");
  await av.getByRole("button", { name: "Save caption" }).click(); await av.getByText("Caption saved").waitFor({ timeout: T }); ok("the caption is sent", seen.captions[0] === "The left side");
  await av.getByRole("button", { name: "Next photo" }).click(); await av.getByText("3 of 4").waitFor({ timeout: T }); await page.waitForTimeout(800);
  await av.getByRole("button", { name: "Report" }).click(); await av.getByRole("button", { name: "Not this route" }).click(); await av.getByRole("status").waitFor({ timeout: T }); ok("a route photo's report is filed", seen.reports.length === 1); await shot("5-area-route-report");
  await av.getByRole("button", { name: "Previous photo" }).click(); await av.getByText("2 of 4").waitFor({ timeout: T }); await page.waitForTimeout(800);
  await av.getByRole("button", { name: "Remove" }).click(); await page.getByRole("button", { name: "Remove photo" }).click({ timeout: T }); await page.getByRole("button", { name: /^Open photo 1 of 3/ }).waitFor({ timeout: T }); ok("your area photo comes down", seen.topoDeletes === 1);
  }
} catch (e) { ok("the walk finished", false, String(e.message).slice(0, 700)); }
finally { if (browser) await browser.close(); server.kill(); }
console.log(bad ? `${bad} FAILED` : "all passed"); process.exit(bad ? 1 : 0);
