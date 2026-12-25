// HAND-RUN PROBE (photos, 2026-12-25): photos on the PROFILE, in a GROUP and in a DM, in the real app as a signed-in
// climber, with NO database: every Supabase request is answered here. It also checks that a photo nothing shows any
// more is handed back for deletion, and one still shown is not (my_unused_photos, 0688, is played by unused()).
// Run: node scripts/oneoff/probe-photo-owners.mjs   PROBE_PART=profile|group|dm runs one; PROBE_KEEP, PROBE_OUT, PROBE_PORT
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { openFromMenu } from "../lib/menu-screens.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";

assertQuietBox("probe-photo-owners.mjs");
const OUT = process.env.PROBE_OUT || path.resolve("probe-out"); fs.mkdirSync(OUT, { recursive: true });
const PORT = Number(process.env.PROBE_PORT) || 5514, SB = "https://probe.supabase.co", BASE = `http://127.0.0.1:${PORT}/Climbing-App/`;
const POLICY = fs.readFileSync("lib/policy.js", "utf8").match(/POLICY_VERSION = "([^"]+)"/)[1];
const ME = "11111111-2222-4333-8444-555555555555", PAL = "99999999-2222-4333-8444-555555555555", GID = "dddddddd-0000-4000-8000-000000000001";
const PIC = fs.readFileSync("public/" + fs.readdirSync("public").find((f) => /\.png$/.test(f)));
const pub = (k) => `${SB}/storage/v1/object/public/topo-photos/${k}`;
const me = { id: ME, username: "probe", name: "Probe Climber", show_name: true, avatar: pub(`${ME}/old-face.jpg`), photos: [pub(`${ME}/strip-a.jpg`)], photos_public: true, disciplines: ["trad"], created_at: "2026-01-01T00:00:00Z", terms_accepted_version: POLICY, terms_accepted_at: "2026-12-24T00:00:00Z", onboarded_at: "2026-01-01T00:00:00Z" };
const pal = { id: PAL, username: "pal", name: "Pal", public_name: "Pal", show_name: true, avatar: "" };
const group = { id: GID, name: "Probe Group", blurb: "", location: "Index", region: "Washington", area_id: "probe_wall", home_area: { name: "Index" }, disciplines: ["trad"], avatar_url: null, cover_url: pub(`${ME}/old-cover.jpg`), policy: "open", event_policy: "anyone", visibility: "public", join_questions: [], rules: [], invite_policy: "members", links: [], created_by: ME, created_at: "2026-01-01T00:00:00Z" };
let posts = [], dms = [{ id: "eeeeeeee-0000-4000-8000-000000000001", sender_id: PAL, recipient_id: ME, body: "The crux", image_url: "data:image/png;base64," + PIC.toString("base64"), created_at: "2026-12-24T10:00:00Z", read_at: null, sender: pal, recipient: me }];
const removed = []; let uploads = 0; const mode = { failPost: false };
const unused = (keys) => { const held = JSON.stringify([me.avatar, me.photos, group.avatar_url, group.cover_url, posts]); return keys.filter((k) => !held.includes(k)); };
const exp = Math.floor(Date.now() / 1000) + 7200, b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const user = { id: ME, aud: "authenticated", role: "authenticated", email: "probe@example.test", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: ME, role: "authenticated", exp, aud: "authenticated" })}.x`, refresh_token: "r", expires_in: 7200, expires_at: exp, token_type: "bearer", user };
let bad = 0; const ok = (name, pass, d) => { if (!pass) bad++; console.log((pass ? "PASS " : "FAIL ") + name + (d !== undefined ? " — " + d : "")); };

const server = process.env.PROBE_KEEP ? { on() {}, kill() {} } : spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_SUPABASE_URL: SB, VITE_SUPABASE_ANON_KEY: "probe", VITE_USE_DB: "true" } });
let up = true; server.on("exit", () => { up = false; });
let browser;
try {
  for (let i = 0; ; i++) { if (!up || i > 200) throw new Error("vite did not start on " + PORT); try { if ((await fetch(BASE)).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 300)); }
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(([s]) => localStorage.setItem("climbmatch-auth", JSON.stringify(s)), [session]);
  const page = await ctx.newPage(); page.on("pageerror", (e) => ok("no page error", false, e.message));
  await page.route(SB + "/**", async (r) => {
    const q = r.request(), u = new URL(q.url()), m = q.method(), p = u.pathname.replace("/rest/v1", "");
    const json = (b, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "content-range": "0-0/1" }, body: JSON.stringify(b) });
    const one = /vnd\.pgrst\.object/.test(q.headers().accept || ""), rows = (a) => json(one ? a[0] || null : a);
    if (m === "OPTIONS") return r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (p.startsWith("/auth/v1/")) return json(p.endsWith("/user") ? user : session);
    if (p.startsWith("/storage/")) {
      if (m === "GET") return r.fulfill({ status: 200, contentType: "image/png", body: PIC });
      if (m === "DELETE") { removed.push(...(q.postDataJSON().prefixes || [])); return json([]); }
      uploads++; return json({ Key: "x", Id: "x" });
    }
    if (p === "/rpc/my_unused_photos") return json(unused(q.postDataJSON().p_keys));
    if (p === "/profiles" && m === "PATCH") { Object.assign(me, q.postDataJSON()); return rows([me]); }
    if (p === "/rpc/my_profile") return rows([me]);
    if (p === "/profiles") return rows([me, pal].filter((x) => u.search.includes(x.id)));
    if (p === "/group_members") return rows([{ group_id: GID, user_id: ME, role: "owner", status: "active" }]);
    if (p === "/rpc/group_member_counts") return json([{ group_id: GID, member_count: 1 }]);
    if (p === "/groups") { if (m === "PATCH") Object.assign(group, q.postDataJSON()); return rows([group]); }
    if (p === "/group_posts") {
      if (m === "POST") { if (mode.failPost) return json({ message: "violates row-level security", code: "42501" }, 403); const row = { id: `ffffffff-0000-4000-8000-00000000000${posts.length + 1}`, created_at: new Date().toISOString(), group_post_reactions: [], moderation: "visible", ...[].concat(q.postDataJSON())[0] }; posts = [row, ...posts]; return json(one ? row : [row], 201); }
      if (m === "DELETE") { const id = u.searchParams.get("id").slice(3), gone = posts.filter((x) => x.id === id); posts = posts.filter((x) => x.id !== id); return json(gone); }
      return rows(posts);
    }
    if (p === "/messages") { if (m === "POST") { const row = { id: "eeeeeeee-0000-4000-8000-000000000002", created_at: new Date().toISOString(), ...[].concat(q.postDataJSON())[0] }; dms.push(row); return json(one ? row : [row], 201); } return rows([...dms].reverse()); }
    return json(one ? null : []);
  });
  const T = 20000, part = (n) => !process.env.PROBE_PART || process.env.PROBE_PART === n;
  const shot = (n) => page.screenshot({ path: path.join(OUT, n + ".png") });
  const step = async (n, f) => { if (!part(n)) return; try { await page.goto(BASE, { waitUntil: "commit", timeout: 60000 }); await page.locator('[role="banner"] button[aria-label^="Menu"]').waitFor({ timeout: 60000 }); await f(); } catch (e) { await shot(n + "-stuck"); ok(n + " walk finished", false, String(e.message).slice(0, 500)); } };
  const file = (n) => ({ name: n + ".png", mimeType: "image/png", buffer: PIC });
  const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await page.waitForTimeout(150); } return false; };

  await step("profile", async () => {
    await openFromMenu(page, "Profile");
    const strip = page.getByRole("button", { name: /^Open photo \d/ });
    await strip.first().waitFor({ timeout: T }); await strip.first().scrollIntoViewIfNeeded();
    await page.locator('label[aria-label="Add photo"] input').setInputFiles(file("new")); ok("a strip photo is added", await until(async () => (await strip.count()) === 2 && me.photos.length === 2));
    await shot("profile-strip"); await strip.first().click(); const v = page.getByRole("dialog", { name: "Photo viewer" });
    await v.getByRole("textbox").fill("On the summit"); await v.getByRole("button", { name: "Save description" }).click(); await v.getByText("Description saved").waitFor({ timeout: T }); await shot("profile-viewer");
    ok("its description is stored", Object.values(me.photo_alts || {})[0] === "On the summit");
    const gone = me.photos[0]; await v.getByRole("button", { name: "Remove photo" }).click(); ok("it comes off, and its file goes", await until(() => me.photos.length === 1 && removed.some((k) => gone.endsWith(k))));
    await page.getByRole("button", { name: /Edit profile/ }).first().click(); const inp = page.locator("#ep-photo input[type=file]"); await inp.waitFor({ state: "attached", timeout: T }); await inp.setInputFiles(file("face"));
    ok("a new profile photo is saved and the OLD file goes", await until(() => !me.avatar.includes("old-face") && removed.includes(`${ME}/old-face.jpg`)), removed.join(" "));
    ok("the photo now showing keeps its file", !removed.some((k) => me.avatar.endsWith(k))); await page.waitForTimeout(500); await shot("profile-edit");
  });

  await step("group", async () => {
    await openFromMenu(page, "Groups"); await page.getByText("Probe Group").first().click({ timeout: T });
    const pics = page.locator('input[type=file][multiple]');
    const ta = page.locator("textarea").first(); if (!(await ta.isVisible().catch(() => false))) await page.getByText(/Write something|Share|Start a post|New post|Post something/).first().click({ timeout: T });
    await ta.fill("Look at this"); await pics.first().setInputFiles([file("a"), file("b")]); await page.getByText("Photos · 2 of").waitFor({ timeout: T }); await shot("group-composer");
    mode.failPost = true; const n0 = removed.length; await page.getByRole("button", { name: "Post", exact: true }).click(); ok("a refused post keeps the draft and its photos, and takes the files down", await until(async () => removed.length === n0 + 2 && (await page.getByText("Photos · 2 of").count()) > 0), removed.length - n0);
    mode.failPost = false; await page.getByRole("button", { name: "Post", exact: true }).click(); ok("posting again works", await until(() => posts.length === 1 && posts[0].photos.length === 2)); await page.waitForTimeout(900); await shot("group-post");
    const pics2 = posts[0].photos.slice(); await page.getByRole("button", { name: /options/i }).first().click({ timeout: T }); await page.getByText("Delete post").click(); await page.getByRole("button", { name: "Delete post" }).last().click({ timeout: T });
    ok("deleting the post deletes its files", await until(() => posts.length === 0 && pics2.every((x) => removed.some((k) => x.endsWith(k)))));
    await page.getByText("About", { exact: true }).first().click(); await page.getByRole("button", { name: /Edit|settings/i }).first().click({ timeout: T }); await page.getByRole("dialog", { name: "Group settings" }).waitFor({ timeout: T });
    await page.locator('input[type=file][aria-label*="cover photo"]').setInputFiles(file("c1")); const busy = () => page.getByText("Uploading…").count(); await until(async () => !(await busy())); await page.waitForTimeout(400);
    ok("a picture not yet saved leaves the one the group shows alone", !removed.includes(`${ME}/old-cover.jpg`)); const n1 = removed.length;
    await page.locator('input[type=file][aria-label*="cover photo"]').setInputFiles(file("c2")); ok("changing your mind takes the unsaved one down", await until(() => removed.length === n1 + 1)); await shot("group-form");
    await page.getByRole("dialog", { name: "Group settings" }).getByRole("button", { name: /^Save/ }).click(); ok("saving swaps the cover and the OLD file goes", await until(() => !group.cover_url.includes("old-cover") && removed.includes(`${ME}/old-cover.jpg`)));
    await shot("group-after-save"); ok("the cover now showing keeps its file", !group.cover_url.includes("old-cover") && !removed.some((k) => group.cover_url.endsWith(k)));
  });

  await step("dm", async () => {
    await page.locator('[role="banner"] button[aria-label^="Messages"]').click(); await page.getByText("Pal").first().click({ timeout: T });
    const pic = page.getByRole("button", { name: /^Open photo full screen/ }); await pic.first().waitFor({ timeout: T }); await pic.first().click();
    const v = page.getByRole("dialog", { name: "Photo viewer" }); await v.waitFor({ timeout: T }); ok("a photo opens full screen with who sent it", await v.getByText("Photo from Pal").isVisible()); ok("Save has the picture", /^data:image/.test((await v.getByRole("link", { name: "Save" }).getAttribute("href")) || "")); await shot("dm-viewer");
    await v.getByRole("button", { name: "Close photo" }).click();
    const inp = page.getByLabel("Attach a photo or video"); await inp.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a picture") }); ok("a file that is not a photo says so", await until(async () => (await page.getByRole("alert").count()) > 0));
    await inp.setInputFiles(file("mine")); await page.getByRole("button", { name: "Send photo" }).waitFor({ timeout: T }); await page.getByLabel("Describe this photo (optional)").fill("Topo of the wall"); await shot("dm-pending");
    ok("the earlier error is cleared", (await page.getByRole("alert").count()) === 0); await page.getByRole("button", { name: "Send photo" }).click();
    ok("it is sent once, with its description", await until(() => dms.length === 2 && dms[1].body === "Topo of the wall" && /^data:image/.test(dms[1].image_url))); await page.waitForTimeout(700); ok("and shows once in the chat", (await pic.count()) === 2, await pic.count()); await shot("dm-sent");
    ok("nothing from a chat goes to the public bucket", uploads === 0);
  });
} catch (e) { ok("the walk finished", false, String(e.message).slice(0, 700)); }
finally { if (browser) await browser.close(); server.kill(); }
console.log(bad ? `${bad} FAILED` : "all passed"); process.exit(bad ? 1 : 0);
