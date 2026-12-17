#!/usr/bin/env node
// The mechanical gate for the rappel-section-gap fill (audits/rappel-section-gap/README.md).
//
// A writer reads each route's OWN text and proposes one short `rappels` line, or a skip with a reason.
// This script decides, per line, whether it may be written. A line that fails any rule is moved to the
// skips file with the rule it failed, so its route stays in audit:rappel-section-gap's list.
//
//   1. Every number in the line appears in the route's own text (as digits or as a word).
//   2. One rope only: no two-rope wording (TWO_ROPE_TEXT), no stated drop past 37 m / 121 ft. A route
//      whose text describes a two-rope descent gets the one fixed sentence, TWO_ROPE_LINE.
//   3. A line that starts "None" reads as no-rappel to rappelsAreNone; any other line does not.
//   Also refused: markup, all-caps runs, a source's name, anything over 240 characters.
//
//   node scripts/oneoff/rappel-gap-validate.mjs --rows rows.json --in out-001.json --n 001
//     rows.json: { "<route id>": <snapshot row, snake_case> } — the route's own text
//     out-NNN.json: { "<route id>": { "rappels": "..." } | { "skip": "<reason>" } }
//   writes audits/rappel-section-gap/batch-NNN.json and skips-NNN.json
//
//   node scripts/oneoff/rappel-gap-validate.mjs --selftest
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { TWO_ROPE_TEXT } from "../audit-rappel-one-rope.mjs";
import { rappelsAreNone } from "../../lib/rappelText.js";

export const TWO_ROPE_LINE = "A single rope does not reach the stations on this descent, and no single-rope stations are recorded.";
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, single: 1, double: 2, twice: 2, once: 1 };
const txt = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
const numsOf = (s) => {
  const out = new Set();
  for (const m of String(s).replace(/(\d),(\d{3})\b/g, "$1$2").matchAll(/\d+(?:\.\d+)?/g)) out.add(String(+m[0]));
  for (const m of String(s).toLowerCase().matchAll(/\b[a-z]+\b/g)) if (m[0] in WORDS && !["single", "double", "twice", "once"].includes(m[0])) out.add(String(WORDS[m[0]]));
  return out;
};
const textNums = (s) => {
  const out = numsOf(s);
  for (const m of String(s).toLowerCase().matchAll(/\b[a-z]+\b/g)) if (m[0] in WORDS) out.add(String(WORDS[m[0]]));
  return out;
};
const SOURCE_RE = /\b(?:mountain ?project|summitpost|supertopo|peakbagger|the ?crag|guidebook|according to|beckey|nelson|cascade alpine guide|mp\.com|\.com\b|https?:)/i;

/** null when the line may be written, else the rule it fails. `own` is the route's whole stored text. */
export function lineProblem(line, own) {
  const s = String(line || "").trim();
  if (!s) return "empty";
  if (s.length > 240) return "over 240 characters";
  if (/[<>*#`_\[\]{}|]/.test(s)) return "markup";
  if (/\b[A-Z]{4,}\b/.test(s.replace(/\b(?:WI|AI|M|YDS|UIAA|NCCS|USFS|NPS|BLM|FS|SR|US|II|III|IV|VI)\d*\b/g, ""))) return "all-caps run";
  if (SOURCE_RE.test(s)) return "names a source";
  if (s === TWO_ROPE_LINE) return TWO_ROPE_TEXT.test(own) ? null : "two-rope sentence on a route whose text names no two-rope descent";
  if (TWO_ROPE_TEXT.test(s)) return "two-rope wording";
  for (const m of s.replace(/(\d),(\d{3})\b/g, "$1$2").matchAll(/(\d+(?:\.\d+)?)\s*-?\s*(m|meters?|metres?|ft|feet|foot|')(?![a-z])/gi)) {
    const v = +m[1], unit = m[2].toLowerCase();
    const before = s.slice(Math.max(0, m.index - 14), m.index);
    if (/\b(?:at|to|near|above|below|around|from|reach|elevation|about\s+at)\s+(?:~|about\s+|roughly\s+)?$/i.test(before) && v > 400) continue; /* an elevation, not a drop */
    if (/^\s*ropes?\b/i.test(s.slice(m.index + m[0].length)) && /^m/.test(unit) && v <= 70) continue; /* a rope's length, not a drop */
    if (/^m/.test(unit) ? v > 37 : v > 121) return `a ${m[1]} ${m[2]} drop is past one 70 m rope`;
  }
  if (/\b80\s?-?\s?(?:m|meters?|metres?)\b/i.test(own) && /\b80\s?-?\s?m(?:eters?|etres?)?\s+ropes?\b|\b80\s?m\b/i.test(own) && !/\b80\b/.test(s)) return "the route's text calls for an 80 m rope and the line hides it";
  const have = textNums(own);
  for (const n of numsOf(s)) if (!have.has(n)) return `number ${n} is not in the route's own text`;
  const none = /^none\b/i.test(s);
  if (none !== rappelsAreNone({ rappels: s })) return none ? "starts None but does not read as no-rappel" : "reads as no-rappel without starting None";
  return null;
}

export function ownText(r) {
  return ["descent_text", "descent", "overview", "description", "beta", "approach", "gear", "pitch_detail", "climbing_route", "approach_variants", "bail", "rappel_count_note", "length_m", "pitches"].map((k) => txt(r[k])).join("\n");
}

function selftest() {
  let fail = 0;
  const t = (label, got, want) => { const ok = got === want; if (!ok) fail++; console.log(`  ${ok ? "ok  " : "FAIL"} ${label}${ok ? "" : ` got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`); };
  const own = "Descend the gully, then make two rappels of 30 m from slung horns. Two 60 m ropes speed it up.";
  t("numbers from the text", lineProblem("Two rappels of about 30 m from slung horns.", own), null);
  t("a number the writer added", lineProblem("3 rappels of about 30 m.", own), "number 3 is not in the route's own text");
  t("two-rope wording refused", lineProblem("Two rappels with two 60 m ropes.", own), "two-rope wording");
  t("fixed two-rope sentence where the text says two ropes", lineProblem(TWO_ROPE_LINE, own), null);
  t("fixed two-rope sentence where it does not", lineProblem(TWO_ROPE_LINE, "One rappel of 20 m."), "two-rope sentence on a route whose text names no two-rope descent");
  t("a drop past one rope", lineProblem("One rappel of 50 m.", "One rappel of 50 m."), "a 50 m drop is past one 70 m rope");
  t("feet past one rope", lineProblem("A 150 ft rappel.", "A 150 ft rappel."), "a 150 ft drop is past one 70 m rope");
  t("None that denies", lineProblem("None. The descent is a walk-off.", "walk off, no rappel"), null);
  t("None that affirms", lineProblem("None fixed; rappel the route from trees.", "rappel the route"), "starts None but does not read as no-rappel");
  t("a source name", lineProblem("One rappel per Mountain Project.", "one rappel"), "names a source");
  t("markup", lineProblem("**One** rappel.", "one rappel"), "markup");
  t("over 240", lineProblem("x".repeat(241), ""), "over 240 characters");
  t("a rope length is not a drop", lineProblem("The line can be rappelled with a single 60 m rope.", "a single 60 m rope"), null);
  t("an 80 m rope the line leaves out", lineProblem("Rappel Blowhard.", "rappel Blowhard with an 80 m rope"), "the route's text calls for an 80 m rope and the line hides it");
  t("an elevation is not a drop", lineProblem("Rappel from the anchor at 1,200 ft.", "anchor at 1200 ft, rappel"), null);
  console.log(fail ? `rappel-gap-validate selftest: ${fail} FAILURE(S)` : "rappel-gap-validate selftest: ok");
  process.exit(fail ? 1 : 0);
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
const argv = process.argv.slice(2);
const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
if (!isMain) { /* imported for its rule */ }
else if (argv.includes("--selftest")) selftest();
else {
  const rows = JSON.parse(fs.readFileSync(arg("--rows"), "utf8"));
  const input = JSON.parse(fs.readFileSync(arg("--in"), "utf8"));
  const n = arg("--n");
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "audits", "rappel-section-gap");
  const batch = {}, skips = {}; const why = {};
  for (const [id, v] of Object.entries(input)) {
    const r = rows[id];
    if (!r) { skips[id] = "not in the snapshot rows"; continue; }
    if (r.rappels != null && txt(r.rappels).trim() !== "") { skips[id] = "rappels already stored"; continue; }
    if (!v || v.skip || !v.rappels) { skips[id] = (v && v.skip) || "no line proposed"; continue; }
    const p = lineProblem(v.rappels, ownText(r));
    if (p) { skips[id] = `refused: ${p} — proposed ${JSON.stringify(v.rappels)}`; why[p.replace(/\d+(\.\d+)?/g, "N")] = (why[p.replace(/\d+(\.\d+)?/g, "N")] || 0) + 1; continue; }
    batch[id] = { area: r.area_id, set: { rappels: String(v.rappels).trim() } };
  }
  fs.writeFileSync(path.join(dir, `batch-${n}.json`), JSON.stringify(batch, null, 1) + "\n");
  fs.writeFileSync(path.join(dir, `skips-${n}.json`), JSON.stringify(skips, null, 1) + "\n");
  console.log(`batch-${n}: ${Object.keys(batch).length} lines pass, ${Object.keys(skips).length} skipped`, why);
}
