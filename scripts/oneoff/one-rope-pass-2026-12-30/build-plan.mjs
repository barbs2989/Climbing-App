#!/usr/bin/env node
// Offline. Turns decisions.mjs and the rows as they were read into plan.json, and refuses to write it unless every
// route the audit named has a decision and every planned row clears audit:rappel-one-rope's own test.
//   node scripts/oneoff/one-rope-pass-2026-12-30/build-plan.mjs <findings.json> <rows.json>
//   findings.json: `node scripts/audit-rappel-one-rope.mjs --json`; rows.json: those routes' id, name, area_id,
//   rappel_detail, rappels, rappel_count_note as stored.
import fs from "node:fs";
import { findings } from "../../audit-rappel-one-rope.mjs";
import { H, KEEP, CLEAR, LONG, LISTS, LINES } from "./decisions.mjs";

const [, , foundPath, rowsPath] = process.argv;
const found = JSON.parse(fs.readFileSync(foundPath, "utf8"));
const rows = new Map(JSON.parse(fs.readFileSync(rowsPath, "utf8")).map((r) => [r.id, r]));
const plan = [], problems = [];
const lineAfterClear = (r, given) => {
  if (given === KEEP) return r.rappels;
  if (typeof given === "string") return given;
  if (r.rappels == null || r.rappels === H) return H;
  problems.push(`${r.id}: its rappels line is neither empty nor the fixed sentence, and no new line is given: ${JSON.stringify(r.rappels)}`);
  return r.rappels;
};
for (const b of found) {
  const r = rows.get(b.id);
  if (!r) { problems.push(`${b.id}: no row read`); continue; }
  const hasList = Array.isArray(r.rappel_detail) && r.rappel_detail.length > 0;
  const long = b.f.some((x) => x.kind === "station");
  const set = {}; let kind;
  if (long) {
    kind = "clear-long"; set.rappel_detail = null;
    const line = lineAfterClear(r, LONG[b.id]); if (line !== r.rappels) set.rappels = line;
  } else if (hasList) {
    const d = LISTS[b.id];
    if (!d) { problems.push(`${b.id}: a station list with two-rope wording and no decision`); continue; }
    if (d === CLEAR || d.clear) {
      kind = "clear-list"; set.rappel_detail = null;
      const line = lineAfterClear(r, d === CLEAR ? undefined : d.clear); if (line !== r.rappels) set.rappels = line;
    } else {
      kind = "reword-list";
      const next = r.rappel_detail.map((x) => ({ ...x }));
      for (const w of d.reword) {
        const st = next.find((x) => x.n === w.n);
        if (!st || typeof st[w.field] !== "string") { problems.push(`${b.id}: station ${w.n} has no ${w.field}`); continue; }
        st[w.field] = w.to;
      }
      set.rappel_detail = next;
    }
  } else {
    kind = "reword-line";
    if (!(b.id in LINES)) { problems.push(`${b.id}: a rappels line with two-rope wording and no decision`); continue; }
    set.rappels = LINES[b.id];
  }
  const after = { ...r, ...set };
  const left = findings(after);
  if (left.length) problems.push(`${b.id}: still fails the one-rope test after the plan: ${left.map((x) => x.detail).join("; ")}`);
  if (!Object.keys(set).length) { problems.push(`${b.id}: nothing to change`); continue; }
  plan.push({ id: r.id, name: r.name, kind, expect: { name: r.name, area_id: r.area_id, rappels: r.rappels, rappel_count_note: r.rappel_count_note, rappel_detail: r.rappel_detail }, set });
}
for (const [name, table] of [["LONG", LONG], ["LISTS", LISTS], ["LINES", LINES]]) for (const id of Object.keys(table)) if (!plan.some((p) => p.id === id)) problems.push(`${id}: listed in ${name} but not a finding today (or refused above)`);
if (problems.length) { problems.forEach((p) => console.error("  " + p)); console.error(`${problems.length} problem(s). plan.json was not written.`); process.exit(1); }
fs.writeFileSync(new URL("./plan.json", import.meta.url), JSON.stringify(plan, null, 1) + "\n");
const n = (k) => plan.filter((p) => p.kind === k).length;
console.log(`${plan.length} routes planned: ${n("clear-long")} lists removed for a rappel past one rope's reach, ${n("clear-list")} lists removed for two-rope notes, ${n("reword-list")} lists reworded, ${n("reword-line")} rappels lines reworded.`);
