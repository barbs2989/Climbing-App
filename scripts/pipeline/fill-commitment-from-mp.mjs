// fill-commitment-from-mp.mjs — fill a blank `commitment` (the NCCS overall grade, I to VI) from the Mountain Project
// route pages already on disk. MP prints it on the page's Type line: "Trad, Alpine, 1200 ft (364 m), 9 pitches, Grade IV".
// Nothing is fetched. This is the overall "alpine grade" US climbers use; `alpine_grade` holds only the French one (0671).
//
//   node scripts/pipeline/fill-commitment-from-mp.mjs                      plan only: counts, held rows, no writes
//   node scripts/pipeline/fill-commitment-from-mp.mjs --apply [--limit N]  write, paced (owner's bulk-write rule)
//   node scripts/pipeline/fill-commitment-from-mp.mjs --selftest           the parser and the hold rule; no DB, no files
//
// MP_DIR (default ~/dev/mp-data/_mp) holds _routes/<mpId>.html and the import's exact MP-id maps
// (_map/<state>.json: { mpRouteId: ourRouteId }). Per route:
//   FILL      every MP page mapped to it that states a grade states the SAME one, and holdReason() is empty.
//   HOLD      MP's grade does not fit the climb MP describes on the same line ("30 ft, Grade V"). Listed, not written.
//   CONFLICT  two MP pages disagree. Listed, not written.
//   A stored commitment is never replaced. Boulders and top-ropes are skipped: the grade times a day out.
// Measured 2026-12-23 where both were on file: 240 of 273 stored values equal MP's, the rest mostly one step apart.
//
// Writes: 20 rows of one value per PATCH, only where the column is still null, one second per ROW, stopping if the app's
// own reads slow down. Every chunk is re-read. Re-run after any crawl adds pages: filled rows are skipped.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { selectAll, requireServiceKey, SUPABASE_URL, headers, anonKey } from "../lib/supabase-env.mjs";

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const li = args.indexOf("--limit");
const LIMIT = li >= 0 ? Number(args[li + 1]) : Infinity;
const MP_DIR = process.env.MP_DIR || path.join(os.homedir(), "dev/mp-data/_mp");
const CHUNK = 20, PER_ROW_MS = 1000;
const MOUNTAIN = new Set(["alpine", "mountaineering", "scrambling", "ice", "mixed"]);
const SKIP = new Set(["bouldering", "toprope"]);
const NUM = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The Type line of an MP route page: { grade, ft, pitches } with nulls for what it does not state. */
export function parseType(html) {
  const m = /Type:<\/td>\s*<td>\s*([^<]*)</.exec(html);
  if (!m) return null;
  const t = m[1].replace(/\s+/g, " ").trim();
  const g = /\bGrade (VII|VI|V|IV|III|II|I)\b/.exec(t), ft = /([\d,]+) ft\b/.exec(t), p = /(\d+) pitch/.exec(t);
  return { grade: g ? g[1] : null, ft: ft ? Number(ft[1].replace(/,/g, "")) : null, pitches: p ? Number(p[1]) : null };
}

/* Climbers type this field by hand, and some read it as difficulty: a 30 ft sport climb says "Grade V". A crag climb
   must be long enough, in feet OR pitches, for the day its grade claims. A mountain or ice climb gets far more room,
   because the approach and the descent count toward its grade: only a one-pitch line claiming a long day is held. */
const CRAG_MIN = { 1: [0, 1], 2: [200, 2], 3: [400, 4], 4: [600, 6], 5: [900, 8], 6: [1200, 10], 7: [1200, 10] };
const MOUNTAIN_MIN = { 1: [0, 1], 2: [0, 1], 3: [100, 2], 4: [200, 2], 5: [400, 3], 6: [1000, 8], 7: [1000, 8] };
export function holdReason(discipline, { grade, ft, pitches }) {
  const mountain = MOUNTAIN.has(discipline);
  if (mountain && ft == null && pitches == null) return ""; // nothing on the line to contradict it
  const [minFt, minP] = (mountain ? MOUNTAIN_MIN : CRAG_MIN)[NUM[grade]];
  if ((ft ?? 0) >= minFt || (pitches ?? 1) >= minP) return "";
  return `Grade ${grade} on ${ft ?? "?"} ft, ${pitches ?? 1} pitch(es)`;
}

if (args.includes("--selftest")) {
  const page = (t) => `<td>Type:</td>\n <td>\n  ${t}\n </td>`;
  const cases = [
    [parseType(page("Trad, Alpine, 1,200 ft (364 m), 9 pitches, Grade IV")), { grade: "IV", ft: 1200, pitches: 9 }],
    [parseType(page("Sport, 180 ft (55 m), 2 pitches")), { grade: null, ft: 180, pitches: 2 }],
    [parseType(page("Trad, Alpine, Grade VI")), { grade: "VI", ft: null, pitches: null }],
    [parseType("<p>no such line</p>"), null],
    [!!holdReason("sport", { grade: "V", ft: 30, pitches: null }), true],
    [!!holdReason("trad", { grade: "II", ft: null, pitches: null }), true],
    [!!holdReason("trad", { grade: "III", ft: 400, pitches: 3 }), false],
    [!!holdReason("ice", { grade: "V", ft: 542, pitches: 4 }), false],
    [!!holdReason("ice", { grade: "III", ft: 70, pitches: null }), true],
    [!!holdReason("alpine", { grade: "IV", ft: null, pitches: null }), false],
  ];
  const bad = cases.filter(([a, b]) => JSON.stringify(a) !== JSON.stringify(b));
  bad.forEach((c) => console.error("FAIL", JSON.stringify(c)));
  console.log(`${cases.length - bad.length}/${cases.length} self-test cases pass`);
  process.exit(bad.length ? 1 : 0);
}

const mapDir = path.join(MP_DIR, "_map"), pageDir = path.join(MP_DIR, "_routes"), outDir = path.join(MP_DIR, "_commitment");
for (const d of [mapDir, pageDir]) if (!fs.existsSync(d)) throw new Error(`no ${d} — set MP_DIR to the Mountain Project store`);
fs.mkdirSync(outDir, { recursive: true });

const oursToMp = new Map();
for (const f of fs.readdirSync(mapDir).filter((n) => n.endsWith(".json"))) {
  let d;
  try { d = JSON.parse(fs.readFileSync(path.join(mapDir, f), "utf8")); } catch { console.error(`unreadable map ${f}`); continue; }
  if (!d || typeof d !== "object" || Array.isArray(d)) continue;
  for (const [mp, ours] of Object.entries(d)) if (typeof ours === "string") {
    if (!oursToMp.has(ours)) oursToMp.set(ours, new Set());
    oursToMp.get(ours).add(mp);
  }
}

// Reading 60,000+ pages takes minutes, so each page's parsed line is cached and only new pages are read.
const cacheFile = path.join(outDir, "types.json");
const types = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, "utf8")) : {};
let fresh = 0;
for (const f of fs.readdirSync(pageDir)) {
  const id = f.replace(/\.html$/, "");
  if (id === f || id in types) continue;
  types[id] = parseType(fs.readFileSync(path.join(pageDir, f), "utf8"));
  fresh++;
}
fs.writeFileSync(cacheFile, JSON.stringify(types));
console.log(`pages ${Object.keys(types).length} (${fresh} new), stating a grade ${Object.values(types).filter((t) => t && t.grade).length}`);

const key = requireServiceKey();
const wanted = [...oursToMp].filter(([, mps]) => [...mps].some((m) => types[m] && types[m].grade)).map(([id]) => id);
const live = [];
for (let i = 0; i < wanted.length; i += 150) {
  live.push(...await selectAll("routes", "id,discipline,commitment",
    `id=in.(${encodeURIComponent(wanted.slice(i, i + 150).map((x) => `"${x}"`).join(","))})`, { pageSize: 1000, key }));
}
const fill = [], hold = [], conflict = [], differ = [], stats = {};
for (const r of live) {
  if (SKIP.has(r.discipline)) continue;
  const stated = [...oursToMp.get(r.id)].map((m) => ({ mp: m, ...types[m] })).filter((t) => t.grade);
  const s = (stats[r.discipline] ||= { fill: 0, hold: 0, stored: 0 });
  if (r.commitment) { s.stored++; if (r.commitment !== stated[0].grade) differ.push({ id: r.id, stored: r.commitment, mp: stated[0].grade }); continue; }
  if (new Set(stated.map((t) => t.grade)).size > 1) { conflict.push({ id: r.id, stated }); continue; }
  const why = stated.map((t) => holdReason(r.discipline, t)).find(Boolean);
  if (why) { s.hold++; hold.push({ id: r.id, discipline: r.discipline, why }); continue; }
  s.fill++;
  fill.push({ id: r.id, discipline: r.discipline, value: stated[0].grade, mp: stated.map((t) => t.mp) });
}
console.table(stats);
console.log(`FILL ${fill.length} | HOLD ${hold.length} | CONFLICT ${conflict.length} | stored and different ${differ.length}`);
fs.writeFileSync(path.join(outDir, "plan.json"), JSON.stringify({ fill, hold, conflict, differ }, null, 1));
console.log(`plan: ${path.join(outDir, "plan.json")}`);
if (!APPLY) process.exit(0);

// A point read the app itself makes; if it slows or fails the database is struggling, and a bulk job stops.
async function healthy() {
  const t = Date.now();
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id&id=eq.${encodeURIComponent(fill[0].id)}`, { headers: headers(anonKey()) });
    return res.ok && Date.now() - t < 3000;
  } catch { return false; }
}
const batch = fill.slice(0, LIMIT);
if (!batch.length) process.exit(0);
const rollback = path.join(outDir, `rollback-${Date.now()}.json`); // every row here held NULL
fs.writeFileSync(rollback, JSON.stringify(batch.map((p) => ({ id: p.id, commitment: null, wrote: p.value }))));
console.log(`rollback: ${rollback}`);
const chunks = [];
for (const v of new Set(batch.map((p) => p.value))) {
  const ids = batch.filter((p) => p.value === v).map((p) => p.id);
  for (let i = 0; i < ids.length; i += CHUNK) chunks.push([v, ids.slice(i, i + CHUNK)]);
}
let written = 0, blank = 0, stopped = "";
for (const [i, [v, ids]] of chunks.entries()) {
  if (i % 5 === 0 && !(await healthy())) {
    console.error("database slow or failing — backing off 90 s");
    await sleep(90000);
    if (!(await healthy())) { stopped = "database still slow"; break; }
  }
  const inList = encodeURIComponent(ids.map((x) => `"${x}"`).join(","));
  const res = await fetch(`${SUPABASE_URL}/rest/v1/routes?id=in.(${inList})&commitment=is.null&select=id`,
    { method: "PATCH", headers: { ...headers(key), "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ commitment: v }) });
  if (!res.ok) { stopped = `PATCH ${res.status} ${(await res.text()).slice(0, 200)}`; break; } // never retried: re-run when healthy
  written += (await res.json()).length;
  const back = await selectAll("routes", "id,commitment", `id=in.(${inList})`, { pageSize: 1000, key });
  blank += ids.length - back.filter((r) => r.commitment).length;
  if (i % 25 === 0) console.log(`${new Date().toISOString()} chunk ${i + 1}/${chunks.length}, ${written} written, ${blank} still blank`);
  await sleep(ids.length * PER_ROW_MS);
}
console.log(`${stopped ? `STOPPED (${stopped})` : "DONE"}: ${written} of ${batch.length} written, ${blank} still blank after re-read`);
process.exit(stopped || blank ? 1 : 0);
