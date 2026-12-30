#!/usr/bin/env node
// check:facts-pencil-open — one locked field must not lock the empty fields beside it.
//
// THE BREAK (owner, 2026-11-11): on every crag route the ROUTE FACTS card's pencil opened the FLAG
// sheet, never the editor, while Location and Pitches on that same card read "Not on file yet". The
// card pencil called openFix("grade"), a crag route's grade is always HIGH (0406), and openFix sends
// a HIGH field's pencil to the flag sheet. The card heading said "High · locked" too, because
// HEAD_KEYS mapped "ROUTE FACTS" / "TECHNICAL STATS" to grade. The database was never the problem: it
// locks per field and an empty field is LOW (_route_field_level_for), so it would take the edit.
//
// What this holds:
//   1. lib/firstEditable.js — a pencil covering several fields opens at an empty field first, then a
//      medium one, never at a locked one while an open one exists, and never at a key the level map
//      does not carry; all-locked returns the first key (that pencil then opens the flag sheet).
//   2. RouteDetail.jsx — the facts card's no-field pencil goes through factsPencilKey/firstEditable,
//      not a bare "grade" fallback.
//   3. CragFactSection.tsx — a section's pencil picks its field through firstEditable.
//   4. lib/confidence.jsx — "ROUTE FACTS" and "TECHNICAL STATS" are not in HEAD_KEYS.
//   5. TechStats.tsx — the grade carries its own ConfChip, so the lock is still SHOWN on the grade.
//   6. Every facts card and crag facts section has ONE flag, on its heading, that covers everything in it (owner,
//      2026-12-30), and each label the cards print maps to an edit-form key the database knows.
//   7. The flag is in ONE PLACE on every heading: the last thing on its row, after Edit (owner, 2026-12-30).
// Each source check is run against the pre-fix text too (the injection suite below) and must fail it.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { firstEditable } from "../lib/firstEditable.js";
import { factFields } from "../lib/cragFactField.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(ROOT, p), "utf8");
const fails = [];
const fail = (m) => fails.push(m);
const eq = (got, want, what) => { if (got !== want) fail(`firstEditable ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };

// 1. Behaviour.
const crag = { grade: "high", location: "low", pitchCount: "low", length: "medium", bolts: "high" };
eq(firstEditable(crag, ["grade", "location", "pitchCount"]), "location", "grade locked, location empty");
eq(firstEditable(crag, ["grade", "bolts", "length", "pitchCount"]), "pitchCount", "prefers an empty field over a medium one");
eq(firstEditable(crag, ["grade", "bolts", "length"]), "length", "a medium field when nothing is empty");
eq(firstEditable(crag, ["grade", "bolts"]), "grade", "all locked returns the first key");
eq(firstEditable(crag, ["grade", "notAFormKey", "bolts"]), "grade", "an unknown key is never chosen as open");
eq(firstEditable(null, ["location", "grade"]), "location", "no levels loaded returns the first key");
eq(firstEditable(crag, [null, undefined, "", "location"]), "location", "empty keys are skipped");
eq(firstEditable(crag, []), null, "no keys");

// What a card's flag covers: every fact label the cards print resolves to real edit-form keys, but for the derived tiles.
const DERIVED = ["Vertical relief", "Water sources", "Prominence"];
const formKeys = new Set([...["supabase/migrations"].flatMap((d) => readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith(".sql")).map((f) => read(path.join(d, f))))
  .flatMap((sql) => [...sql.matchAll(/insert into (?:public\.)?contribution_fields[^;]*?values([^;]*?)(?:on conflict|;)/gi)]).flatMap((m) => [...m[1].matchAll(/\(\s*'([A-Za-z]+)'\s*,/g)].map((x) => x[1]))]);
if (formKeys.size < 60) fail(`only ${formKeys.size} contribution_fields keys read from the migrations; the reader is broken`);
const tileLabels = [...read("src/components/TechStats.tsx").matchAll(/(?:stats|facts|climbFacts|climbMiss)\.(?:push|unshift)\(\["([^"]+)"/g)].map((m) => m[1]);
if (tileLabels.length < 25) fail(`only ${tileLabels.length} fact labels read from TechStats.tsx; the reader is broken`);
for (const l of new Set(["Composite grade", "First ascent", ...tileLabels])) if (!DERIVED.includes(l) && !factFields([l]).length) fail(`"${l}" is printed on a facts card but the card's flag does not cover it (factFields, lib/cragFactField.js)`);
const confSrc = read("lib/confidence.jsx");
const headKeys = new Set([...((confSrc.match(/export const HEAD_KEYS = \{([\s\S]*?)\n\};/) || [])[1] || "").matchAll(/"([^"]+)":/g)].map((m) => m[1]));
if (headKeys.size < 25) fail(`only ${headKeys.size} HEAD_KEYS read from lib/confidence.jsx; the reader is broken`);
const secMap = (confSrc.match(/const SECTION_FIELDS = \{([\s\S]*?)\n\};/) || [])[1] || "";
const flagKeys = [...factFields(tileLabels.concat("Composite grade", "First ascent")), ...[...secMap.matchAll(/"([A-Za-z]+)"/g)].map((m) => m[1])];
for (const k of new Set(flagKeys)) if (!formKeys.has(k)) fail(`a flag covers "${k}", which is not a contribution_fields key, so the database would drop it`);

// 2-6. Source.
const SRC = {
  rd: read("RouteDetail.jsx"),
  sec: read("src/components/CragFactSection.tsx"),
  conf: read("lib/confidence.jsx"),
  ts: read("src/components/TechStats.tsx"),
  core: read("ClimbMatchCore.jsx"),
  head: read("src/components/CardHead.tsx"),
  all: Object.fromEntries([...readdirSync(path.join(ROOT, "src/components")).filter((f) => f.endsWith(".tsx")).map((f) => "src/components/" + f), "ClimbMatchCore.jsx", "RouteDetail.jsx"].map((f) => [f, read(f)])),
};
function sourceFindings(s) {
  const out = [];
  if (/openFix\(typeof f==="string"\?f:"grade"\)/.test(s.rd)) out.push("RouteDetail.jsx: the facts card pencil falls back to openFix(\"grade\"), so a locked grade sends the whole card to the flag sheet");
  if (!/const factsPencilKey=function\(\)\{[^}]*firstEditable\(/.test(s.rd)) out.push("RouteDetail.jsx: factsPencilKey no longer picks its field through firstEditable");
  if (!/openFix\(typeof f==="string"\?f:factsPencilKey\(\)\)/.test(s.rd)) out.push("RouteDetail.jsx: the facts card pencil does not call factsPencilKey()");
  if (!/firstEditable\(/.test(s.sec)) out.push("CragFactSection.tsx: the section pencil does not pick its field through firstEditable");
  const hk = (s.conf.match(/export const HEAD_KEYS = \{([\s\S]*?)\n\};/) || [])[1];
  if (hk == null) out.push("lib/confidence.jsx: HEAD_KEYS not found");
  else {
    const live = hk.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const h of ["ROUTE FACTS", "TECHNICAL STATS"]) if (live.includes(`"${h}"`)) out.push(`lib/confidence.jsx: HEAD_KEYS maps "${h}" again, so the card heading wears the grade's lock`);
  }
  if (!/<ConfChip level=\{_gradeLv\}/.test(s.ts)) out.push("TechStats.tsx: the grade no longer carries its own ConfChip, so a locked grade is not shown as locked");
  // 6. One flag per card, for everything on it (owner, 2026-12-30): the flag used to sit on the grade and file "Grade".
  if (/onFlag=\{/.test(s.ts)) out.push("TechStats.tsx: a fact inside the card carries its own flag again; the card heading's SectionFlag covers them all");
  if (!/<CardHead action=\{[^\n]{0,240}<SectionFlag title=\{o\.title\} items=\{_items\}\/><\/>\}>\{o\.title\}<\/CardHead>/.test(s.ts)) out.push("TechStats.tsx: the facts card's heading does not end in its SectionFlag, so the card has no flag in the flag's one place");
  if (!/<SectionFlag title=\{title\} items=/.test(s.sec)) out.push("CragFactSection.tsx: the section's heading has no SectionFlag");
  // 7. ONE PLACE for the flag (owner, 2026-12-30): last on the heading's row, after Edit.
  if (!/\{action\}\{_flag\?[^\n]{0,120}<HeadFlag /.test(s.core)) out.push("ClimbMatchCore.jsx SL: the flag is not the last thing on the heading's row, after its action");
  if (!/\{action\}\{_k&&_onFlag\?<HeadFlag [^\n]*:null\}<\/span><\/div>;/.test(s.head)) out.push("CardHead.tsx: the flag is not the last thing on the heading's row, after its action");
  if (/onFlag/.test((s.conf.match(/export function ConfChip[\s\S]*?\n\}/) || ["onFlag"])[0])) out.push("lib/confidence.jsx: ConfChip draws a flag again, beside the title instead of at the end of the row");
  for (const [f, t] of Object.entries(s.all)) {
    // A flagged heading's Edit goes in through `action`; as a sibling it is drawn after the flag.
    for (const m of t.matchAll(/<CardHead\b[^\n]{0,400}?>([^<>{}\n]+)<\/CardHead>(\s*[^\n]{0,160})/g)) if (headKeys.has(m[1].trim().toUpperCase()) && /^\s*(?:<\/(?:span|div)>)?\s*(?:\{[A-Za-z_]+\?)?(?:<span[^>]*>)?<(?:Area)?EditIconButton/.test(m[2])) out.push(`${f}: ${m[1]} has its Edit beside the CardHead, not in its action, so the flag is not last`);
    for (const m of t.matchAll(/<SectionFlag [^\n]*?\/>\s*(?:\{[A-Za-z_]+\?)?<(?:(?:Area)?EditIconButton|CragFactPencil)/g)) out.push(`${f}: a SectionFlag comes before Edit (${m[0].slice(0, 60)}), not last on the row`);
  }
  return out;
}
sourceFindings(SRC).forEach(fail);

// Injection: each mutation is the pre-fix shape and must be caught.
const INJECT = [
  ["card pencil back to grade", (s) => ({ ...s, rd: s.rd.split("f:factsPencilKey()").join("f:\"grade\"") })],
  ["section pencil without firstEditable", (s) => ({ ...s, sec: s.sec.replace(/firstEditable/g, "firstRow") })],
  ["ROUTE FACTS back in HEAD_KEYS", (s) => ({ ...s, conf: s.conf.replace("export const HEAD_KEYS = {", "export const HEAD_KEYS = {\n  \"ROUTE FACTS\": \"grade\",") })],
  ["flag back on the grade", (s) => ({ ...s, ts: s.ts.replace("<ConfChip level={_gradeLv} label=\"Grade\" compact/>", "<ConfChip level={_gradeLv} label=\"Grade\" compact onFlag={f}/>") })],
  ["card flag removed", (s) => ({ ...s, ts: s.ts.replace("<SectionFlag title={o.title}", "<span title={o.title}") })],
  ["section flag removed", (s) => ({ ...s, sec: s.sec.replace("<SectionFlag title={title}", "<span title={title}") })],
  ["SL's flag before its action", (s) => ({ ...s, core: s.core.replace("{action}{_flag?", "{_flag?") })],
  ["CardHead's flag before its action", (s) => ({ ...s, head: s.head.replace("{action}{_k&&_onFlag?", "{_k&&_onFlag?") })],
  ["a flag back in the level chip", (s) => ({ ...s, conf: s.conf.replace("export function ConfChip({ level,", "export function ConfChip({ onFlag, level,") })],
  ["a crag section's flag before its pencil", (s) => ({ ...s, all: { ...s.all, x: '<SectionFlag title={title} items={a}/><CragFactPencil title={title}/>' } })],
  ["Edit beside a flagged CardHead", (s) => ({ ...s, all: { ...s.all, x: '<CardHead>RACK</CardHead>{onEdit?<EditIconButton onClick={onEdit}/>:null}' } })],
  ["grade chip removed", (s) => ({ ...s, ts: s.ts.replace("<ConfChip level={_gradeLv}", "<span data-x={_gradeLv}") })],
];
for (const [name, mut] of INJECT) {
  const m = mut(SRC);
  if (JSON.stringify(m) === JSON.stringify(SRC)) { fail(`injection "${name}" changed nothing — its anchor is stale`); continue; }
  if (!sourceFindings(m).length) fail(`injection "${name}" was NOT caught`);
}

if (fails.length) {
  console.error("check:facts-pencil-open FAILED:\n  - " + fails.join("\n  - "));
  process.exit(1);
}
console.log(`check:facts-pencil-open: ok — firstEditable behaves (8 cases), the facts card and section pencils open at an open field, the grade carries its own lock, one flag covers each whole card, every heading's flag is last on its row, and ${INJECT.length}/${INJECT.length} injections caught`);
