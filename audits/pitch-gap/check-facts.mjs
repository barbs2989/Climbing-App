// Round 3 review aid: mechanical checks on a drafted batch that validate.mjs does not make.
//  - every pitch/rappel lengthM, bolt count and grade token is findable in the route's saved text
//    (a length as metres, or as feet that round to it);
//  - one rope only: no rappel station over 35 m, a 31-35 m station says 70 m in its notes, no two-rope wording
//    anywhere in the entry;
//  - set.rappels / set.descent_text: only on a blank row value, <= 240 chars (rappels), every number in the line is in
//    the text, a "None" line reads as no-rappel and any other line does not, no pitch list in descent_text;
//  - only `rappels` and `descent_text` may be under `set`.
// Flags are for a reader to settle, not an automatic refusal.  Usage: node audits/pitch-gap/check-facts.mjs drafts/b471.json
import fs from "fs";
import os from "os";
import path from "path";
import { TWO_ROPE_TEXT } from "../../scripts/audit-rappel-one-rope.mjs";
import { rappelsAreNone } from "../../lib/rappelText.js";
import { hasPitchList } from "../../lib/pitchListInProse.js";
import { TWO_ROPE_LINE } from "../../scripts/oneoff/rappel-gap-validate.mjs";

const CTX = path.join(process.env.PITCH_TEXT_DIR || path.join(os.homedir(), "dev/mp-data/_mp/_pitchtext"), "ctx");
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, single: 1, a: 1, an: 1, once: 1, twice: 2, double: 2, couple: 2 };
let flags = 0;
for (const f of process.argv.slice(2)) {
  const d = JSON.parse(fs.readFileSync(f, "utf8"));
  console.log(f);
  for (const [id, e] of Object.entries(d)) {
    if (id === "skip_reasons") continue;
    const say = (m) => { flags++; console.log(`  ${id}: ${m}`); };
    const cp = path.join(CTX, id + ".json");
    if (!fs.existsSync(cp)) { say("no ctx"); continue; }
    const c = JSON.parse(fs.readFileSync(cp, "utf8"));
    const text = fs.readFileSync(c.source_text_path, "utf8").replace(/(\d),(\d{3})\b/g, "$1$2");
    const low = text.toLowerCase();
    const nums = new Set([...text.matchAll(/\d+(?:\.\d+)?/g)].map((m) => String(+m[0])));
    for (const m of low.matchAll(/\b[a-z]+\b/g)) if (m[0] in WORDS) nums.add(String(WORDS[m[0]]));
    const lenOk = (L) => {
      if (nums.has(String(L))) return true;
      for (const n of nums) { const ft = +n; if (Math.round(ft * 0.3048) === L) return true; }
      return false;
    };
    const gradeOk = (g) => {
      const t = String(g).toLowerCase().replace(/\s+/g, "");
      const flat = low.replace(/\s+/g, "");
      if (flat.includes(t)) return true;
      const bare = t.replace(/^5\./, "");
      return new RegExp(`(^|[^0-9.])\\.?${bare.replace(/[.+*?()[\]\\]/g, "\\$&")}([^0-9a-z]|$)`).test(low) || /class/.test(t);
    };
    for (const p of e.pitch_detail || []) {
      if (p.lengthM != null && !lenOk(p.lengthM)) say(`P${p.pitch} lengthM ${p.lengthM} not in text`);
      if (p.bolts != null && !nums.has(String(p.bolts))) say(`P${p.pitch} bolts ${p.bolts} not in text`);
      if (p.grade && !gradeOk(p.grade)) say(`P${p.pitch} grade ${p.grade} not in text`);
    }
    for (const r of e.rappel_detail || []) {
      if (r.lengthM != null && !lenOk(r.lengthM)) say(`rap ${r.n} lengthM ${r.lengthM} not in text`);
      if (r.lengthM > 35) say(`rap ${r.n} is ${r.lengthM} m: over one rope`);
      else if (r.lengthM >= 31 && !/70/.test(`${r.notes || ""} ${r.station || ""}`)) say(`rap ${r.n} is ${r.lengthM} m and does not name a 70 m rope`);
    }
    const strings = [];
    const walk = (v, k) => { if (typeof v === "string") strings.push([k, v]); else if (v && typeof v === "object") for (const [kk, vv] of Object.entries(v)) walk(vv, kk); };
    walk({ p: e.pitch_detail, r: e.rappel_detail, s: e.set }, "");
    for (const [k, s] of strings) {
      if (s === TWO_ROPE_LINE) continue;
      const m = s.match(TWO_ROPE_TEXT);
      if (m) say(`two-rope wording in ${k}: "${m[0]}"`);
      const drop = [...s.matchAll(/(\d+)\s?(m|meters?|metres?|ft|feet|foot|')(?![a-z])\s*(?:rap|rappel|drop|abseil)/gi)];
      for (const x of drop) { const mm = /^m/i.test(x[2]) ? +x[1] : +x[1] * 0.3048; if (mm > 35.5) say(`${k} states a ${x[0]} over one rope`); }
      if (/[A-Z]{4,}/.test(s.replace(/\b(?:YDS|PG13)\b/g, ""))) say(`all-caps in ${k}: "${s.match(/[A-Z]{4,}/)[0]}"`);
    }
    const set = e.set || {};
    for (const k of Object.keys(set)) if (k !== "rappels" && k !== "descent_text") say(`set.${k} is not allowed in this round`);
    for (const k of ["rappels", "descent_text"]) {
      if (!(k in set)) continue;
      const v = set[k];
      if (typeof v !== "string" || !v.trim()) { say(`set.${k} empty`); continue; }
      if (c.row[k] != null && String(c.row[k]).trim()) say(`set.${k} would overwrite a stored value`);
      if (v === TWO_ROPE_LINE) continue;
      for (const m of v.replace(/(\d),(\d{3})\b/g, "$1$2").matchAll(/\d+(?:\.\d+)?/g)) if (!nums.has(String(+m[0]))) say(`set.${k} number ${m[0]} not in text`);
      for (const m of v.toLowerCase().matchAll(/\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g)) if (!nums.has(String(WORDS[m[1]]))) say(`set.${k} number "${m[1]}" not in text`);
    }
    if ("rappels" in set && typeof set.rappels === "string") {
      const v = set.rappels;
      if (v.length > 240) say(`set.rappels is ${v.length} chars`);
      const none = rappelsAreNone({ rappels: v, rappelDetail: e.rappel_detail || [] });
      if (/^\s*none\b/i.test(v) && !none) say("set.rappels starts None but does not read as no-rappel");
      if (!/^\s*none\b/i.test(v) && rappelsAreNone({ rappels: v })) say("set.rappels reads as no-rappel");
      if (/^\s*none\b/i.test(v) && (e.rappel_detail || []).length) say("set.rappels says None beside a rappel table");
    }
    if (typeof set.descent_text === "string" && hasPitchList(set.descent_text)) say("set.descent_text holds a pitch list");
    if (!(e.pitch_detail || []).length && !(e.rappel_detail || []).length && !Object.keys(set).length) say("entry writes nothing");
  }
}
console.log(flags ? `${flags} flag(s) to read` : "no flags");
