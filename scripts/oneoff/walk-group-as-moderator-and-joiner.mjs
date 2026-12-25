// THE GROUP SCREENS, driven in the real app as the OWNER (O), a MODERATOR (M) and somebody JOINING (J). The database half is
// verify-group-moderator-0679.mjs; this asks whether the screens offer each job and draw the right thing after it.
// Phone viewport, vite dev, throwaway accounts on the reserved .invalid domain, everything removed in `finally`.
//
//   node scripts/oneoff/walk-group-as-moderator-and-joiner.mjs [--moderator|--joiner|--bell|--owner|--settings|--upload|--member] [--anyway]
//
// Needs the service key and a DB slot.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { randomBytes } from "node:crypto";
import { SUPABASE_URL, anonKey, requireServiceKey } from "../lib/supabase-env.mjs";
import { POLICY_VERSION } from "../../lib/policy.js";

const URL = SUPABASE_URL, ANON = anonKey(), SERVICE = requireServiceKey();
let fail = 0;
const ok = (label, cond, detail) => { console.log(`${cond ? "  ok  " : "FAIL  "}${label}${cond || !detail ? "" : `  -- ${detail}`}`); if (!cond) fail++; };
const dead = (m) => { throw new Error("nothing was verified: " + m); };

async function admin(p, init = {}) {
  const r = await fetch(`${URL}/auth/v1/${p}`, { ...init, headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" } });
  return { status: r.status, json: await r.json().catch(() => null) };
}
async function makeUser(tag) {
  const stamp = `${process.pid.toString(36)}${randomBytes(4).toString("hex")}`;
  const email = `ui-grp${tag}-${stamp}@climbmatch-qa.invalid`, password = `Qa!${randomBytes(9).toString("hex")}Aa1`;
  const r = await admin("admin/users", { method: "POST", body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { name: "Probe " + tag, terms_version: POLICY_VERSION } }) });
  if (r.status >= 300 || !r.json || !r.json.id) dead(`could not create ${tag} (${r.status})`);
  const t = await fetch(`${URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  const b = await t.json().catch(() => ({}));
  if (!t.ok || !b.access_token) dead(`could not sign in as ${tag}`);
  return { id: r.json.id, tok: b.access_token, session: b };
}
const rows = (r) => (Array.isArray(r.json) ? r.json : []);
const svc = async (p, init = {}) => {
  const r = await fetch(`${URL}/rest/v1/${p}`, { ...init, headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers || {}) } });
  const text = await r.text(); let json = null; try { json = text ? JSON.parse(text) : null; } catch {}
  return { status: r.status, json, text };
};

assertQuietBox("walk-group-as-moderator-and-joiner.mjs");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 5437, base = `http://127.0.0.1:${PORT}/Climbing-App/`;
const J_ = (b) => ({ method: "POST", body: JSON.stringify(b) });
const put = async (t, b) => { const r = await svc(t, J_(b)); if (r.status >= 300) dead(`${t} (${r.status}) ${r.text.slice(0, 160)}`); return rows(r); };
const soon = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const made = [], groups = [];
let server, browser;
try {
  server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
  const up = (async () => { for (let i = 0; i < 90; i++) { try { if ((await fetch(base)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 1000)); } dead("dev server never came up"); })();
  const res = await Promise.allSettled(["Olive", "Morgan", "Sam", "Jules"].map(makeUser));
  res.forEach((r) => { if (r.status === "fulfilled") made.push(r.value); });
  const failed = res.find((r) => r.status === "rejected"); if (failed) throw failed.reason;
  const [O, M, S, J] = res.map((r) => r.value);
  // A username and a filled-in profile each: without them the setup steps cover the screen.
  await Promise.all([["olive", O], ["morgan", M], ["sam", S], ["jules", J]].map(([n, u]) => svc(`profiles?id=eq.${u.id}`, { method: "PATCH", body: JSON.stringify({ username: `${n}_${u.id.slice(0, 8)}`, location: "Bellingham, WA", disciplines: ["alpine", "trad"], trad_grade: "5.9", bio: "Walk account.", discoverable: false, show_on_ranks: false }) })));

  // A: PRIVATE group owned by O, M its moderator, S waiting to join, J a member.
  const A = crypto.randomUUID(), B = crypto.randomUUID(); groups.push(A, B);
  await put("groups", { id: A, name: "Walk Mod Club", created_by: O.id, policy: "approval", visibility: "private" });
  await put("group_members", [{ group_id: A, user_id: M.id, role: "moderator", status: "active" }, { group_id: A, user_id: J.id, role: "member", status: "active" }, { group_id: A, user_id: S.id, role: "member", status: "pending" }]);
  const [ev] = await put("group_events", { group_id: A, host: J.id, title: "Walk meetup", event_date: soon(6) });
  await put("group_event_rsvps", { event_id: ev.id, user_id: J.id });
  await put("comments", { user_id: J.id, target_id: "ge_" + ev.id, text: "walk event comment" });
  const [po] = await put("group_posts", { group_id: A, author: J.id, body: "walk post to take down" });
  await put("group_reports", { group_id: A, reporter: O.id, target_kind: "post", target_id: po.id, reported_user: J.id, reason: "Spam or scam", snapshot: "walk post to take down", status: "open" });
  // B: PUBLIC open group run by O alone, with a post of theirs. J joins it from its link.
  await put("groups", { id: B, name: "Walk Open Club", created_by: O.id, policy: "open", visibility: "public" });
  await put("group_posts", { group_id: B, author: O.id, body: "walk owner post" });
  await put("user_notices", { user_id: J.id, kind: "group_approved", title: "You’re in Walk Mod Club", body: "Your request to join was approved.", link: { group: A } });
  await up;

  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  const errs = [];
  const open = async (u, gid) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage(); page.setDefaultTimeout(60000);
    page.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
    await page.addInitScript(([k, v]) => { try { localStorage.setItem(k, v); } catch {} }, [STORAGE_KEY, JSON.stringify(sessionForStorage(u.session))]);
    await page.goto(`${base}?group=${gid}`, { waitUntil: "domcontentloaded", timeout: 180000 });
    return page;
  };
  const sees = async (page, text, ms = 45000) => { try { await page.getByText(text).last().waitFor({ state: "visible", timeout: ms }); return true; } catch { return false; } };
  const btn = (page, name, exact = true) => page.getByRole("button", { name, exact }).last();
  // The open group's own tabs: Your groups, under it, has an Events tab too.
  const tab = (page, name) => page.getByRole("dialog").locator(".cm-hscroll").getByRole("button", { name, exact: true }).click();
  const text = (page) => page.evaluate(() => document.body.innerText);

  // What covers the middle of the screen, and a picture, when a walk stops: a blocked tap names only "<div>".
  const pages = {};
  const why = async (n) => { const p = pages[n]; if (!p) return ""; const shot = path.join(process.env.CLAUDE_JOB_DIR || "/tmp", `walk-${n}.png`); await p.screenshot({ path: shot, timeout: 20000 }).catch(() => {}); return shot + " dialogs: " + (await p.evaluate(() => [...document.querySelectorAll("[role=dialog],[role=alertdialog]")].map((d) => d.getAttribute("aria-label") + " z" + getComputedStyle(d).zIndex).join("; ")).catch(() => "?")); };
  const moderator = async () => {
    const p = pages.moderator = await open(M, A);
    ok("M: the group opens", await sees(p, "Walk Mod Club", 120000));
    await tab(p, "Members");
    ok("M: the waiting request is on the Members tab", await sees(p, /wants to join/));
    ok("M: is not offered + Mod (owner only)", !/\+ Mod/.test(await text(p)));
    await btn(p, "Approve").click();
    ok("M: approving puts them on the roster", await sees(p, /Members · 4/i) && await sees(p, /sam_/));
    // remove, let back in, re-read: the removed copy used to outrank every later read of the roster
    await p.getByRole("button", { name: /^Remove .*sam/i }).last().evaluate((e) => e.click());
    await btn(p, "Remove from group").click();
    ok("M: removing them drops the count", await sees(p, /Members · 3/i));
    await put("group_members", { group_id: A, user_id: S.id, role: "member", status: "active" });
    await tab(p, "About"); await btn(p, "Make public").click(); await btn(p, "Make private").click();
    await btn(p, "Make public").waitFor();
    await tab(p, "Members");
    ok("M: a climber let back in is on the roster again without a reload", await sees(p, /Members · 4/i) && await sees(p, /sam_/),  (await p.getByRole("dialog").allInnerTexts()).join(" | ").slice(0, 700));

    await tab(p, "Discussion");
    ok("M: the report waits on the Discussion tab", await sees(p, /Reported · 1/i));
    await btn(p, "Remove post").click(); await p.getByRole("alertdialog").getByRole("button", { name: "Remove post" }).click();
    ok("M: the reported post is removed and the report closed", await sees(p, /Post removed/) && rows(await svc(`group_posts?id=eq.${po.id}&select=id`)).length === 0);

    await tab(p, "Events"); await p.getByRole("button", { name: /Walk meetup/ }).last().click();
    const sheet = p.getByRole("dialog", { name: "Event", exact: true });
    ok("M: the event thread shows the comment", await sees(p, "walk event comment"));
    await sheet.getByRole("button", { name: "Comment options" }).click(); await btn(p, "Remove comment").click();
    await p.getByRole("alertdialog").getByRole("button", { name: "Remove comment" }).click();
    let gone = false; for (let i = 0; i < 30 && !gone; i++) { gone = !!(rows(await svc(`comments?target_id=eq.ge_${ev.id}&select=deleted`))[0] || {}).deleted; if (!gone) await new Promise((r) => setTimeout(r, 1000)); }
    ok("M: a comment under somebody else's event comes down", gone);
    ok("M: is not offered Edit on somebody else's event", (await sheet.getByRole("button", { name: "Edit", exact: true }).count()) === 0);
    await sheet.getByRole("button", { name: "Cancel event" }).click();
    ok("M: the confirm says they are not the host and that people are told", await sees(p, /You’re not its host\. Everyone going is told/));
    await p.getByRole("alertdialog").getByRole("button", { name: "Cancel event" }).click();
    ok("M: somebody else's event is cancelled", await sees(p, "Event cancelled") && rows(await svc(`group_events?id=eq.${ev.id}&select=id`)).length === 0);
    const t = await text(p); ok("M: nothing reads undefined / NaN / [object Object]", !/undefined|NaN|\[object Object\]/.test(t));
  };
  const joiner = async () => {
    const p = pages.joiner = await open(J, B);
    ok("J: the shared link opens the group", await sees(p, "Walk Open Club", 90000), (await text(p)).slice(0, 400));
    await btn(p, "Join group").click();
    ok("J: joins", await sees(p, "Joined Walk Open Club"));
    await tab(p, "Members");
    ok("J: is on the roster once, by name, beside the owner", await sees(p, /Members · 2/i) && await sees(p, /jules_/) && await sees(p, /olive_/) && !/A climber\b/.test(await text(p)));
    ok("J: a plain member is offered no manager control", !/\+ Mod|Make private|Group settings/.test(await text(p)));
    await tab(p, "Discussion"); await sees(p, "walk owner post");
    await btn(p, "Post options").click(); await btn(p, "Report post").click();
    ok("J: a report on the only manager goes to ClimbMatch, not to them", await sees(p, /only one running this group/) && !/This group’s moderators/.test(await text(p)));
    };
  const bell = async () => {
    const p = pages.bell = await open(J, B); await sees(p, "Walk Open Club", 120000);
    await p.goto(base, { waitUntil: "domcontentloaded", timeout: 180000 });
    await p.getByRole("button", { name: /^Notifications/ }).first().click();
    ok("J: the bell says the request was approved", await sees(p, /You’re in Walk Mod Club/));
    await p.getByText(/You’re in Walk Mod Club/).last().click();
    ok("J: tapping it opens the group", await sees(p, "Discussion") && /Walk Mod Club/.test(await text(p)));
  };
  // THE OWNER'S OWN JOBS: settings, a moderator, a decline with a message, a ban and lifting it, an invite, handing the group over.
  // J reads the message and accepts the invite, agreeing to the rule O just wrote.
  const owner = async () => {
    const C = crypto.randomUUID(); groups.push(C);
    await put("groups", { id: C, name: "Walk Owner Club", created_by: O.id, policy: "approval", visibility: "private", location: "Squamish, BC" });
    await put("group_members", [M, S].map((u) => ({ group_id: C, user_id: u.id, role: "member", status: "active" })));
    await put("group_members", { group_id: C, user_id: J.id, role: "member", status: "pending" });
    await put("connections", { requester: O.id, addressee: J.id, status: "accepted" });
    const role = async (u) => { const m = rows(await svc(`group_members?group_id=eq.${C}&user_id=eq.${u.id}&select=role,status`))[0]; return m ? m.role + " " + m.status : "none"; };
    const becomes = async (f, want) => { let v; for (let k = 0; k < 40; k++) { v = await f(); if (v === want) return true; await new Promise((q) => setTimeout(q, 1000)); } return false; };
    const p = pages.owner = await open(O, C);
    ok("O: the group opens", await sees(p, "Walk Owner Club", 120000));
    await tab(p, "About"); await p.getByRole("button", { name: /^Group settings/ }).last().click();
    const form = p.getByRole("dialog", { name: "Group settings" });
    await form.getByLabel("Group name").fill("Walk Owner Club Two");
    await form.getByLabel("What is this group about? Who is it for?").fill("Walk about text");
    await form.getByRole("button", { name: "+ Add a rule" }).click(); await form.getByLabel("Rule 1", { exact: true }).fill("Helmets on");
    await form.getByRole("button", { name: "Save settings" }).click();
    ok("O: settings save", await sees(p, "Group settings saved"), (await text(p)).slice(-500));
    const g = rows(await svc(`groups?id=eq.${C}&select=name,blurb,rules,location,policy,visibility`))[0] || {};
    ok("O: ...as typed, with nothing else changed", g.name === "Walk Owner Club Two" && g.blurb === "Walk about text" && (g.rules || []).length === 1 && g.rules[0].title === "Helmets on" && g.location === "Squamish, BC" && g.policy === "approval" && g.visibility === "private", JSON.stringify(g));

    await tab(p, "Members"); await sees(p, /morgan_/);
    await p.locator("div").filter({ hasText: /morgan_/ }).filter({ has: p.getByRole("button", { name: "+ Mod" }) }).last().getByRole("button", { name: "+ Mod" }).click();
    ok("O: makes a member a moderator", await becomes(() => role(M), "moderator active"));

    await btn(p, "Decline").click();
    const dec = p.getByRole("dialog", { name: "Decline request" });
    await dec.getByLabel("Message to them (optional)").fill("Full until spring, sorry");
    await dec.getByRole("button", { name: "Decline request" }).click();
    ok("O: declines a request with a message", await sees(p, /Request declined/) && await role(J) === "none");

    await p.getByRole("button", { name: /^Remove .*sam/i }).last().evaluate((e) => e.click());
    const rem = p.getByRole("dialog", { name: "Remove member" });
    await rem.getByRole("checkbox").check(); await rem.getByLabel(/^Reason for the ban/).fill("walk reason");
    await rem.getByRole("button", { name: "Remove and ban" }).click();
    ok("O: bans a member", await sees(p, /^Banned /) && await role(S) === "none" && rows(await svc(`group_bans?group_id=eq.${C}&select=reason`)).length === 1);
    await p.getByRole("button", { name: /Show banned · 1/ }).click();
    ok("O: the ban list names them and the reason", await sees(p, "walk reason") && /sam_/.test(await text(p)));
    await btn(p, "Lift ban").click(); await p.getByRole("alertdialog").getByRole("button", { name: "Lift ban" }).click();
    ok("O: lifts the ban", await sees(p, "Ban lifted") && rows(await svc(`group_bans?group_id=eq.${C}&select=user_id`)).length === 0);

    await btn(p, "+ Invite").click();
    const inv = p.getByRole("dialog", { name: "Invite to group" });
    await inv.getByRole("button", { name: "Invite", exact: true }).click();
    ok("O: invites a friend", await inv.getByRole("button", { name: /Invited · undo/ }).waitFor().then(() => true, () => false) && await becomes(() => role(J), "member invited"));
    await inv.getByRole("button", { name: "Close" }).click();

    // J's side of both, on the Requests page.
    const q = pages.invitee = await open(J, "none");
    await q.goto(`${base}?push=requests`, { waitUntil: "domcontentloaded", timeout: 180000 });
    ok("J: the invite names the group under its new name", await sees(q, /to join Walk Owner Club Two/, 120000));
    await q.getByRole("button", { name: "✓ Accept" }).last().click();
    ok("J: accepting shows the rule first", await sees(q, "Helmets on"));
    const ask = q.getByRole("dialog").last(); await ask.getByRole("checkbox").check(); await ask.getByRole("button", { name: /Agree and join|Accept|Join/ }).last().click();
    ok("J: is in", await becomes(() => role(J), "member active"));
    await q.getByRole("button", { name: /^Notifications/ }).first().click();
    ok("J: the bell carries the message on the decline", await sees(q, /Full until spring, sorry/));

    await tab(p, "About"); await p.getByRole("button", { name: /^Group settings/ }).last().click();
    const opt = form.getByLabel("Member to make the owner").locator("option", { hasText: /morgan_/ });
    await form.getByLabel("Member to make the owner").selectOption(await opt.getAttribute("value"));
    await form.getByRole("button", { name: "Hand over" }).click(); await p.getByRole("alertdialog").getByRole("button", { name: "Hand it over" }).click();
    ok("O: hands the group over", await sees(p, /now owns Walk Owner Club Two/) && await role(M) === "owner active" && await role(O) === "moderator active");
    // The roster itself has to be on screen first, or "no + Mod button" is true of a page that has not drawn. Timed from there.
    await tab(p, "Members"); await p.getByText(/^Members · 3$/i).last().waitFor();
    const from = Date.now(); let owns = true;
    while (owns && Date.now() - from < 30000) { owns = /[+−] Mod\b/.test(await text(p)); if (owns) await new Promise((q) => setTimeout(q, 250)); }
    console.log(`      the owner's buttons were gone after ${Date.now() - from} ms`);
    ok("O: is no longer offered the owner's controls", !owns, await p.getByRole("button", { name: /Mod$/ }).allInnerTexts().then((t) => t.join(" | ")));
    await tab(p, "About"); await p.getByRole("button", { name: /^Group settings/ }).last().click(); await form.getByLabel("Group name").waitFor();
    ok("O: ...nor Delete or Hand over in settings, as a moderator", !/Delete this group|Hand the group over/.test(await form.innerText()));
    ok("O: nothing reads undefined / NaN / [object Object]", !/undefined|NaN|\[object Object\]/.test(await text(p)));
  };
  const ICON = path.join(ROOT, "public/icon-192.png");
  const openForm = async (p) => { await tab(p, "About"); await p.getByRole("button", { name: /^Group settings/ }).last().click(); const f = p.getByRole("dialog", { name: "Group settings" }); await f.getByLabel("Group name").waitFor(); return f; };
  // EVERY OTHER FIELD OF THE SETTINGS FORM: refused as it should be, saved as typed, seen by the people it is for, and cleared again.
  const settings = async () => {
    const D = crypto.randomUUID(); groups.push(D);
    await put("groups", { id: D, name: "Walk Settings Club", created_by: O.id, policy: "open", visibility: "public", location: "Squamish, BC" });
    await put("group_members", [{ group_id: D, user_id: M.id, role: "moderator", status: "active" }, { group_id: D, user_id: J.id, role: "member", status: "active" }]);
    const row = async () => rows(await svc(`groups?id=eq.${D}&select=*`))[0] || {};
    const p = pages.settings = await open(O, D);
    ok("F: the group opens", await sees(p, "Walk Settings Club", 120000));
    let f = await openForm(p);
    await f.getByLabel("Add the group’s cover photo").setInputFiles(ICON); await f.getByLabel("Change the group’s cover photo").waitFor();
    await f.getByLabel("Add the group’s avatar").setInputFiles(ICON); await f.getByLabel("Change the group’s avatar").waitFor();
    await f.getByRole("button", { name: "Search the catalog instead" }).click();
    await f.getByLabel("Search crags, peaks and areas").fill("Little Si"); await f.getByRole("button", { name: /^Little Si\b/ }).first().click();
    await f.getByRole("button", { name: /^Change where the group climbs, now Little Si/ }).waitFor();
    await f.getByLabel("Town the group is based in").fill("North Bend, WA");
    await f.getByRole("button", { name: "Colour: Orange" }).click();
    await f.getByLabel("Announcement", { exact: true }).fill("walk announcement");
    await f.getByLabel("Welcome message").fill("walk welcome");
    await f.getByLabel("What to call moderators").fill("Crew lead");
    for (const d of ["Sport", "Ice"]) await f.getByRole("button", { name: d, exact: true }).click();
    await f.getByRole("button", { name: /^Approval required/ }).click();
    await f.getByRole("button", { name: "+ Add a question" }).click(); await f.getByLabel("Question 1", { exact: true }).fill("Hardest lead?"); await f.getByRole("checkbox").check();
    await f.getByRole("button", { name: "+ Add a question" }).click(); await f.getByLabel("Question 2", { exact: true }).fill("Own a rope?");
    await f.getByRole("button", { name: "Multiple choice" }).last().click(); await f.getByLabel("Answer choice 1 for question 2").fill("Yes");
    await f.getByRole("button", { name: "Moderators only" }).first().click(); await f.getByRole("button", { name: "Moderators only" }).last().click();
    await f.getByRole("button", { name: "Add a link" }).click(); await f.getByLabel("Link 1 label").fill("Our site"); await f.getByLabel("Link 1 address").fill("http://example.org");
    const save = f.getByRole("button", { name: "Save settings" });
    await save.click(); ok("F: one answer to choose from is refused, in words", await sees(p, /needs at least two answers/));
    await f.getByLabel("Answer choice 2 for question 2").fill("No");
    await save.click(); ok("F: an http:// link is refused, in words", await sees(p, /must start with https/));
    ok("F: ...and nothing was saved by either", (await row()).announcement === null);
    await f.getByLabel("Link 1 address").fill("example.org/walk");
    await save.click(); ok("F: it saves", await sees(p, "Group settings saved"), (await text(p)).slice(-400));
    const g = await row();
    const want = { accent: "#f0883e", announcement: "walk announcement", welcome_text: "walk welcome", mod_title: "Crew lead", location: "North Bend, WA", region: "Washington", policy: "approval", visibility: "public", invite_policy: "mods", event_policy: "mods", name: "Walk Settings Club" };
    for (const [k, v] of Object.entries(want)) ok(`F: ${k} is stored as chosen`, g[k] === v, JSON.stringify(g[k]));
    ok("F: the catalog place gives it a point", !!g.area_id && typeof g.lat === "number", JSON.stringify([g.area_id, g.lat]));
    ok("F: disciplines", JSON.stringify(g.disciplines) === '["Sport","Ice"]', JSON.stringify(g.disciplines));
    ok("F: the link, with https in front", JSON.stringify(g.links) === JSON.stringify([{ url: "https://example.org/walk", label: "Our site" }]) || (g.links || []).some((l) => l.url === "https://example.org/walk" && l.label === "Our site"), JSON.stringify(g.links));
    const Q = g.join_questions || []; ok("F: both questions", Q.length === 2 && Q[0].prompt === "Hardest lead?" && Q[0].required === true && Q[1].type === "choice" && Q[1].required === false && (Q[1].options || []).join() === "Yes,No", JSON.stringify(Q));
    for (const k of ["cover_url", "avatar_url"]) { const u = g[k] ? await fetch(g[k]) : null; ok(`F: ${k} is a picture that opens`, !!u && u.ok && /^image\//.test(u.headers.get("content-type") || ""), JSON.stringify(g[k])); }
    f = await openForm(p);
    ok("F: reopened, the form holds what was saved", await f.getByLabel("Announcement", { exact: true }).inputValue() === "walk announcement" && await f.getByLabel("Link 1 address").inputValue() === "https://example.org/walk" && await f.getByLabel("Answer choice 2 for question 2").inputValue() === "No" && await f.getByRole("button", { name: "Colour: Orange" }).getAttribute("aria-pressed") === "true");
    await f.getByRole("button", { name: "Close", exact: true }).click();

    // A plain member sees each of them, and is offered neither thing kept for moderators.
    const m = pages.settingsMember = await open(J, D);
    ok("F: a member sees the announcement", await sees(m, "walk announcement", 120000));
    await tab(m, "Discussion"); ok("F: ...the welcome note", await sees(m, "walk welcome"));
    ok("F: ...and no + Invite, now that only moderators invite", (await m.getByRole("button", { name: "+ Invite" }).count()) === 0);
    await tab(m, "Members"); ok("F: ...the moderators' own title", await sees(m, "Crew lead"));
    await tab(m, "Events"); ok("F: ...no Create event, and why", (await m.getByRole("button", { name: /Create event/ }).count()) === 0 && await sees(m, /organizers? and moderators|moderators/i));
    await tab(m, "About"); await sees(m, "Our site");
    ok("F: ...the link, the place and the town", await m.getByRole("link", { name: /Our site/ }).getAttribute("href") === "https://example.org/walk" && await sees(m, "Climbs around Little Si") && await sees(m, "Based in North Bend, WA"));

    // S asks to join and has to answer.
    const a = pages.settingsAsker = await open(S, D);
    await sees(a, "Walk Settings Club", 120000); await btn(a, "Request to join").click();
    const ask = a.getByRole("dialog", { name: /^Ask to join/ });
    await ask.getByRole("button", { name: "Send request" }).click();
    ok("F: a required question has to be answered", await sees(a, "Please answer: Hardest lead?"));
    await ask.getByLabel("Hardest lead?").fill("5.9 at Index"); await ask.getByRole("radio", { name: "No", exact: true }).click(); await ask.getByRole("button", { name: "Send request" }).click();
    ok("F: the request goes in", await sees(a, /Request sent/));
    await p.reload({ waitUntil: "domcontentloaded", timeout: 180000 }); await sees(p, "Walk Settings Club", 120000);
    if (!(await p.locator(".cm-hscroll").getByRole("button", { name: "Members", exact: true }).count())) await p.goto(`${base}?group=${D}`, { waitUntil: "domcontentloaded", timeout: 180000 });
    await tab(p, "Members"); ok("F: the owner reads both answers", await sees(p, "5.9 at Index", 90000) && /Own a rope\?/.test(await text(p)));

    // ...and everything optional comes off again.
    f = await openForm(p);
    for (const b of ["Remove the group’s cover photo", "Remove the group’s avatar", "Remove link 1", "Remove question 2", "Remove question 1", "Colour: picked from the name"]) await f.getByRole("button", { name: b }).click();
    for (const l of ["Welcome message", "What to call moderators"]) await f.getByLabel(l).fill("");
    await f.getByLabel("Announcement", { exact: true }).fill("");
    await f.getByRole("button", { name: /^Change where the group climbs/ }).click(); await f.getByRole("button", { name: /Enter a place yourself/ }).click();
    await f.getByRole("button", { name: "Save settings" }).click(); ok("F: a typed place needs its name", await sees(p, "Name the place the group climbs."));
    await f.getByLabel("Place name").fill("Squamish"); await f.getByLabel("State or province").selectOption("BC");
    await f.getByRole("button", { name: "Save settings" }).click(); ok("F: clearing saves", await sees(p, "Group settings saved"));
    const e = await row();
    ok("F: ...every optional field is empty", ["cover_url", "avatar_url", "accent", "announcement", "welcome_text", "mod_title", "area_id", "lat"].every((k) => e[k] === null) && !(e.links || []).length && !(e.join_questions || []).length, JSON.stringify(e).slice(0, 800));
    ok("F: ...and the typed place is filed under its province", e.location === "Squamish, BC" && e.region === "British Columbia", JSON.stringify([e.location, e.region]));
    ok("F: nothing reads undefined / NaN / [object Object]", !/undefined|NaN|\[object Object\]/.test(await text(p)));
  };
  // A PHOTO STILL UPLOADING when the form is closed or saved: the finished upload must not write into a form that is gone.
  const upload = async () => {
    const E = crypto.randomUUID(); groups.push(E);
    await put("groups", { id: E, name: "Walk Upload Club", created_by: O.id, policy: "open", visibility: "private", location: "Squamish, BC" });
    const p = pages.upload = await open(O, E); await sees(p, "Walk Upload Club", 120000);
    let sent = 0, done = 0;
    await p.route(/storage\/v1\/object\/topo-photos/, async (rt) => { if (rt.request().method() !== "POST") return rt.continue(); sent++; await new Promise((q) => setTimeout(q, 6000)); await rt.continue(); });
    p.on("response", (x) => { if (/storage\/v1\/object\/topo-photos/.test(x.url()) && x.request().method() === "POST") done++; });
    const until = async (g) => { for (let k = 0; k < 120 && !g(); k++) await new Promise((q) => setTimeout(q, 500)); return g(); };
    let f = await openForm(p);
    await f.getByLabel("Add the group’s avatar").setInputFiles(ICON); await until(() => sent === 1);
    const save = f.getByRole("button", { name: /Save settings|Uploading/ }).last();
    ok("U: Save waits while a photo uploads", await save.isDisabled());
    await f.getByRole("button", { name: "Close", exact: true }).click();
    ok("U: (control) the upload finished after the form closed", await until(() => done === 1)); await new Promise((q) => setTimeout(q, 3000));
    ok("U: the closed form stays closed and the page stands", (await p.getByRole("dialog", { name: /^Group (details|settings)$/ }).count()) === 0 && /Walk Upload Club/.test(await text(p)), (await text(p)).slice(0, 300));
    f = await openForm(p); await f.getByLabel("Add the group’s avatar").setInputFiles(ICON); await f.getByLabel("Change the group’s avatar").waitFor();
    await f.getByRole("button", { name: "Save settings" }).click();
    ok("U: saved once it is in, the photo is kept", await sees(p, "Group settings saved") && !!(rows(await svc(`groups?id=eq.${E}&select=avatar_url`))[0] || {}).avatar_url);
  };
  // A MEMBER'S DAY: what a slow read says, whose box a draft is in, a post that fails, and an event made, repeated and extended.
  const member = async () => {
    const X = crypto.randomUUID(), Y = crypto.randomUUID(); groups.push(X, Y);
    await put("groups", [X, Y].map((id, i) => ({ id, name: ["Walk Quiet Club", "Walk Loud Club"][i], created_by: O.id, policy: "open", event_policy: "anyone", visibility: i ? "public" : "private", location: "Squamish, BC" })));
    await put("group_members", [X, Y].map((g) => ({ group_id: g, user_id: J.id, role: "member", status: "active" })));
    await put("group_posts", { group_id: X, author: O.id, body: "walk quiet post" });
    const [area] = rows(await svc("areas?name=eq.Little%20Si&select=id&limit=1")); if (!area) dead("no Little Si in the catalog");
    const p = pages.member = await open(J, "none"); await sees(p, /Home|Climbs/, 120000);
    // SLOW READS: held until the screen has been read.
    let hold = true; const held = [];
    await p.route(/rest\/v1\/group_(posts|events)\?/, async (rt) => { if (rt.request().method() === "GET" && hold) await new Promise((q) => held.push(q)); await rt.continue().catch(() => {}); });
    await p.goto(`${base}?group=${X}`, { waitUntil: "domcontentloaded", timeout: 180000 });
    await sees(p, "Walk Quiet Club", 120000);
    await tab(p, "Discussion"); await p.getByLabel("Post to the group").waitFor();
    ok("P: a discussion still loading says so, not \"No posts yet\"", held.length > 0 && !/No posts yet/.test(await text(p)) && /Loading posts/.test(await text(p)));
    await tab(p, "Events"); ok("P: ...and so do its events", !/No events scheduled/.test(await text(p)) && /Loading events/.test(await text(p)));
    hold = false; held.forEach((q) => q());
    await tab(p, "Discussion"); ok("P: ...then the post", await sees(p, "walk quiet post"));

    const box = p.getByLabel("Post to the group");
    await box.fill("walk private words"); await p.getByRole("group", { name: "Topic (optional)" }).getByRole("button").first().click();
    await p.getByRole("dialog").getByRole("button", { name: "Back", exact: true }).last().click();
    const to = async (name) => { await p.getByRole("button", { name: new RegExp("^" + name) }).last().click(); await tab(p, "Discussion"); await box.waitFor(); };
    if (!(await p.getByRole("button", { name: /^Walk Loud Club/ }).count())) await p.getByRole("button", { name: "Your groups", exact: true }).click();
    await to("Walk Loud Club");
    ok("P: a draft stays in the group it was typed in", (await box.inputValue()) === "" && (await p.getByRole("group", { name: "Topic (optional)" }).locator('[aria-pressed="true"]').count()) === 0, await box.inputValue());
    await p.getByRole("dialog").getByRole("button", { name: "Back", exact: true }).last().click(); await to("Walk Quiet Club");
    ok("P: ...and is still there on the way back", (await box.inputValue()) === "walk private words");
    // a post that fails, with more typed while it was on its way
    await p.route(/rest\/v1\/group_posts/, async (rt) => { if (rt.request().method() !== "POST") return rt.fallback(); await new Promise((q) => setTimeout(q, 3000)); await rt.fulfill({ status: 400, contentType: "application/json", body: '{"message":"no"}' }); });
    await btn(p, "Post").click(); ok("P: posting says so", await sees(p, "Posting…", 2500)); await box.fill("typed since");
    ok("P: a failed post comes back without losing what was typed since", await sees(p, /back in the box/) && (await box.inputValue()) === "walk private words\n\ntyped since", await box.inputValue());
    await p.unroute(/rest\/v1\/group_posts/); await box.fill("walk second try"); await btn(p, "Post").click();
    let n = 0; for (let k = 0; k < 30 && !n; k++) { n = rows(await svc(`group_posts?group_id=eq.${X}&author=eq.${J.id}&select=id`)).length; if (!n) await new Promise((q) => setTimeout(q, 1000)); }
    ok("P: ...and posts once", n === 1, String(n));

    // AN EVENT: two quick taps, a slow save, one series.
    await tab(p, "Events"); await btn(p, "+ Create event").click();
    const f = p.getByRole("dialog", { name: "Event details" });
    await f.getByLabel("Title", { exact: true }).fill("Walk series"); await f.getByLabel("Event date").fill(soon(5)); await f.getByLabel("Time", { exact: true }).fill("7am");
    await f.getByLabel("Find the crag, peak or area").fill("Little Si"); await f.getByRole("button", { name: /^Little Si\b/ }).first().click(); await f.getByText("Little Si", { exact: true }).waitFor();
    await f.getByRole("button", { name: "Monthly", exact: true }).click();
    await p.route(/rest\/v1\/group_events/, async (rt) => { if (rt.request().method() === "POST") await new Promise((q) => setTimeout(q, 2500)); await rt.continue(); });
    await f.locator("button").last().evaluate((b) => { b.click(); setTimeout(() => b.click(), 400); });
    const sheet = p.getByRole("dialog", { name: "Event", exact: true }); await sheet.getByText("Walk series").first().waitFor();
    await new Promise((q) => setTimeout(q, 5000));
    const evs = async () => rows(await svc(`group_events?group_id=eq.${X}&select=id,area_id&order=event_date`));
    let e = await evs(); ok("P: two quick taps make one series of 6", e.length === 6, String(e.length));
    await sheet.getByRole("button", { name: /^Add 6 more/ }).click(); await sees(p, /^Added 6 more/);
    e = await evs(); ok("P: dates added to a series keep its place", e.length === 12 && e.every((x) => x.area_id && x.area_id === e[0].area_id), JSON.stringify(e.map((x) => !!x.area_id)));
    await sheet.getByRole("button", { name: "Back" }).click();
    ok("P: an event with a place and no meeting spot shows the place", /Walk series[\s\S]{0,80}Little Si/.test(await p.getByRole("button", { name: /^Walk series/ }).first().innerText()));
    ok("P: nothing reads undefined / NaN / [object Object]", !/undefined|NaN|\[object Object\]/.test(await text(p)));
  };
  // Side by side; one failing part must not hide the other's results. A flag (--owner, --settings...) runs that part alone.
  const parts = [["moderator", moderator], ["joiner", joiner], ["bell", bell], ["owner", owner], ["settings", settings], ["upload", upload], ["member", member]], only = parts.filter(([n]) => process.argv.includes("--" + n)), run = only.length ? only : parts;
  (await Promise.allSettled(run.map(([n, f]) => f().catch(async (e) => { throw new Error(await why(n) + " -- " + String(e).slice(0, 400)); })))).forEach((r, i) => { if (r.status === "rejected") ok(`the ${run[i][0]} walk finished`, false, String(r.reason).slice(0, 900)); });
  ok("no uncaught page error", errs.length === 0, errs.join(" | "));
} catch (e) { console.error(String((e && e.stack) || e)); fail++; } finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill("SIGTERM");
  for (const g of groups) await svc(`groups?id=eq.${g}`, { method: "DELETE" });
  // The photos these accounts uploaded: storage is not cascaded with the account.
  for (const u of made) {
    const H = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" }, st = `${URL}/storage/v1/object`;
    const l = await fetch(`${st}/list/topo-photos`, { method: "POST", headers: H, body: JSON.stringify({ prefix: u.id, limit: 100 }) }).then((x) => x.json()).catch(() => []);
    if (Array.isArray(l) && l.length) { const d = await fetch(`${st}/topo-photos`, { method: "DELETE", headers: H, body: JSON.stringify({ prefixes: l.map((o) => `${u.id}/${o.name}`) }) }); if (!d.ok) { console.error(`LEAKED ${l.length} photo(s) of ${u.id}`); fail++; } }
  }
  await Promise.all(made.map((u) => admin(`admin/users/${u.id}`, { method: "DELETE" })));
  const left = made.length ? rows(await svc(`profiles?id=in.(${made.map((u) => u.id).join(",")})&select=id`)) : [];
  if (left.length) { console.error(`LEAKED ${left.length} account(s)`); fail++; }
}
console.log(fail ? `\n${fail} failure(s).` : "\nok — every walk run.");
process.exit(fail ? 1 : 0);
