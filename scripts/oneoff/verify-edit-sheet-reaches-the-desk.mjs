// Does an edit sent from the route page's edit sheet reach the Review desk? (owner note 2026-12-16:
// "Make sure editing works too. Does it feed back to my admin page?")
//
// Runs the sheet's own two writes as a REAL signed-in climber, under RLS and every trigger, against
// production: one ROUTE field edit and one AREA field edit (the crag's Season), exactly the rows
// App's onContribute and submitAreaEdits insert. Then it reads the desk's own query (lib/db-moderation.js
// useFieldContributions) and requires both rows in it, pending; takes both back with
// withdraw_my_field_edit, as the sheet's Take back does; and requires them gone. The account uses the
// guards' reserved .invalid domain (scripts/lib/ui-fixture.mjs sweeps leaks) and is deleted at the end.
// 4 row writes; hand-run:  node scripts/oneoff/verify-edit-sheet-reaches-the-desk.mjs
import { SUPABASE_URL, requireServiceKey, anonKey, headers } from "../lib/supabase-env.mjs";
const svc = requireServiceKey(), anon = anonKey();
const j = async (r) => { const t = await r.text(); let b = null; try { b = t ? JSON.parse(t) : null; } catch { b = t; } return { status: r.status, body: b }; };
const rest = (path, key, token, init = {}) => fetch(SUPABASE_URL + "/rest/v1/" + path, { ...init, headers: { apikey: key, Authorization: "Bearer " + (token || key), "Content-Type": "application/json", ...(init.headers || {}) } }).then(j);
const auth = (path, init = {}) => fetch(SUPABASE_URL + "/auth/v1/" + path, { ...init, headers: { ...headers(svc), "Content-Type": "application/json" } }).then(j);
let fails = 0; const ok = (m) => console.log("  ok    " + m); const fail = (m) => { fails++; console.log("  FAIL  " + m); };

// A sport climb on an editable crag.
const pick = await rest("routes?select=id,name,area_id,areas!inner(id,name,area_type,season_months)&discipline=eq.sport&areas.area_type=eq.crag&limit=1", svc);
if (pick.status !== 200 || !pick.body.length) throw new Error("no route to test on: " + JSON.stringify(pick));
const route = pick.body[0]; console.log("route " + route.id + " in " + route.area_id);

const stamp = process.pid.toString(36) + Math.random().toString(36).slice(2, 8);
const email = `ui-editsheet-${stamp}@climbmatch-qa.invalid`, password = `Qa!${Math.random().toString(36).slice(2, 12)}Aa1`;
const mk = await auth("admin/users", { method: "POST", body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { name: "Edit Sheet Check", terms_version: process.env.POLICY_VERSION || "2026-12-10" } }) });
if (mk.status >= 300 || !mk.body?.id) throw new Error("create user failed: " + JSON.stringify(mk));
const uid = mk.body.id;
try {
  const si = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=password", { method: "POST", headers: { apikey: anon, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) }).then(j);
  if (!si.body?.access_token) throw new Error("sign in failed: " + JSON.stringify(si));
  const tok = si.body.access_token;
  const ins = (row) => rest("contributions?select=*", anon, tok, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ ...row, contributor: uid }) });
  const a = await ins({ route_id: route.id, kind: "field", field: "bolts", value: 7 });
  a.status === 201 && a.body[0]?.status === "pending" ? ok("a ROUTE edit (bolts) is accepted and held as pending") : fail("route edit: " + JSON.stringify(a));
  const b = await ins({ area_id: route.area_id, route_id: null, kind: "field", field: "season_months", value: [4, 5, 6, 9, 10] });
  b.status === 201 && b.body[0]?.status === "pending" ? ok("an AREA edit (the crag's Season) is accepted and held as pending") : fail("area edit: " + JSON.stringify(b));
  const ids = [a.body?.[0]?.id, b.body?.[0]?.id].filter(Boolean);
  // The desk's read, as an anonymous-key client makes it (contributions is publicly readable; the gate is the RPC).
  const desk = await rest("contributions?select=id,route_id,area_id,field,value,applied_value,reason,challenges_lock,contributor,created_at,status,review_note,reviewed_at,routes(name,area_id,discipline),areas(name,area_type)&kind=eq.field&status=eq.pending&order=created_at.asc&limit=300", anon, tok);
  const seen = (desk.body || []).filter((r) => ids.includes(r.id));
  seen.length === 2 ? ok("both rows are in the Review desk's own query (" + (desk.body || []).length + " waiting in all); the area row names " + JSON.stringify(seen.find((r) => r.area_id && !r.route_id)?.areas?.name)) : fail("desk query holds " + seen.length + " of 2: " + JSON.stringify(desk).slice(0, 400));
  for (const id of ids) { const w = await rest("rpc/withdraw_my_field_edit", anon, tok, { method: "POST", body: JSON.stringify({ p_id: id }) }); w.status < 300 ? ok("Take back removed " + id.slice(0, 8)) : fail("take back: " + JSON.stringify(w)); }
  const left = await rest("contributions?select=id&contributor=eq." + uid, svc);
  (left.body || []).length === 0 ? ok("nothing of the test account's is left in the queue") : fail("left behind: " + JSON.stringify(left.body));
} finally {
  await rest("contributions?contributor=eq." + uid, svc, null, { method: "DELETE" });
  await rest("contribution_sends?contributor=eq." + uid, svc, null, { method: "DELETE" }).catch(() => {});
  const d = await auth("admin/users/" + uid, { method: "DELETE" });
  console.log(d.status < 300 ? "  ok    test account deleted" : "  WARN  test account not deleted (" + d.status + "): " + email);
}
console.log(fails ? "\nFAILED — " + fails : "\nPASSED");
process.exit(fails ? 1 : 0);
