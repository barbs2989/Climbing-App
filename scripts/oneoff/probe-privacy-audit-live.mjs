// Does 0685 and the 2026-12-25 delete-account hold against the LIVE database? Two throwaway accounts; every request
// under test uses the anon key and that climber's own JWT, and the service key only sets up, looks and cleans up.
//   node scripts/oneoff/probe-privacy-audit-live.mjs     (needs a database slot: ~/dev/db-throttle)
import { randomBytes } from "node:crypto";
import { SUPABASE_URL, anonKey, requireServiceKey } from "../lib/supabase-env.mjs";
import { EXPORT_TABLES, EXPORT_FUNCTIONS } from "../../lib/dataExportTables.js";
const svc = requireServiceKey(), anon = anonKey();
let bad = 0; const want = (ok, what, got) => { if (!ok) bad++; console.log((ok ? "ok    " : "FAIL  ") + what + (ok || got === undefined ? "" : "  -- " + JSON.stringify(got).slice(0, 300))); };
async function api(p, { key = anon, jwt, method = "GET", body, headers = {}, raw } = {}) {
  const r = await fetch(SUPABASE_URL + p, { method, headers: { apikey: key, Authorization: "Bearer " + (jwt || key), ...(raw ? {} : { "Content-Type": "application/json" }), ...headers }, body: raw || (body ? JSON.stringify(body) : undefined) });
  const t = await r.text(); let b = t; try { b = t ? JSON.parse(t) : null; } catch { /* text */ }
  return { status: r.status, body: b };
}
const made = [], ROUTE = (await api("/rest/v1/routes?select=id&limit=1", { key: svc })).body[0].id, HAZ = "privacy probe " + randomBytes(4).toString("hex");
async function user(tag) {
  const email = `privacy-${tag}-${randomBytes(5).toString("hex")}@climbmatch-qa.invalid`, password = "Qa!" + randomBytes(12).toString("hex") + "A1";
  const c = await api("/auth/v1/admin/users", { key: svc, method: "POST", body: { email, password, email_confirm: true, user_metadata: { name: "Privacy " + tag } } });
  if (!c.body?.id) throw new Error("could not create " + tag + ": " + c.status);
  made.push(c.body.id);
  const s = await api("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password } });
  return { id: c.body.id, email, jwt: s.body.access_token };
}
try {
  const A = await user("a"), B = await user("b");
  // 1. votes
  const v = await api("/rest/v1/hazard_votes", { jwt: A.jwt, method: "POST", body: { user_id: A.id, route_id: ROUTE, hazard_label: HAZ, vote: "still" }, headers: { Prefer: "return=representation" } });
  want(v.status === 201, "a climber can still vote and read the vote back", v);
  for (const [who, jwt] of [["signed out", undefined], ["another climber", B.jwt]]) {
    const rows = await api(`/rest/v1/hazard_votes?select=user_id&hazard_label=eq.${encodeURIComponent(HAZ)}`, { jwt });
    want(!Array.isArray(rows.body) || rows.body.length === 0, who + " cannot read who voted", rows);
    const n = await api("/rest/v1/rpc/route_hazard_votes", { jwt, method: "POST", body: { p_route: ROUTE } });
    const row = Array.isArray(n.body) && n.body.find((x) => x.hazard_label === HAZ);
    want(row && row.still === 1 && row.mine === null, who + " reads the count", n);
  }
  want((await api("/rest/v1/rpc/objectives_of_user", { method: "POST", body: { p_user: A.id } })).status >= 400, "signed out, objectives are refused");
  want((await api("/rest/v1/rpc/data_request_queue", { jwt: B.jwt, method: "POST", body: { p_status: "open" } })).status >= 400, "a climber cannot read the data request queue");
  // 1b. who can invite you to a crew (0687): the setting, a stranger, and the email path
  const crew = (await api("/rest/v1/crews", { jwt: A.jwt, method: "POST", body: { route_id: ROUTE, created_by: A.id, private: true }, headers: { Prefer: "return=representation" } })).body;
  const cid = Array.isArray(crew) && crew[0]?.id; want(!!cid, "a crew is made", crew);
  const invite = () => api("/rest/v1/crew_members", { jwt: A.jwt, method: "POST", body: { crew_id: cid, user_id: B.id, status: "invited" } });
  const claim = () => api("/rest/v1/rpc/claim_my_crew_email_invites", { jwt: B.jwt, method: "POST", body: {} });
  const setTo = (v) => api("/rest/v1/profiles?id=eq." + B.id, { jwt: B.jwt, method: "PATCH", body: { crew_invites_from: v } });
  want((await setTo("friends")).status < 300, "a climber saves who can invite them");
  const i1 = await invite(); want(i1.status >= 400 && /only takes crew invites from friends/.test(i1.body?.message || ""), "friends only: a stranger's invite is refused, with the reason", i1);
  await api("/rest/v1/crew_email_invites", { jwt: A.jwt, method: "POST", body: { crew_id: cid, email: B.email, invited_by: A.id } });
  const c1 = await claim(); want(c1.body === 0, "friends only: a stranger's email invite does not arrive", c1);
  await setTo("nobody"); const i2 = await invite(); want(i2.status >= 400 && /taking crew invites/.test(i2.body?.message || ""), "nobody: refused", i2);
  await setTo("everyone"); const c2 = await claim(); want(c2.body === 1, "everyone: the email invite arrives", c2);
  // 2. the export's reads, as the app sends them
  const reads = await Promise.all(EXPORT_TABLES.map(async ([t, own, sort, cols]) => {
    const val = own[0] === "climber_email" ? A.email : A.id, f = own.length === 1 ? `${own[0]}=eq.${encodeURIComponent(val)}` : `or=(${own.map((c) => c + ".eq." + val).join(",")})`;
    return [t, await api(`/rest/v1/${t}?select=${cols || "*"}&${f}&order=${sort.map((c) => c + ".asc").join(",")}&limit=50`, { jwt: A.jwt })];
  }));
  for (const [, fn, arg] of EXPORT_FUNCTIONS) reads.push([fn, await api("/rest/v1/rpc/" + fn, { jwt: A.jwt, method: "POST", body: arg ? { [arg]: A.id } : {} })]);
  const no = reads.filter(([, r]) => r.status !== 200);
  want(!no.length, `all ${reads.length} export reads answer`, no.map(([t, r]) => [t, r.status, r.body?.message]));
  // 3. deleting the account takes the chat video and the submitted track
  const path = `${A.id}/${crypto.randomUUID()}.mp4`, up = await api("/storage/v1/object/chat-videos/" + path, { jwt: A.jwt, method: "POST", raw: new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 109, 112, 52, 50, 0, 0, 0, 0, 109, 112, 52, 50, 105, 115, 111, 109]), headers: { "Content-Type": "video/mp4" } });
  want(up.status < 300, "a chat video uploads", up);
  const g = await api("/rest/v1/gps_submissions", { key: svc, method: "POST", body: { route_id: ROUTE, climber_email: A.email, climber_name: "Privacy a", gpx_data: [[48, -121]] }, headers: { Prefer: "return=representation" } });
  want(g.status === 201, "a submitted track is there", g);
  const d = await api("/functions/v1/delete-account", { jwt: A.jwt, method: "POST", body: { confirm: "DELETE" } });
  want(d.body?.deleted === true && d.body.files === 1, "delete-account answers deleted, one file", d);
  const files = await api("/storage/v1/object/list/chat-videos", { key: svc, method: "POST", body: { prefix: A.id, limit: 10 } });
  want(Array.isArray(files.body) && !files.body.length, "the chat video is gone", files);
  const left = await api(`/rest/v1/gps_submissions?select=id&climber_email=eq.${encodeURIComponent(A.email)}`, { key: svc });
  want(Array.isArray(left.body) && !left.body.length, "the submitted track is gone", left);
  const c = await api("/rest/v1/data_requests?select=kind,status,created_at", { key: svc });
  console.log("data requests on file:", JSON.stringify(c.body));
} finally {
  for (const id of made) await api("/auth/v1/admin/users/" + id, { key: svc, method: "DELETE" }).catch(() => {});
  await api(`/rest/v1/gps_submissions?climber_email=like.privacy-*climbmatch-qa.invalid`, { key: svc, method: "DELETE" });
}
console.log(bad ? `\n${bad} problem(s)` : "\nall held"); process.exit(bad ? 1 : 0);
