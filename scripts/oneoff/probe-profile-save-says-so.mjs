// Does Edit profile say it saved? Drives the real editor signed in as a made-up climber through three saves: one slowed so
// "Saving your profile…" can be seen, one the server refuses, and one whose zip code alone is refused.
// Every Supabase call is answered here, so it never touches the database.
//   node scripts/oneoff/probe-profile-save-says-so.mjs
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { openFromMenu } from "../lib/menu-screens.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-profile-save-says-so.mjs");
const port = 5397, base = `http://127.0.0.1:${port}/Climbing-App/`, log = console.log;
const SHOT = (process.env.CLAUDE_JOB_DIR ? process.env.CLAUDE_JOB_DIR + "/tmp" : "/tmp") + "/saving.png";
let bad = 0; const want = (ok, what) => { if (!ok) bad++; log(ok ? "ok   " : "FAIL ", what); };
const server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
const UID = "00000000-0000-4000-8000-0000000000aa", b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 86400;
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "probe@example.com", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", exp }) + ".x", refresh_token: "x", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
const row = { id: UID, name: "Probe Climber", username: "probeclimber", bio: "", location: "Seattle, WA", availability: ["Weekends"], disciplines: ["Sport"], sport_grade: "5.10a", level: "Intermediate", onboarded: true, skills: [], certifications: [], created_at: "2026-01-01T00:00:00Z" };
let browser, page;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 1000)); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
  page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  page.on("pageerror", e => { bad++; log("pageerror", e.message.slice(0, 200)); });
  await page.addInitScript(({ key, value }) => {
    localStorage.setItem(key, value);
    window.__said = []; new MutationObserver(() => document.querySelectorAll('body > [role="status"]').forEach(e => { const t = e.textContent; if (t && window.__said[window.__said.length - 1] !== t) window.__said.push(t); })).observe(document, { childList: true, subtree: true, characterData: true });
  }, { key: STORAGE_KEY, value: JSON.stringify(session) });
  let mode = "slow";
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" }, body: JSON.stringify(body) });
  await page.route(/supabase\.co\//, async r => {
    const q = r.request(), u = q.url(), m = q.method(), one = /vnd\.pgrst\.object/.test(q.headers().accept || "");
    if (m === "OPTIONS") return json(r, {});
    if (/\/auth\/v1\/user/.test(u)) return json(r, user);
    if (/rpc\/my_profile/.test(u)) return json(r, one ? row : [row]);
    if (/\/rest\/v1\/profiles\?/.test(u)) {
      if (m === "PATCH") { if (mode === "refused") return json(r, { message: "boom", code: "XX000" }, 400); await new Promise(z => setTimeout(z, 1500)); Object.assign(row, q.postDataJSON()); }
      return json(r, one ? row : [row]);
    }
    if (/\/rest\/v1\/profile_zips/.test(u) && m !== "GET" && mode === "zip") return json(r, { message: "boom", code: "XX000" }, 400);
    return json(r, one ? null : []);
  });
  await page.goto(base, { waitUntil: "load", timeout: 120000 }); await page.waitForTimeout(5000);
  await openFromMenu(page, "Profile"); await page.waitForTimeout(2500);
  const save = async (m, zip) => {
    mode = m;
    await page.getByRole("button", { name: "Edit profile", exact: true }).first().click({ timeout: 10000 });
    const box = page.locator("textarea").first(); await box.waitFor({ timeout: 20000 }); await box.fill("bio " + m);
    if (zip) await page.getByLabel("Your zip code").fill(zip);
    await page.evaluate(() => { window.__said = []; });
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.waitForTimeout(700); if (m === "slow") await page.screenshot({ path: SHOT });
    await page.waitForTimeout(3000);
    const said = await page.evaluate(() => window.__said); log(m, JSON.stringify(said)); return said;
  };
  let s = await save("slow"); want(s[0] === "Saving your profile…" && s[s.length - 1] === "Profile saved", "a save that works says it is saving, then saved");
  s = await save("refused"); want(!s.includes("Profile saved") && s.some(t => /cloud sync failed/.test(t)), "a refused save never says saved");
  s = await save("zip", "98101"); want(!s.includes("Profile saved") && /but not your zip code/.test(s[s.length - 1]), "a refused zip is named");
} catch (e) { bad++; log("ERROR", e.message); if (page) await page.screenshot({ path: SHOT.replace("saving", "error") }).catch(() => {}); }
finally {
  if (browser) await browser.close().catch(() => {});
  server.kill();
}
process.exit(bad ? 1 : 0);
