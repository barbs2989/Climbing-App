// 0679, as real accounts see it: O owns a group, M moderates it, P and W are members, X asks to join.
//   1. a moderator takes a comment down under an EVENT          2. nobody reads or closes a report about themselves
//   3. an approved climber is told, once                        4. a cancelled event tells its host, who was going, the waitlist
// Every refusal has a control that succeeds. Creates throwaway accounts on the reserved .invalid domain and deletes them.
//
//   node scripts/oneoff/verify-group-moderator-0679.mjs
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
  return { id: r.json.id, tok: b.access_token };
}
const call = (tok) => async (p, init = {}) => {
  const auth = tok ? { Authorization: `Bearer ${tok}` } : {};
  const r = await fetch(`${URL}/rest/v1/${p}`, { ...init, headers: { apikey: ANON, ...auth, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers || {}) } });
  const text = await r.text(); let json = null; try { json = text ? JSON.parse(text) : null; } catch {}
  return { status: r.status, json, text };
};
const rows = (r) => (Array.isArray(r.json) ? r.json : []);
const svc = async (p, init = {}) => {
  const r = await fetch(`${URL}/rest/v1/${p}`, { ...init, headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers || {}) } });
  const text = await r.text(); let json = null; try { json = text ? JSON.parse(text) : null; } catch {}
  return { status: r.status, json, text };
};

const made = [];
const J = (b) => ({ method: "POST", body: JSON.stringify(b) });
const soon = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
let G = null;
try {
  // Accounts in parallel; allSettled so one failure still leaves every account made in `made` for cleanup.
  const res = await Promise.allSettled(["o", "m", "p", "w", "x"].map(makeUser));
  res.forEach((r) => { if (r.status === "fulfilled") made.push(r.value); });
  const failed = res.find((r) => r.status === "rejected"); if (failed) throw failed.reason;
  const [O, M, P, W, X] = res.map((r) => r.value);
  const [o, m, p, w, x] = [O, M, P, W, X].map((u) => call(u.tok));
  const notices = async (c, kind) => rows(await c(`user_notices?kind=eq.${kind}&select=title,body,link,created_at`));

  G = crypto.randomUUID();
  const mk = await o("groups", { ...J({ id: G, name: "Probe 0679 group", created_by: O.id, policy: "approval", visibility: "public" }), headers: { Prefer: "return=minimal" } });
  if (mk.status >= 300) dead(`no group (${mk.status}) ${mk.text.slice(0, 160)}`);
  const seat = await svc("group_members", J([{ group_id: G, user_id: M.id, role: "moderator", status: "active" }, { group_id: G, user_id: P.id, role: "member", status: "active" }, { group_id: G, user_id: W.id, role: "member", status: "active" }]));
  if (seat.status >= 300) dead(`could not seat members (${seat.status}) ${seat.text.slice(0, 160)}`);

  // 3. approval
  const ask = await x("rpc/join_group", J({ gid: G, answers: [], agreed_rules: false }));
  ok("X asks to join", ask.json === "pending", ask.text);
  ok("...and has no notice yet (control)", (await notices(x, "group_approved")).length === 0);
  const ap = await m(`group_members?group_id=eq.${G}&user_id=eq.${X.id}&status=eq.pending`, { method: "PATCH", body: JSON.stringify({ status: "active" }) });
  ok("the moderator approves X", rows(ap).length === 1, `${ap.status} ${ap.text.slice(0, 120)}`);
  const xn = await notices(x, "group_approved");
  ok("X is told once, with the group to open", xn.length === 1 && xn[0].link.group === G && /Probe 0679/.test(xn[0].title), JSON.stringify(xn));
  ok("a second approval of the same request changes nothing", rows(await m(`group_members?group_id=eq.${G}&user_id=eq.${X.id}&status=eq.pending`, { method: "PATCH", body: JSON.stringify({ status: "active" }) })).length === 0);

  // events: P hosts one (cap 2) and a series of three
  const sid = crypto.randomUUID();
  const ev = rows(await p("group_events", J({ group_id: G, host: P.id, title: "Probe night", event_date: soon(5), capacity: 2 })))[0];
  const ser = rows(await p("group_events", J([7, 14, 21].map((n) => ({ group_id: G, host: P.id, title: "Probe series", event_date: soon(n), repeat: "weekly", series_id: sid })))));
  if (!ev || ser.length !== 3) dead("P could not create events");
  for (const [c, u] of [[p, P], [w, W], [x, X]]) await c("group_event_rsvps", J({ event_id: ev.id, user_id: u.id }));
  await w("group_event_rsvps", J(ser.map((e) => ({ event_id: e.id, user_id: W.id }))));
  ok("X is on the waitlist of the full event (setup)", (rows(await x(`group_event_rsvps?event_id=eq.${ev.id}&user_id=eq.${X.id}&select=status`))[0] || {}).status === "waitlist");

  // 1. event thread
  const cm = rows(await w("comments", J({ user_id: W.id, target_id: "ge_" + ev.id, text: "probe comment" })))[0];
  ok("a member comments under the event", !!cm);
  if (cm) {
    ok("a plain member cannot take it down", (await x("rpc/remove_group_comment", J({ cid: cm.id }))).status >= 400);
    const rm = await m("rpc/remove_group_comment", J({ cid: cm.id }));
    ok("the MODERATOR takes it down", rm.status < 300, `${rm.status} ${rm.text.slice(0, 140)}`);
    const left = rows(await svc(`comments?id=eq.${cm.id}&select=deleted,text`))[0];
    ok("...as an empty tombstone", !!left && left.deleted === true && !left.text, JSON.stringify(left));
  }

  // 2. reports
  const about = (u) => ({ group_id: G, reporter: P.id, target_kind: "member", reported_user: u, reason: "Harassment or abuse", status: "open" });
  await p("group_reports", { ...J(about(M.id)), headers: { Prefer: "return=minimal" } });
  await p("group_reports", { ...J(about(W.id)), headers: { Prefer: "return=minimal" } });
  const all = rows(await svc(`group_reports?group_id=eq.${G}&select=id,reported_user`));
  const rM = all.find((r) => r.reported_user === M.id), rW = all.find((r) => r.reported_user === W.id);
  if (!rM || !rW) dead("the reports did not land");
  const mSees = rows(await m(`group_reports?group_id=eq.${G}&select=id`)).map((r) => r.id);
  ok("the moderator reads the report about a member (control)", mSees.includes(rW.id));
  ok("...and NOT the one about themselves", !mSees.includes(rM.id));
  ok("...nor can they dismiss it", rows(await m(`group_reports?id=eq.${rM.id}`, { method: "PATCH", body: JSON.stringify({ status: "dismissed" }) })).length === 0);
  ok("the owner reads it", rows(await o(`group_reports?id=eq.${rM.id}&select=id`)).length === 1);
  ok("...and closes it", rows(await o(`group_reports?id=eq.${rM.id}`, { method: "PATCH", body: JSON.stringify({ status: "resolved" }) })).length === 1);
  ok("the moderator closes the one about a member", rows(await m(`group_reports?id=eq.${rW.id}`, { method: "PATCH", body: JSON.stringify({ status: "resolved" }) })).length === 1);

  // 4. cancelling
  ok("a plain member cannot cancel P's event", rows(await x(`group_events?id=eq.${ev.id}`, { method: "DELETE" })).length === 0);
  ok("the MODERATOR cancels it", rows(await m(`group_events?id=eq.${ev.id}`, { method: "DELETE" })).length === 1);
  const byKind = async (c) => (await notices(c, "group_event_cancelled")).filter((n) => /Probe night/.test(n.title));
  const [np, nw, nx, nm, no] = await Promise.all([p, w, x, m, o].map(byKind));
  ok("its host is told an organizer cancelled it", np.length === 1 && /cancelled your event/.test(np[0].body), JSON.stringify(np));
  ok("a member who was going is told, with its date", nw.length === 1 && nw[0].link.date === soon(5), JSON.stringify(nw));
  ok("the waitlist is told", nx.length === 1, JSON.stringify(nx));
  ok("the moderator who did it is not, nor the owner who was not going", nm.length === 0 && no.length === 0);
  ok("the moderator cancels the whole series", rows(await m(`group_events?id=in.(${ser.map((e) => e.id).join(",")})`, { method: "DELETE" })).length === 3);
  const ns = (await notices(w, "group_event_cancelled")).filter((n) => /Probe series/.test(n.title));
  ok("...which is ONE notice counting 3 dates", ns.length === 1 && Number(ns[0].link.dates) === 3 && !ns[0].link.date, JSON.stringify(ns));

  // deleting the whole group is not a cancellation, and must still work
  const e2 = rows(await p("group_events", J({ group_id: G, host: P.id, title: "Probe last", event_date: soon(9) })))[0];
  await w("group_event_rsvps", J({ event_id: e2.id, user_id: W.id }));
  ok("the owner deletes the group with an event in it", rows(await o(`groups?id=eq.${G}`, { method: "DELETE" })).length === 1);
  ok("...with no cancellation notice for it", !(await notices(w, "group_event_cancelled")).some((n) => /Probe last/.test(n.title)));
} catch (e) { console.error(String((e && e.stack) || e)); fail++; } finally {
  if (G) await svc(`groups?id=eq.${G}`, { method: "DELETE" });
  await Promise.all(made.map((u) => admin(`admin/users/${u.id}`, { method: "DELETE" })));
  const left = made.length ? rows(await svc(`profiles?id=in.(${made.map((u) => u.id).join(",")})&select=id`)) : [];
  if (left.length) { console.error(`LEAKED ${left.length} account(s)`); fail++; }
}
console.log(fail ? `\n${fail} failure(s).` : "\nok — 0679.");
process.exit(fail ? 1 : 0);
