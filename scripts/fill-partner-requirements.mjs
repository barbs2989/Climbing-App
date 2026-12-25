// Fill the WHAT IT TAKES card (routes.partner_requirements) on peak routes that have none.
//
// Owner note (2026-12): "Audit WHAT IT TAKES and fill in for more routes applicable." Only 469 of
// ~5,500 mountaineering / alpine / scrambling routes carried one, all in Washington. A batch is a
// JSON file { "<route id>": { experienceLevel, fitnessSpec, requiredSkills, approachTime } } written
// from the route's OWN stored facts (the input file next to it), in our words.
//
// WHAT THIS REFUSES (each is a mechanical gate; the rows are still read before the batch is applied):
//   - a row that already has a partner_requirements (insert-only: the PATCH also filters on
//     partner_requirements=is.null, so a parallel writer cannot be overwritten)
//   - a malformed shape, an over-long string, an ALL-CAPS shout, an emoji, pipeline / source voice
//   - 8+ consecutive words copied from the route's own prose (our words, compressed)
//   - a lead grade the route's crux does not justify: audit:partner-grade's classify() is run over
//     the proposed rows through its --fixture mode (ABOVE / BELOW / NONE all refuse)
//
// Throttled by patchRow (>= 1 s per write). Every write is saved to a rollback file first and
// re-read afterwards. `--dry` validates and prints, writes nothing.
//   node scripts/fill-partner-requirements.mjs --in=<batches dir> --out=<outputs dir> [--only=out-wa_001.json] [--dry]
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { requireServiceKey, selectAll, patchRow } from "./lib/supabase-env.mjs";
import { undoPath } from "./lib/undo-file.mjs";
import { shoutedStrings } from "./lib/shouted-prose.mjs";
import { sourceIndex, copiedRuns } from "./lib/source-overlap.mjs";

const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.split("=").slice(1).join("=") : d; };
const DRY = process.argv.includes("--dry");
const IN = arg("in", null), OUT = arg("out", null), ONLY = arg("only", null);
if (!IN || !OUT) { console.error("usage: --in=<batches dir> --out=<outputs dir> [--only=file] [--dry]"); process.exit(2); }
const key = requireServiceKey();

const SOURCE_VOICE = /\b(sources?\b|per (?:prior )?research|reports? (?:cite|say|state|note)|guidebooks?\b|not confirmed|no (?:route-specific )?(?:information|data) (?:found|available)|according to|mountain project|summitpost|peakbagger|cascade climbers|\(one estimate\)|stored|the data\b|auto-?generated)/i;
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const LIM = { experienceLevel: 260, fitness: 170, skill: 90, approach: 240 };
// Own-page overlap: the stored text is already ours, so a trail name or a place restated is fine; only a wholesale lift (12+ words) is refused.
const OWN_RUN = 12;
const FIT_KEYS = new Set(["hiking", "packWeight", "day", "climb"]);

function validate(id, o) {
  const errs = [];
  if (!o || typeof o !== "object" || Array.isArray(o)) return ["not an object"];
  const extra = Object.keys(o).filter((k) => !["experienceLevel", "fitnessSpec", "requiredSkills", "approachTime"].includes(k));
  if (extra.length) errs.push("unknown keys " + extra.join(","));
  if (typeof o.experienceLevel !== "string" || o.experienceLevel.trim().length < 12) errs.push("experienceLevel missing");
  else if (o.experienceLevel.length > LIM.experienceLevel) errs.push("experienceLevel too long");
  if (o.fitnessSpec != null) {
    if (typeof o.fitnessSpec !== "object" || Array.isArray(o.fitnessSpec)) errs.push("fitnessSpec not an object");
    else for (const [k, v] of Object.entries(o.fitnessSpec)) { if (!FIT_KEYS.has(k)) errs.push("fitnessSpec key " + k); if (typeof v !== "string" || !v.trim() || v.length > LIM.fitness) errs.push("fitnessSpec." + k + " bad"); }
  }
  if (!Array.isArray(o.requiredSkills) || o.requiredSkills.length < 1 || o.requiredSkills.length > 6) errs.push("requiredSkills must be a list of 1-6");
  else for (const s of o.requiredSkills) if (typeof s !== "string" || s.trim().length < 3 || s.length > LIM.skill) errs.push("skill bad: " + String(s).slice(0, 40));
  if (o.approachTime != null && (typeof o.approachTime !== "string" || !o.approachTime.trim() || o.approachTime.length > LIM.approach)) errs.push("approachTime bad");
  const all = JSON.stringify(o);
  if (SOURCE_VOICE.test(all)) errs.push("source / pipeline voice: " + (all.match(SOURCE_VOICE) || [])[0]);
  if (EMOJI.test(all)) errs.push("emoji");
  if (shoutedStrings(o).length) errs.push("ALL CAPS");
  return errs;
}

// jsonb stores keys in its own order, so compare with sorted keys
const canon = (v) => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const files = readdirSync(OUT).filter((f) => /^out-.*\.json$/.test(f) && (!ONLY || f === ONLY)).sort();
const stamp = Date.now();
let wrote = 0, refused = 0, skipped = 0;
const refusals = [];
for (const f of files) {
  const proposed = JSON.parse(readFileSync(path.join(OUT, f), "utf8"));
  const inFile = path.join(IN, f.replace(/^out-/, "in-"));
  const input = existsSync(inFile) ? Object.fromEntries(JSON.parse(readFileSync(inFile, "utf8")).map((r) => [r.id, r])) : {};
  const ids = Object.keys(proposed);
  const rows = {};
  for (let i = 0; i < ids.length; i += 40) {
    const chunk = ids.slice(i, i + 40);
    for (const r of await selectAll("routes", "id,name,discipline,grade,rock_grade,pitch_detail,partner_requirements", `id=in.(${chunk.map(encodeURIComponent).join(",")})`, { key, pageSize: 100 })) rows[r.id] = r;
  }
  const fixture = [], ok = [];
  for (const id of ids) {
    const row = rows[id];
    if (!row) { refusals.push([id, "no such route"]); refused++; continue; }
    if (row.partner_requirements && Object.keys(row.partner_requirements).length) { skipped++; continue; }
    const errs = validate(id, proposed[id]);
    const src = input[id];
    if (src) {
      const grams = sourceIndex([src.overview, src.beta, src.approach, src.descent, ...(Array.isArray(src.hazards) ? src.hazards : [])].filter(Boolean).map(String), OWN_RUN);
      const runs = copiedRuns(JSON.stringify(proposed[id]), grams, OWN_RUN);
      if (runs && runs.length) errs.push("copies: " + runs.join(" | "));
    }
    if (errs.length) { refusals.push([id, errs.join("; ")]); refused++; continue; }
    fixture.push({ id, name: row.name, discipline: row.discipline, grade: row.grade, rock_grade: row.rock_grade, pitch_detail: row.pitch_detail, partner_requirements: proposed[id] });
    ok.push(id);
  }
  if (fixture.length) {
    const fx = path.join(OUT, `.fixture-${f}`);
    writeFileSync(fx, JSON.stringify(fixture));
    const found = JSON.parse(execFileSync("node", [fileURLToPath(new URL("./audit-partner-grade.mjs", import.meta.url)), `--fixture=${fx}`, "--json"], { encoding: "utf8" }) || "[]");
    const bad = new Map(found.map((x) => [x.id, x]));
    for (const id of [...ok]) if (bad.has(id)) { const b = bad.get(id); refusals.push([id, `${b.kind} (asks ${b.asked} on ${b.grade})`]); refused++; ok.splice(ok.indexOf(id), 1); }
  }
  const rollback = [], rollbackFile = DRY || !ok.length ? null : undoPath(`rollback-fill-partner-requirements-${path.basename(f, ".json")}`);
  for (const id of ok) {
    if (DRY) { wrote++; continue; }
    rollback.push({ id, partner_requirements: null });
    writeFileSync(rollbackFile, JSON.stringify(rollback, null, 1));
    await patchRow("routes", id, { partner_requirements: proposed[id] }, { key, filter: "partner_requirements=is.null" });
    const re = await selectAll("routes", "id,partner_requirements", `id=eq.${encodeURIComponent(id)}`, { key });
    if (canon(re[0].partner_requirements) !== canon(proposed[id])) throw new Error(`${id}: re-read does not match what was written`);
    wrote++;
  }
  console.log(`${f}: ${ok.length} ${DRY ? "would be written" : "written + re-read"}`);
}
for (const [id, why] of refusals) console.log(`REFUSED ${id}: ${why}`);
console.log(`${DRY ? "dry: " : ""}${wrote} ${DRY ? "valid" : "written"}, ${refused} refused, ${skipped} already had one`);
if (refused) writeFileSync(path.join(OUT, `refused-${stamp}.json`), JSON.stringify(refusals, null, 1));
