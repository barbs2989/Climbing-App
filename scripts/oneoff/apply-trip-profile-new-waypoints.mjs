// Writes a researched waypoint LIST onto mountain routes that have NO waypoints at all, for the TRIP PROFILE
// (owner, 2026-12-02: "start with the most-climbed peaks ... for all states you haven't done"). Input:
// research JSON files (research-data/trip-profile-2026-12-02/results4/*.json), each an array of
//   { id, waypoints: [{ type, name, distMi, elev?, sources: [url, ...] }], unresolved }
// Each waypoint is stored as { type, name, distMi, elev? } only: no coordinate (nothing was placed on the
// map, so the WAYPOINTS list says it is not on the map), and no note (a waypoint note RENDERS; the research
// notes are for the reviewer and stay in the results file with their sources).
// Rules, each a refusal rather than a guess:
//   - the route's stored waypoints must still be empty at the moment of the write (re-read just before);
//   - types are the app's own (Trailhead, Junction, Water, Campsite, Base, Summit, Topout), at most one
//     Trailhead and one Summit; the Trailhead is at 0 and comes first;
//   - every other waypoint needs a distance (0 < d <= 40 mi) and a source URL; a height needs a source too;
//   - two waypoints at one distance are one place: the later one is dropped;
//   - a Summit lower than the Trailhead is refused;
//   - a route whose list would hold only the Trailhead is not written.
// --extend (the browser pass, results7): a route that already holds a list THIS research wrote (no point has
// a coordinate or a note, so nothing was placed by hand or by the pipeline) may be given a LONGER list, but
// only one that keeps every stored point, same type, name and distance; anything else is refused.
// Saves a rollback JSON first (the stored value, null or []), paces writes, stops on a slow write, re-reads.
//   node scripts/oneoff/apply-trip-profile-new-waypoints.mjs [--dry] [--pace 1000] [--reject REJECTED.json] [--report out.json] file.json [...]
import "../lib/load-env.mjs";
import fs from "fs";
import path from "path";
import { selectAll, requireServiceKey, patchRow } from "../lib/supabase-env.mjs";

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const extend = args.includes("--extend");
const flagVal = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
const PACE = Number(flagVal("--pace") || 1000);
const valued = new Set(["--pace", "--report", "--reject"].map((f) => args.indexOf(f) + 1).filter((i) => i > 0));
const files = args.filter((a, i) => !a.startsWith("--") && !valued.has(i));
const REJECT = flagVal("--reject") ? JSON.parse(fs.readFileSync(flagVal("--reject"), "utf8")).rejected : [];
const key = requireServiceKey();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = ["Trailhead", "Junction", "Water", "Campsite", "Base", "Summit", "Topout"];
const isUrl = (s) => /^https?:\/\//.test(String(s || ""));
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((q) => [q, x[q]])) : x));

/** The list to store for one research item, or { why } when it is refused as a whole. Exported shape is
 *  also what --dry prints, so a reviewer reads exactly what would be written. */
function build(it) {
  const refused = [];
  const out = [];
  const raw = (it.waypoints || []).filter((w) => w && typeof w === "object");
  const th = raw.filter((w) => w.type === "Trailhead");
  if (th.length !== 1) return { why: `needs exactly one Trailhead (has ${th.length})` };
  if (raw.filter((w) => w.type === "Summit").length > 1) return { why: "more than one Summit" };
  const t = th[0];
  if (!String(t.name || "").trim()) return { why: "Trailhead has no name" };
  const thW = { type: "Trailhead", name: String(t.name).trim(), distMi: 0 };
  if (t.elev != null && Number.isFinite(Number(t.elev)) && Number(t.elev) > 0 && Number(t.elev) < 21000 && (t.sources || []).some(isUrl)) thW.elev = Math.round(Number(t.elev));
  out.push(thW);
  const rest = raw.filter((w) => w !== t);
  for (const w of rest) {
    const name = String(w.name || "").trim();
    if (!TYPES.includes(w.type) || w.type === "Trailhead") { refused.push(`${name}: type ${w.type}`); continue; }
    if (!name) { refused.push("a waypoint with no name"); continue; }
    const srcs = (w.sources || []).filter(isUrl);
    const d = Number(w.distMi);
    if (w.distMi == null || !Number.isFinite(d) || d <= 0 || d > 40) { refused.push(`${name}: distMi ${w.distMi}`); continue; }
    if (!srcs.length) { refused.push(`${name}: no source URL`); continue; }
    const o = { type: w.type, name, distMi: Math.round(d * 100) / 100 };
    if (w.elev != null) { const e = Number(w.elev); if (Number.isFinite(e) && e > 0 && e < 21000) o.elev = Math.round(e); else refused.push(`${name}: elev ${w.elev}`); }
    out.push(o);
  }
  const body = out.slice(1).sort((a, b) => a.distMi - b.distMi);
  const kept = [];
  for (const w of body) {
    if (kept.length && kept[kept.length - 1].distMi === w.distMi) { refused.push(`${w.name}: same distance as ${kept[kept.length - 1].name}`); continue; }
    if (kept.some((k) => k.name.toLowerCase() === w.name.toLowerCase())) { refused.push(`${w.name}: listed twice`); continue; }
    kept.push(w);
  }
  const sum = kept.find((w) => w.type === "Summit");
  if (sum && sum.elev != null && thW.elev != null && sum.elev <= thW.elev) return { why: `Summit ${sum.elev} ft is not above the Trailhead ${thW.elev} ft` };
  if (!kept.length) return { why: "nothing past the Trailhead with a sourced distance" + (refused.length ? " (" + refused.join("; ") + ")" : "") };
  return { list: [thW, ...kept], refused };
}

/** Why a stored list may NOT be replaced by `list` under --extend, or null when it may. */
function extendRefusal(stored, list) {
  const ours = stored.every((w) => w && typeof w === "object" && Object.keys(w).every((k) => ["type", "name", "distMi", "elev"].includes(k)));
  if (!ours) return "a stored point has a coordinate or note, so the list is not one this research wrote";
  if (list.length <= stored.length) return "the new list is not longer";
  const lost = stored.filter((s) => !list.some((w) => w.type === s.type && w.name.toLowerCase() === String(s.name).toLowerCase() && w.distMi === s.distMi));
  return lost.length ? "the new list drops or changes " + lost.map((w) => w.name).join(", ") : null;
}

const items = files.flatMap((f) => JSON.parse(fs.readFileSync(f, "utf8")));
const report = { written: [], refused: [], skipped: [] };
const rollback = [];
const rbFile = path.join("scripts", `rollback-trip-profile-new-waypoints-${Date.now()}.json`);
for (const it of items) {
  if (!it || !it.id) continue;
  const rj = REJECT.find((x) => it.id.includes(x.match));
  if (rj) { report.refused.push({ id: it.id, why: "reviewed and rejected: " + rj.why }); continue; }
  if (!Array.isArray(it.waypoints) || !it.waypoints.length) { report.skipped.push(it.id); continue; }
  const b = build(it);
  if (!b.list) { report.refused.push({ id: it.id, why: b.why }); continue; }
  const t0 = Date.now();
  const [row] = await selectAll("routes", "id,waypoints", `id=eq.${it.id}`, { key, pageSize: 10 });
  if (Date.now() - t0 > 10000) { console.error(`read of ${it.id} took ${Date.now() - t0} ms — database slow, stopping`); break; }
  if (!row) { report.refused.push({ id: it.id, why: "route not found" }); continue; }
  if (Array.isArray(row.waypoints) && row.waypoints.length) {
    const why = !extend ? "this script only fills an empty list (no --extend)" : extendRefusal(row.waypoints, b.list);
    if (why) { report.refused.push({ id: it.id, why: `route has ${row.waypoints.length} waypoints of its own: ${why}` }); continue; }
  }
  const entry = { id: it.id, list: b.list.map((w) => `${w.type} ${w.name} ${w.distMi} mi${w.elev != null ? " " + w.elev + " ft" : ""}`), dropped: b.refused };
  if (dry) { report.written.push({ ...entry, dry: true }); continue; }
  rollback.push({ id: it.id, waypoints: row.waypoints == null ? null : row.waypoints });
  fs.writeFileSync(rbFile, JSON.stringify(rollback, null, 1));
  const tw = Date.now();
  try { await patchRow("routes", it.id, { waypoints: b.list }); }
  catch (e) { report.refused.push({ id: it.id, why: "write failed: " + e.message.slice(0, 160) }); console.error(e.message); break; }
  if (Date.now() - tw > 10000) { console.error(`write of ${it.id} took ${Date.now() - tw} ms — database slow, stopping after it`); report.written.push(entry); break; }
  const [back] = await selectAll("routes", "id,waypoints", `id=eq.${it.id}`, { key, pageSize: 10 });
  const ok = back && canon(back.waypoints) === canon(b.list);
  report.written.push({ ...entry, verified: !!ok });
  if (!ok) { console.error(`${it.id}: re-read does not match what was written — stopping`); break; }
  await sleep(PACE);
}
console.log(JSON.stringify({ written: report.written.length, refused: report.refused.length, skipped: report.skipped.length, rollback: dry ? null : rbFile }, null, 1));
fs.writeFileSync(flagVal("--report") || path.join(process.env.CLAUDE_JOB_DIR ? path.join(process.env.CLAUDE_JOB_DIR, "tmp") : ".", `apply-new-wp-report-${Date.now()}.json`), JSON.stringify(report, null, 1));
for (const r of report.refused) console.log("REFUSED", JSON.stringify(r));
