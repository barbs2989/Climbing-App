#!/usr/bin/env node
// audit:rappel-section-gap — a route whose OWN text describes rappelling, with nothing in RAPPELS.
//
// Owner note, 2026-10-25 (Whitehorse, Northwest Shoulder): "there's no main rappel section. Audit all
// routes for this gap." The Plan tab draws RAPPELS from `rappels` (prose) and `rappel_detail` (the station
// list). A route that stores neither gets the empty box, or no section at all, even when the DESCENT
// paragraph right above it says "rappel the route from V-threads". Measured 2026-12-08 on the whole
// catalog: 2,570 routes past one pitch, 1,412 of them with the rappel in the descent notes themselves.
//
// What it reads: the NIGHTLY STATIC SNAPSHOT the offline download uses (<site>/states/index.json and its
// parts), not the database. A whole-catalog text scan is exactly the read the DB gate exists to prevent,
// and the snapshot is at most a day old. So: network only, no key, no DB slot.
//
// Scope, the same rule the page uses to decide whether RAPPELS is a question the route can have
// (RoutePlanTab): not a boulder problem, and not a single-pitch crag line (it lowers off; filling
// `rappels` there would put a RAPPELS section on a page the owner took the descent off, 2026-11-11).
//
// Report-only, exit 0. A hit is a route to READ: the word also turns up in a place name ("Rappel Notch"),
// in a neighbour's anchor, in "rappel in to clean it", and in a retreat note. The 2026-12 pass read every
// hit and left those blank on purpose, so a non-zero count is not a defect by itself.
//
//   node scripts/audit-rappel-section-gap.mjs [--state Washington] [--list 30] [--json] [--selftest]
import fs from "fs";
import zlib from "zlib";
import { RAP_WORD_RE } from "../lib/rappelText.js";

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? (argv[i + 1] ?? true) : d; };
const SITE = String(arg("--site", "https://barbs2989.github.io/Climbing-App")).replace(/\/$/, "");
const CRAG = ["sport", "trad", "toprope", "bouldering"];
const txt = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));

/* Stock advice an importer put on hundreds of rows ("verify hardware and rope length before lowering or
   rappelling"). It describes no descent: 330-odd of the 2026-12-24 pass's hits were this sentence alone. */
const STOCK_ADVICE = /\b(?:verify|check)\b[^.;]*\bbefore lowering or rappell?ing\b|\bestablished anchors for lowering or rappell?ing\b/gi;

/** Routes a reader already opened and left blank on purpose (audits/rappel-section-gap/skips-NNN.json). */
export function readAndSkipped(dir = new URL("../audits/rappel-section-gap/", import.meta.url)) {
  const out = new Set();
  for (const f of fs.readdirSync(dir)) if (/^skips-\d+\.json$/.test(f)) for (const id of Object.keys(JSON.parse(fs.readFileSync(new URL(f, dir), "utf8")))) out.add(id);
  return out;
}

/** null, or { where: "descent" | "other", fields: [...] } for a route row (snake_case, as stored). */
export function rappelSectionGap(r) {
  if (!r) return null;
  if (txt(r.rappels).trim() !== "") return null;
  if (Array.isArray(r.rappel_detail) && r.rappel_detail.length) return null;
  if (r.discipline === "bouldering") return null;
  const multi = +r.pitches > 1 || +r.length_m > 60;
  if (CRAG.includes(String(r.discipline)) && !multi) return null;
  const fields = ["descent_text", "descent", "overview", "description", "beta", "approach", "gear", "pitch_detail", "climbing_route", "approach_variants"]
    .filter((k) => RAP_WORD_RE.test(txt(r[k]).replace(STOCK_ADVICE, "")));
  if (!fields.length) return null;
  return { where: fields.some((k) => k === "descent_text" || k === "descent") ? "descent" : "other", fields };
}

function selftest() {
  let fail = 0;
  const t = (label, got, want) => { const ok = got === want; if (!ok) fail++; console.log(`  ${ok ? "ok  " : "FAIL"} ${label}${ok ? "" : ` got ${got} want ${want}`}`); };
  const w = (r) => { const g = rappelSectionGap(r); return g ? g.where : null; };
  t("descent says rappel, nothing stored", w({ discipline: "alpine", descent_text: "Most parties make one rappel past the schrund." }), "descent");
  t("the same route once `rappels` is written", w({ discipline: "alpine", rappels: "1 rappel of about 30 m.", descent_text: "one rappel" }), null);
  t("a station list fills it too", w({ discipline: "alpine", rappel_detail: [{ n: 1 }], descent_text: "rappel" }), null);
  t("only a pitch note mentions it", w({ discipline: "trad", pitches: 4, pitch_detail: [{ n: 3, notes: "Rap from the tree." }] }), "other");
  t("single-pitch sport line: out of scope", w({ discipline: "sport", pitches: 1, descent: "Rappel from the anchor." }), null);
  t("a long single-pitch-count trad line is in scope", w({ discipline: "trad", pitches: 1, length_m: 90, descent: "Two raps." }), "descent");
  t("boulder problem: out of scope", w({ discipline: "bouldering", descent: "rappel" }), null);
  t("no rappel word anywhere", w({ discipline: "alpine", descent_text: "Walk off the back." }), null);
  t("'wrap' and 'trap' are not rappels", w({ discipline: "alpine", descent_text: "Wrap a sling; avoid the terrain trap." }), null);
  t("stock advice is not a descent", w({ discipline: "alpine", descent_text: "Use established anchors or descent paths; verify hardware and rope length before lowering or rappelling." }), null);
  t("stock advice beside a real rappel still counts", w({ discipline: "alpine", descent_text: "Verify rope length before lowering or rappelling. Rappel the route." }), "descent");
  t("the skip files are found", readAndSkipped().size > 0, true);
  t("abseil counts", w({ discipline: "ice", descent: "Abseil from threads." }), "descent");
  console.log(fail ? `audit:rappel-section-gap selftest: ${fail} FAILURE(S)` : "audit:rappel-section-gap selftest: ok");
  process.exit(fail ? 1 : 0);
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (!isMain) { /* imported for its rule */ }
else if (argv.includes("--selftest")) selftest();
else {
  const get = async (u) => { const res = await fetch(u); if (!res.ok) throw new Error(`GET ${u} -> ${res.status}`); return Buffer.from(await res.arrayBuffer()); };
  const idx = JSON.parse((await get(`${SITE}/states/index.json`)).toString("utf8"));
  const STATE = arg("--state", null), LIST = +arg("--list", 20);
  const hits = [], done = readAndSkipped(); let routes = 0;
  for (const [state, v] of Object.entries(idx.states)) {
    if (STATE && state.toLowerCase() !== String(STATE).toLowerCase()) continue;
    for (const p of v.parts) {
      const j = JSON.parse(zlib.gunzipSync(await get(`${SITE}/states/${p.file}`)).toString("utf8"));
      for (const r of j.routes) { routes++; const g = rappelSectionGap(r); if (g) hits.push({ id: r.id, state, name: r.name, discipline: r.discipline, read: done.has(r.id), ...g }); }
    }
  }
  if (!routes) { console.error("audit:rappel-section-gap: read ZERO routes from the snapshot — refusing to call that clean"); process.exit(1); }
  if (argv.includes("--json")) { console.log(JSON.stringify(hits, null, 1)); process.exit(0); }
  const fresh = hits.filter((h) => !h.read), inDescent = fresh.filter((h) => h.where === "descent");
  for (const h of inDescent.slice(0, LIST)) console.log(`${h.id} (${h.name}, ${h.discipline}, ${h.state}): ${h.fields.join(", ")}`);
  console.log(`\naudit:rappel-section-gap: snapshot of ${new Date(idx.generatedAt).toISOString().slice(0, 10)}, ${routes} routes; ` +
    `${hits.length} mention rappelling with nothing in RAPPELS. ${hits.length - fresh.length} were already read and left blank on purpose; ` +
    `${fresh.length} never read (${inDescent.length} in the descent notes, ${fresh.length - inDescent.length} only elsewhere). Report-only: read each before writing.`);
}
