// Offline. Turns the researchers' answers into an apply plan, after the screening recorded in overrides.json.
//   node scripts/oneoff/rope-contradictions/build-plan.mjs <research-out-dir> <overrides.json> <candidates.json> <plan-out.json> rNN [rNN...]
// overrides: { skip: { id: "why" }, drop: { id: [edit indexes] }, replace: { id: [edits] }, add: { id: [edits] } }
// Only "two-source" and "one-source" answers become edits; "disputed" and "none" change nothing.
import fs from "node:fs";
const [, , dir, ovPath, candPath, outPath, ...files] = process.argv;
const cand = new Map(JSON.parse(fs.readFileSync(candPath, "utf8")).map((c) => [c.id, c]));
const ov = JSON.parse(fs.readFileSync(ovPath, "utf8"));
const HOUSE = "A single rope does not reach the stations on this descent, and no single-rope stations are recorded.";
const SOURCE_WORDS = /\b(mountain ?project|summitpost|thecrag|guidebook|according to|reports? say|accounts|research|sources?|beckey|supertopo|website|trip reports?)\b/i;
const plan = [], left = [];
for (const f of files) for (const r of JSON.parse(fs.readFileSync(`${dir}/${f}.json`, "utf8"))) {
  if (ov.skip?.[r.id]) { left.push({ id: r.id, why: "screened out: " + ov.skip[r.id] }); continue; }
  if (!["two-source", "one-source"].includes(r.confidence)) { left.push({ id: r.id, why: r.confidence + ": " + r.answer }); continue; }
  let edits = ov.replace?.[r.id] || (r.edits || []).filter((_, i) => !(ov.drop?.[r.id] || []).includes(i));
  edits = [...edits, ...(ov.add?.[r.id] || [])].map((e) => (e.field === "rappels" && e.replace === HOUSE ? { field: "rappels", value: HOUSE } : e));
  for (const e of edits) { const t = "value" in e ? String(e.value ?? "") : e.replace; if (SOURCE_WORDS.test(t)) throw new Error(`${r.id}.${e.field}: the new text names a source: ${t}`); }
  if (!edits.length) { left.push({ id: r.id, why: "no edit needed: " + r.answer }); continue; }
  if (!cand.has(r.id)) throw new Error(`${r.id}: not a candidate of this audit`);
  plan.push({ id: r.id, name: cand.get(r.id).name, area_id: cand.get(r.id).area_id, answer: r.answer, confidence: r.confidence, edits });
}
fs.writeFileSync(outPath, JSON.stringify(plan, null, 1));
fs.writeFileSync(outPath.replace(/\.json$/, "-left.json"), JSON.stringify(left, null, 1));
console.log(plan.length, "routes to change,", plan.reduce((n, p) => n + p.edits.length, 0), "edits;", left.length, "left unchanged");
