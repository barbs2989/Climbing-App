// Offline. Reads the rows census-pull.mjs kept and flags the ones whose own fields state different
// things about the rope: a different length, one rope against two, "enough" against "not enough".
// A flag is a candidate for a READER, never a fix by itself.
// Usage: node scripts/oneoff/rope-contradictions/census-flag.mjs <rows.jsonl> <out.json>
import fs from "fs";
const [, , inPath, outPath] = process.argv;
const FT = { 100: 30, 120: 37, 130: 40, 150: 46, 160: 50, 165: 50, 180: 55, 197: 60, 200: 60, 230: 70, 260: 80, 262: 80, 300: 90 };
const NUM = "(\\d{2,3})";
const M = "\\s?-?\\s?(m|meters?|metres?)\\b";
const F = "\\s?-?\\s?(ft|feet|foot|')";
// sentences that carry the word rope
function sentences(s) { return s.split(/(?<=[.!?;])\s+|\n+|","|":"/).map((x) => x.trim()).filter((x) => /\brop(e|es)\b/i.test(x)); }
function lengths(sent) {
  const out = new Set();
  // "60m rope", "60 m single rope", "ropes of 60 m", "rope: 60m", "200-foot rope"
  for (const m of sent.matchAll(new RegExp(`${NUM}${M}(?:\\s+(?:single|double|twin|half|dynamic|static|lead|glacier|skinny|light|thin|or longer|minimum))*\\s+ropes?`, "gi"))) out.add(+m[1]);
  for (const m of sent.matchAll(new RegExp(`ropes?\\s*(?:of|:|\\(|,|-|is|are|at least)?\\s*${NUM}${M}`, "gi"))) out.add(+m[1]);
  for (const m of sent.matchAll(new RegExp(`${NUM}${F}\\s+ropes?`, "gi"))) { const v = FT[+m[1]]; if (v) out.add(v); }
  for (const m of sent.matchAll(/\b(\d{2})s?\b(?=\s+(?:or|and|\/)\s+\d{2}\s?m\s+ropes?)/gi)) out.add(+m[1]);
  return [...out].filter((n) => [30, 35, 37, 40, 45, 46, 50, 55, 60, 70, 80, 90, 100].includes(n));
}
const TWO = /\b(two|2|double|twin|doubles|second)\s+(\d{2}\s?m\s+)?(ropes?|strands)|\bdouble[- ]rope rap|\btag line|\bpull cord|\btwo-rope/i;
const ONE = /\b(single|one|1)\s+(\d{2}\s?m\s+)?rope\b|\bsingle-rope\b|\bone-rope\b/i;
const NEG = /\b(not (long )?enough|too short|will not reach|won't reach|does not reach|doesn't reach|do not reach|not sufficient|insufficient|cannot reach|can't reach|not reach)\b/i;
const HEDGE = /\b(barely|just barely|only just|just reaches|just long enough|rope stretch|exactly)\b/i;
const OK = /\b(sufficient|suffices|is enough|works|will do|is fine|adequate|is plenty|reaches|is all you need|standard)\b/i;
const REQ = /\b(required|mandatory|necessary|needed|need|must|essential|minimum|at least|recommended|bring|take)\b/i;
const rows = fs.readFileSync(inPath, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const flagged = []; const tally = {};
for (const r of rows) {
  const per = {}; // field -> [{s, lens, two, one, neg, hedge, ok, req}]
  for (const [k, v] of Object.entries(r)) {
    if (v == null || ["id", "area_id", "name", "discipline", "grade", "pitches", "length_m", "rope_length_m", "rope_type"].includes(k)) continue;
    const text = typeof v === "string" ? v : JSON.stringify(v);
    const ss = sentences(text);
    if (ss.length) per[k] = ss.map((s) => ({ s: s.slice(0, 400), lens: lengths(s), two: TWO.test(s), one: ONE.test(s), neg: NEG.test(s), hedge: HEDGE.test(s), ok: OK.test(s), req: REQ.test(s) }));
  }
  const all = Object.entries(per).flatMap(([k, a]) => a.map((x) => ({ k, ...x })));
  const reasons = [];
  const lens = new Set(all.flatMap((x) => x.lens));
  const hdr = r.rope_length_m;
  if (hdr != null && [...lens].some((n) => n !== hdr)) reasons.push("header-vs-text");
  if (lens.size >= 2) reasons.push("two-lengths");
  // one rope said somewhere, two said elsewhere (the same sentence saying both is usually a comparison)
  const ones = all.filter((x) => x.one && !x.two), twos = all.filter((x) => x.two && !x.one);
  if (ones.length && twos.length) reasons.push("one-vs-two");
  if (r.rope_type && /single/i.test(r.rope_type) && twos.length) reasons.push("type-single-vs-two");
  if (r.rope_type && /(double|twin|half)/i.test(r.rope_type) && ones.length) reasons.push("type-double-vs-one");
  const hedges = all.filter((x) => x.hedge && x.lens.length), negs = all.filter((x) => x.neg && x.lens.length), oks = all.filter((x) => x.ok && x.lens.length && !x.neg && !x.hedge);
  if (hedges.length && oks.length) reasons.push("barely-vs-enough");
  if (negs.length && oks.length && negs.some((n) => oks.some((o) => o.lens.some((l) => n.lens.includes(l))))) reasons.push("enough-vs-not-enough");
  // a measured rappel longer than half the stated rope
  const longest = Array.isArray(r.rappel_detail) ? Math.max(0, ...r.rappel_detail.map((x) => +(x && (x.length_m ?? x.lengthM ?? x.m)) || 0)) : 0;
  const rope = hdr || (lens.size === 1 ? [...lens][0] : null);
  if (longest && rope && longest > rope / 2 + 1 && !twos.length) reasons.push("rappel-longer-than-half-rope");
  if (!reasons.length) continue;
  for (const x of reasons) tally[x] = (tally[x] || 0) + 1;
  flagged.push({ id: r.id, name: r.name, area_id: r.area_id, discipline: r.discipline, grade: r.grade, pitches: r.pitches, length_m: r.length_m, rope_length_m: hdr, rope_type: r.rope_type, longest_rappel_m: longest || undefined, reasons, said: Object.fromEntries(Object.entries(per).map(([k, a]) => [k, a.map((x) => x.s)])) });
}
fs.writeFileSync(outPath, JSON.stringify(flagged, null, 1));
console.log(rows.length, "rope rows;", flagged.length, "flagged", tally);
const byDisc = {}; for (const f of flagged) byDisc[f.discipline] = (byDisc[f.discipline] || 0) + 1; console.log(byDisc);
const bySt = {}; for (const f of flagged) { const s = f.id.split("_")[0]; bySt[s] = (bySt[s] || 0) + 1; } console.log(bySt);
