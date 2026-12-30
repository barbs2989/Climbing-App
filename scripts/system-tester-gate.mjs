// WHAT THE TESTER MAY SEND. The Tester (scripts/system-team/tester.md) walks the LIVE app, whose database is the one
// climbers use, so every request its browser makes passes through `gate()` first. Reads go through. A save goes through
// only when nobody but the Tester's own throwaway accounts can see what it writes; every other save is HELD: it never
// leaves this Mac, the app is told it was refused, and the Tester is told that the refusal is ours and not a fault.
//
// Closed by default: a table, a database function or a background function not named here is held. Pure and tested
// (`gateSelftest`, run by `npm run check:system-map`).
import fs from "node:fs";
import path from "node:path";

/** Rows only their owner can read, written with the owner's own id. */
const OWN_TABLES = new Set(["objectives", "objective_target_days", "saved_areas", "user_itineraries", "notification_state", "user_lists", "profiles"]);
/** Rows of a crew or a group: allowed for the throwaway crews and the private throwaway group, held for any other. */
const CREW_TABLES = new Set(["crews", "crew_members", "crew_day_acks", "crew_rides", "crews_messages"]);
const GROUP_TABLES = new Set(["groups", "group_members", "group_posts", "group_events"]);
const CREW_RPCS = new Set(["crew_propose_day", "crew_unpropose_day", "crew_rank_day", "add_crew_gear_item", "assign_crew_gear", "set_crew_gear_count", "set_crew_gear_wanted", "remove_crew_gear_item"]);
/** Sent by the app on its own: held without a word, because the Tester did not ask for them. */
const QUIET = new Set(["record_route_view", "push_subscribe", "push_unsubscribe", "claim_my_crew_email_invites", "verify_my_email"]);
const ADS = /(^|\.)(googlesyndication\.com|doubleclick\.net|googleadservices\.com|google-analytics\.com|googletagmanager\.com|adservice\.google\.com)$/;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** The database functions that only read (STABLE or IMMUTABLE in the generated listing). */
export function readOnlyFunctions(root) {
  const out = new Set(), text = fs.readFileSync(path.join(root, "SUPABASE_FUNCTIONS.sql"), "utf8");
  for (const b of text.split(/^CREATE OR REPLACE FUNCTION public\./m).slice(1)) {
    const name = /^(\w+)/.exec(b)[1], end = b.search(/^AS /m);
    if (/\b(STABLE|IMMUTABLE)\b/.test(b.slice(0, end < 0 ? 400 : end))) out.add(name); else out.delete(name);
  }
  return out;
}

/**
 * @param {{ method: string, url: string, body?: string | null }} req
 * @param {{ api: string, reads: Set<string>, own: Set<string>, crews: Set<string>, groups: Set<string> }} who
 *   own: ids of the throwaway accounts (empty for a guest); crews, groups: the throwaway ones
 * @returns {{ ok: boolean, what?: string, quiet?: boolean, report?: boolean }}
 */
export function gate(req, who) {
  let u; try { u = new URL(req.url); } catch { return { ok: false, what: "an address that could not be read", quiet: true }; }
  if (ADS.test(u.hostname)) return { ok: false, what: "an ad", quiet: true };   // a robot must never be counted as someone seeing an ad
  const m = req.method.toUpperCase();
  if (u.origin !== who.api) return m === "GET" || m === "HEAD" || m === "OPTIONS" || /(^|\.)(overpass-api\.de|nationalmap\.gov|openstreetmap\.org)$/.test(u.hostname) ? { ok: true } : { ok: false, what: m + " to " + u.hostname };
  const p = u.pathname, seg = p.split("/").filter(Boolean);
  if (seg[0] === "auth") return m === "GET" || /\/token$/.test(p) || /\/logout$/.test(p) ? { ok: true } : { ok: false, what: "a change to a sign-in account (" + seg.slice(2).join("/") + ")" };
  if (seg[0] === "functions") return seg[2] === "resolve-map-link" || m === "OPTIONS" ? { ok: true } : { ok: false, what: "the background function " + seg[2] };
  if (m === "GET" || m === "HEAD" || m === "OPTIONS") return { ok: true };
  if (seg[0] === "storage") return /\/object\/(sign|list)\//.test(p) ? { ok: true } : { ok: false, what: "a file upload or removal" };
  if (seg[0] !== "rest") return { ok: false, what: m + " " + p };
  let body = null; try { body = req.body ? JSON.parse(req.body) : null; } catch { return { ok: false, what: "a save that could not be read" }; }
  const rows = Array.isArray(body) ? body : body ? [body] : [], ids = String(u.search + " " + (req.body || "")).match(UUID) || [];
  const all = (list, set) => list.length > 0 && list.every((x) => set.has(String(x).toLowerCase()));
  const ours = new Set([...who.own, ...who.crews, ...who.groups]);
  if (seg[2] === "rpc") {
    const fn = seg[3];
    if (who.reads.has(fn)) return { ok: true };
    if (fn === "file_app_error") return { ok: false, what: "a crash report", report: true };
    if (CREW_RPCS.has(fn) && rows.length === 1 && all([rows[0].p_crew || rows[0].p_crew_id], who.crews) && all(ids, ours)) return { ok: true };
    return { ok: false, what: "the save " + fn, quiet: QUIET.has(fn) };
  }
  const t = seg[2], held = { ok: false, what: "a save to " + t };
  if (!who.own.size) return held;
  /** The filter `col=eq.<id>` of an update or a delete: which row it is about. */
  const eq = (col) => (u.searchParams.getAll(col).map((v) => /^eq\.([0-9a-f-]{36})$/i.exec(v)).filter(Boolean)[0] || [])[1];
  const about = (col, set) => (m === "POST" ? all(rows.map((r) => r[col]), set) : !!eq(col) && set.has(eq(col).toLowerCase()));
  // What would show a throwaway account, list or group to climbers is held, whatever row it is on.
  if (rows.some((r) => r.shared === true || r.discoverable === true || r.show_on_ranks === true || r.visibility === "public" || r.is_public === true)) return { ok: false, what: "a save that would show something to other climbers (" + t + ")" };
  if (OWN_TABLES.has(t)) return (t === "profiles" ? about("id", who.own) : about("user_id", who.own) || (m !== "POST" && ["user_lists", "user_itineraries"].includes(t) && !!eq("id"))) ? { ok: true } : held;   // another account's row is refused by the database's own rules
  if (t === "messages") return m === "POST" && about("recipient_id", who.own) ? { ok: true } : held;
  if (CREW_TABLES.has(t)) return about(t === "crews" ? "id" : "crew_id", who.crews) && (t !== "crew_members" || rows.every((r) => !r.user_id || who.own.has(String(r.user_id).toLowerCase()))) ? { ok: true } : held;
  if (GROUP_TABLES.has(t)) return about(t === "groups" ? "id" : "group_id", who.groups) && (t !== "group_members" || rows.every((r) => !r.user_id || who.own.has(String(r.user_id).toLowerCase()))) ? { ok: true } : held;
  return held;
}

/** The rules above on made-up requests. @param {(ok: boolean, what: string) => void} must @param {string} root */
export function gateSelftest(must, root) {
  const id = (n) => "00000000-0000-4000-8000-00000000000" + n, api = "https://x.supabase.co", reads = readOnlyFunctions(root);
  const me = { api, reads, own: new Set([id(1), id(2)]), crews: new Set([id(3)]), groups: new Set([id(4)]) }, guest = { ...me, own: new Set(), crews: new Set(), groups: new Set() };
  const q = (method, p, body, who = me) => gate({ method, url: api + p, body: body ? JSON.stringify(body) : null }, who).ok;
  must(reads.size > 80 && reads.has("partners_near") && !reads.has("submit_trip_report"), "the Tester's gate knows which database functions only read (" + reads.size + ")");
  must(q("GET", "/rest/v1/routes?select=id") && q("POST", "/rest/v1/rpc/partners_near", {}), "the Tester can read what a climber can read");
  must(!q("POST", "/rest/v1/contributions", { contributor: id(1) }) && !q("POST", "/rest/v1/climb_logs", { user_id: id(1) }) && !q("POST", "/rest/v1/rpc/submit_trip_report", {}) && !q("POST", "/rest/v1/rpc/file_app_feedback", {}) && !q("POST", "/rest/v1/user_reports", {}), "the Tester sends no edit, log, trip report, feedback or safety report");
  must(q("POST", "/rest/v1/objectives", { user_id: id(1), route_id: "r" }) && !q("POST", "/rest/v1/objectives", { user_id: id(9), route_id: "r" }) && !q("POST", "/rest/v1/objectives", { user_id: id(1) }, guest), "the Tester saves an objective on its own account only, and a guest saves nothing");
  must(q("PATCH", "/rest/v1/profiles?id=eq." + id(1), { bio: "x" }) && !q("PATCH", "/rest/v1/profiles?id=eq." + id(1), { discoverable: true }) && !q("PATCH", "/rest/v1/profiles?bio=eq.x", { bio: "y" }), "the Tester never makes its account show up for climbers");
  must(!q("POST", "/rest/v1/user_lists", { user_id: id(1), shared: true }) && !q("PATCH", "/rest/v1/groups?id=eq." + id(4), { visibility: "public" }), "nor a list or a group");
  must(q("POST", "/rest/v1/messages", { sender_id: id(1), recipient_id: id(2) }) && !q("POST", "/rest/v1/messages", { sender_id: id(1), recipient_id: id(9) }), "the Tester writes to its own second account and to nobody else");
  must(q("POST", "/rest/v1/crews_messages", { crew_id: id(3), user_id: id(1) }) && !q("POST", "/rest/v1/crews_messages", { crew_id: id(8), user_id: id(1) }) && !q("POST", "/rest/v1/crew_members", { crew_id: id(3), user_id: id(9) }) && !q("POST", "/rest/v1/crews", { created_by: id(1) }), "the Tester uses its own crew, invites no real climber into it, and starts no crew others would see");
  must(q("POST", "/rest/v1/rpc/crew_propose_day", { p_crew: id(3), p_date: "2027-01-01" }) && !q("POST", "/rest/v1/rpc/crew_propose_day", { p_crew: id(8) }) && !q("POST", "/rest/v1/rpc/assign_crew_gear", { p_crew_id: id(3), p_user_id: id(9) }), "a crew save is about the throwaway crew and the throwaway accounts, or it is held");
  must(!q("POST", "/storage/v1/object/topo-photos/x.jpg") && !q("POST", "/functions/v1/delete-account", {}) && !q("PUT", "/auth/v1/user", { password: "x" }) && !q("POST", "/auth/v1/signup", {}) && q("POST", "/auth/v1/token?grant_type=refresh_token", {}), "no upload, no account deletion, no new account");
  must(!gate({ method: "GET", url: "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js" }, me).ok && gate({ method: "GET", url: "https://api.open-meteo.com/v1/forecast" }, me).ok, "ads are never loaded; the weather is");
}
