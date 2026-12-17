// READ-ONLY reviewer for the trip-profile SIBLING round (research-data/trip-profile-2026-12-16/). The agents
// were told to COPY a sibling route's stored, cited approach points onto a route with no waypoints. This
// checks that they copied and invented nothing, before apply-trip-profile-new-waypoints.mjs sees the file:
//   - `from` is a sibling listed for the route's own area in the worklist;
//   - every point equals one of that sibling's stored points exactly (type, name, distMi, elev, sources);
//   - no Summit or Topout (a sibling's summit is measured up the sibling's own line);
//   - a point two siblings of one area state differently is dropped (they disagree);
//   - the points keep the sibling's order, and a list that is only the Trailhead is dropped.
// Writes the cleaned array per batch to --out DIR (same file names) and prints what it dropped and why.
//   node scripts/oneoff/review-trip-profile-siblings.mjs --worklist DIR --out DIR results8/*.json
import fs from "fs";
import path from "path";

const args = process.argv.slice(2);
const val = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
const WL = val("--worklist"), OUT = val("--out");
const files = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--worklist" && args[i - 1] !== "--out");
if (!WL || !OUT || !files.length) { console.error("usage: --worklist DIR --out DIR results.json ..."); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((q) => [q, x[q]])) : x));
const pt = (w) => canon({ type: w.type, name: w.name, distMi: Number(w.distMi), elev: w.elev == null ? null : Number(w.elev), sources: [...(w.sources || [])].sort() });
let kept = 0, emptied = 0, dropped = 0;
const log = [];
for (const f of files) {
  const wl = JSON.parse(fs.readFileSync(path.join(WL, path.basename(f)), "utf8"));
  const res = JSON.parse(fs.readFileSync(f, "utf8"));
  const route = Object.fromEntries(wl.routes.map((r) => [r.id, r]));
  const out = [];
  for (const it of res) {
    const r = route[it.id];
    const wps = Array.isArray(it.waypoints) ? it.waypoints : [];
    if (!r) { log.push(`${it.id}: not in the worklist batch, dropped`); dropped++; continue; }
    if (!wps.length) { out.push({ id: it.id, waypoints: [], unresolved: it.unresolved || "" }); emptied++; continue; }
    const sibs = wl.siblings[r.area_id] || [];
    const sib = sibs.find((s) => s.id === it.from);
    if (!sib) { log.push(`${it.id}: from "${it.from}" is not a sibling on ${r.area_id}, dropped`); out.push({ id: it.id, waypoints: [], unresolved: "review: no such sibling" }); dropped++; continue; }
    // A point (by name) that the area's siblings state two ways is disputed.
    const byName = {};
    for (const s of sibs) for (const w of s.waypoints) if (w.distMi != null) (byName[w.name] = byName[w.name] || new Set()).add(canon({ d: Number(w.distMi), e: w.elev == null ? null : Number(w.elev) }));
    const sibKeys = sib.waypoints.map(pt);
    const good = [], why = [];
    let last = -1;
    for (const w of wps) {
      if (w.type === "Summit" || w.type === "Topout") { why.push(`${w.name}: ${w.type} not copied`); continue; }
      const k = sibKeys.indexOf(pt(w));
      if (k < 0) { why.push(`${w.name}: not an exact copy of a ${sib.id} point`); continue; }
      if (k <= last) { why.push(`${w.name}: out of the sibling's order`); continue; }
      if (byName[w.name] && byName[w.name].size > 1) { why.push(`${w.name}: siblings disagree`); continue; }
      if (w.type !== "Trailhead" && !(w.sources || []).length) { why.push(`${w.name}: no source`); continue; }
      last = k; good.push({ type: w.type, name: w.name, distMi: Number(w.distMi), ...(w.elev != null ? { elev: Number(w.elev) } : {}), sources: w.sources || [] });
    }
    if (why.length) log.push(`${it.id}: ${why.join("; ")}`);
    if (good[0] && good[0].type !== "Trailhead") { log.push(`${it.id}: first point is not the Trailhead, dropped`); good.length = 0; }
    if (good.length < 2) { out.push({ id: it.id, waypoints: [], unresolved: "review: " + (why.join("; ") || "only the trailhead") }); dropped++; continue; }
    out.push({ id: it.id, from: sib.id, waypoints: good, why: it.why || "", unresolved: it.unresolved || "" });
    kept++;
  }
  fs.writeFileSync(path.join(OUT, path.basename(f)), JSON.stringify(out, null, 1) + "\n");
}
for (const l of log) console.log("  " + l);
console.log(`review: ${kept} routes kept, ${emptied} left empty by the agents, ${dropped} dropped on review`);
