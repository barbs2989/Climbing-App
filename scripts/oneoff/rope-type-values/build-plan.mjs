// Turns every rope type header outside the stored vocabulary (single, half, twin, double) into a value of that
// vocabulary, or clears it. A value is only ever REDUCED to what the stored phrase itself says; nothing is added.
// A length inside the phrase must already equal rope_length_m, or the route is listed for a reader instead.
// Usage: node scripts/oneoff/rope-type-values/build-plan.mjs <rows.jsonl> <plan-out.json>
import fs from "node:fs";
const [, , rowsPath, outPath] = process.argv;
const OK = new Set(["single", "half", "twin", "double"]);
const CLEAR = [
  [/^(none|n\/a)$/i, "no rope is not a rope type; a blank header says the same"],
  [/^(sport|trad|toprope)$/i, "a discipline, not a rope"],
  [/^dynamic$/i, "names no rope type"],
  [/optional|^handline$/i, "an optional rope or hand line is told in the rope note, not as a type"],
  [/^(light )?glacier rope$/i, "a glacier rope names a use, not a type; the rope note tells it"],
  [/^single or twin$/i, "names two types"],
  [/^double 60m x 9mm$/i, "stands against the single-rope rappel fields with no page behind it (rope audit)"],
];
const TO = [
  [/^(single dynamic|single dynamic rope|dynamic single|single|single rope|single glacier rope)$/i, "single"],
  [/^single \d+(-\d+)?m( dynamic| dry)?$/i, "single"],
  [/^single (dynamic )?(\(|\+ tagline|lead line \+)/i, "single"],
  [/^half-? ?rope$/i, "half"], [/^twin ropes$/i, "twin"], [/^double ropes$/i, "double"],
];
const rows = fs.readFileSync(rowsPath, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l));
const plan = [], odd = [], tally = {};
for (const r of rows) {
  const v = String(r.rope_type).trim(); if (OK.has(v)) continue;
  let to, why;
  const c = CLEAR.find(([re]) => re.test(v)); const t = TO.find(([re]) => re.test(v));
  if (c) { to = null; why = c[1]; } else if (t) { to = t[1]; why = "the phrase reduced to its rope type"; } else { odd.push({ id: r.id, rope_type: v, why: "no rule" }); continue; }
  const m = v.match(/(\d+)(?:-(\d+))?m/);
  if (m && !c) { const lo = +m[1], hi = +(m[2] || m[1]); if (r.rope_length_m == null || r.rope_length_m < lo || r.rope_length_m > hi) { odd.push({ id: r.id, rope_type: v, rope_length_m: r.rope_length_m, why: "length in the phrase is not the header length" }); continue; } }
  plan.push({ id: r.id, name: r.name, area_id: r.area_id, was: v, answer: why, edits: [{ field: "rope_type", value: to }] });
  const k = JSON.stringify(v) + " -> " + (to === null ? "blank" : to); tally[k] = (tally[k] || 0) + 1;
}
fs.writeFileSync(outPath, JSON.stringify(plan, null, 1));
for (const [k, n] of Object.entries(tally).sort((a, b) => b[1] - a[1])) console.log(n, k);
console.log(plan.length, "routes in the plan;", odd.length, "left for a reader"); if (odd.length) console.log(JSON.stringify(odd, null, 1));
