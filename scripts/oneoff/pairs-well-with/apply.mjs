// Write the researched PAIRS WELL WITH (research-data/pairs-well-with/out/*.json) into route_pairs (0591).
//
//   node scripts/oneoff/pairs-well-with/apply.mjs            # dry run: validates every file, writes nothing
//   node scripts/oneoff/pairs-well-with/apply.mjs --write    # upserts, one row per second, then re-reads
//
// A research file is `{ pairs: [{ a, b, note, sources, confidence, evidence, drop? }] }` in the shape
// research-data/pairs-well-with/BRIEF.md asks for. `drop: true` (set at review, with `why`) keeps an
// entry in the log without publishing it. `sources`, `confidence` and `evidence` stay in the file;
// the app never sees them.
//
// Refused before anything is written: an id the catalog does not hold, two routes in the same area
// (the page already lists those under "More on"), a route the section does not render on, a note
// that names a source, shouts, or is the wrong length, and a pair whose two climbs are already legs
// of one link-up (LINK-UPS, right below the section, says it in full). Every written row is read
// back and compared, because a 200 from PostgREST is not evidence the row changed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SUPABASE_URL, requireServiceKey, headers } from "../../lib/supabase-env.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const DIR = path.join(ROOT, "research-data/pairs-well-with/out");
const WRITE = process.argv.includes("--write");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = requireServiceKey();
const SHOWN = new Set(["alpine", "mountaineering", "scrambling", "ice", "mixed"]);

// Same throttle as scripts/lib/supabase-env.mjs: 30 s timeout, one minute's back-off and ONE retry
// on a timeout or 5xx, then stop.
async function call(url, init, what) {
  for (let attempt = 0; attempt < 2; attempt++) {
    let res = null, err = null;
    try { res = await fetch(url, { ...init, signal: AbortSignal.timeout(30000) }); } catch (e) { err = e; }
    if (res && res.status < 500) return res;
    const why = err ? String(err.message || err).slice(0, 80) : `HTTP ${res.status}`;
    if (attempt === 0) { console.error(`  ${what}: ${why} — backing off 60 s before one retry`); await sleep(60000); continue; }
    throw new Error(`${what}: ${why} twice — STOPPED (throttle rule). Re-run once the database answers.`);
  }
}

const BAD_TEXT = [/https?:\/\//i, /\b(mountain project|summitpost|peakbagger|cascadeclimbers|nwhikers|wta|mountaineers|mazamas|14ers\.com|beckey|guidebook|according to|trip reports?|fastest known)\b/i, /\b[A-Z]{4,}\b/, /!/, /\b(one|a|another) (group|party|team) (took|did|climbed|went)\b/i];
const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort();
const rows = new Map(), problems = [];
let dropped = 0;
// review.json: what the reviewer changed after reading every pair, kept apart from the research
// output so both stay readable. `{ a, b, drop: "<why>" }` withholds a pair; `{ a, b, note }` rewords it.
const REVIEW_FILE = path.join(ROOT, "research-data/pairs-well-with/review.json");
const review = new Map((fs.existsSync(REVIEW_FILE) ? JSON.parse(fs.readFileSync(REVIEW_FILE, "utf8")) : []).map((r) => [[r.a, r.b].sort().join("|"), r]));
const reviewUsed = new Set();
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
  for (const p of j.pairs || []) {
    const rv = review.get([p.a, p.b].sort().join("|"));
    if (rv) reviewUsed.add([p.a, p.b].sort().join("|"));
    if (p.drop || (rv && rv.drop)) { dropped++; continue; }
    if (rv && rv.note) p.note = rv.note;
    const where = `${f}:${p.a}+${p.b}`;
    if (!p.a || !p.b || p.a === p.b) { problems.push(`${where}: needs two different ids`); continue; }
    const note = String(p.note || "").replace(/\s+/g, " ").trim();
    if (note.length < 20 || note.length > 280) problems.push(`${where}: note must be 20-280 chars (${note.length})`);
    for (const re of BAD_TEXT) if (re.test(note)) problems.push(`${where}: note matches ${re}`);
    if (!Array.isArray(p.sources) || !p.sources.length) problems.push(`${where}: no sources in the research log`);
    const [route_a, route_b] = [p.a, p.b].sort();
    const k = route_a + "|" + route_b;
    if (rows.has(k)) continue; // a pair two batches both found: the first file's note stands
    rows.set(k, { route_a, route_b, note });
  }
}
const list = [...rows.values()];
for (const k of review.keys()) if (!reviewUsed.has(k)) problems.push(`review.json: ${k} matches no researched pair`);

// Every id must exist, be a climb the section renders on, and sit in a different area from its pair.
const allIds = [...new Set(list.flatMap((r) => [r.route_a, r.route_b]))];
const info = new Map();
for (let i = 0; i < allIds.length; i += 80) {
  const chunk = allIds.slice(i, i + 80);
  const res = await call(`${SUPABASE_URL}/rest/v1/routes?select=id,area_id,discipline&id=in.(${chunk.map((x) => `"${x}"`).join(",")})`, { headers: headers(key) }, "GET routes");
  for (const r of await res.json()) info.set(r.id, r);
  await sleep(200);
}
// Link-ups: a pair inside one link-up is already told in full by LINK-UPS.
const luRes = await call(`${SUPABASE_URL}/rest/v1/route_link_ups?select=id,route_ids&limit=2000`, { headers: headers(key) }, "GET route_link_ups");
const linkUps = await luRes.json();
const write = [], inLinkUp = [];
for (const r of list) {
  const a = info.get(r.route_a), b = info.get(r.route_b), where = `${r.route_a}+${r.route_b}`;
  if (!a || !b) { problems.push(`${where}: ${!a ? r.route_a : r.route_b} does not exist`); continue; }
  if (a.area_id === b.area_id) { problems.push(`${where}: both climbs are in ${a.area_id}`); continue; }
  for (const x of [a, b]) if (!SHOWN.has(x.discipline)) problems.push(`${where}: ${x.id} is ${x.discipline}, a page without the section`);
  const lu = linkUps.find((l) => (l.route_ids || []).includes(r.route_a) && (l.route_ids || []).includes(r.route_b));
  if (lu) { inLinkUp.push(`${where} (${lu.id})`); continue; }
  write.push(r);
}

console.log(`${files.length} file(s), ${list.length} pair(s) (${dropped} dropped at review), ${write.length} to write, ${inLinkUp.length} already one link-up, ${problems.length} problem(s)`);
problems.forEach((p) => console.log("  - " + p));
if (inLinkUp.length) console.log("not written, both climbs are legs of one link-up:\n  " + inLinkUp.join("\n  "));
if (problems.length) process.exit(1);
if (!WRITE) { console.log("dry run — nothing written (pass --write)"); process.exit(0); }

// Skip what the table already holds unchanged, so a re-run after more batches writes only the new rows.
const curRes = await call(`${SUPABASE_URL}/rest/v1/route_pairs?select=route_a,route_b,note&limit=10000`, { headers: headers(key) }, "GET route_pairs");
const cur = new Map((await curRes.json()).map((r) => [r.route_a + "|" + r.route_b, r.note]));
let wrote = 0;
for (const r of write) {
  if (cur.get(r.route_a + "|" + r.route_b) === r.note) continue;
  const res = await call(`${SUPABASE_URL}/rest/v1/route_pairs?on_conflict=route_a,route_b`, { method: "POST", headers: headers(key, { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=representation" }), body: JSON.stringify(r) }, `upsert ${r.route_a}+${r.route_b}`);
  const text = await res.text();
  if (!res.ok) throw new Error(`upsert ${r.route_a}+${r.route_b} -> ${res.status} ${text.slice(0, 200)}`);
  wrote++;
  await sleep(1000);
}

// Reconcile: read every row back and compare.
const res = await call(`${SUPABASE_URL}/rest/v1/route_pairs?select=route_a,route_b,note&limit=10000`, { headers: headers(key) }, "GET route_pairs");
const live = new Map((await res.json()).map((r) => [r.route_a + "|" + r.route_b, r.note]));
const bad = write.filter((r) => live.get(r.route_a + "|" + r.route_b) !== r.note);
console.log(`wrote ${wrote}; reconciled: ${write.length - bad.length}/${write.length} rows match; table holds ${live.size}`);
if (bad.length) { console.log("MISMATCH: " + bad.map((r) => r.route_a + "+" + r.route_b).join(", ")); process.exit(1); }
