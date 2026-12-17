#!/usr/bin/env node
// One-off (owner note, "How you get there", follow-up 2026-12-02): exact-substring fixes to the stored
// text of single ways in (approach_variants[i].name / .notes) and to plain route columns, for the
// contradictions the per-approach hazard research turned up. Each fix names the text it expects;
// a fix whose `from` is not found exactly once is REFUSED, never guessed.
//
// Dry run by default; --apply writes (paced 1 s, rollback file first, re-read to reconcile).
// Usage: node scripts/oneoff/approach-variant-text-fixes-2026-12-02.mjs <fixes.json> [--apply]
//   fixes.json: [{ id, way?: <index>, field: "notes"|"name"|<routes column>, from, to }]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SUPABASE_URL, anonKey, headers, patchRow } from "../lib/supabase-env.mjs";

const file = process.argv[2];
const apply = process.argv.includes("--apply");
if (!file) { console.error("usage: <fixes.json> [--apply]"); process.exit(2); }
const fixes = JSON.parse(fs.readFileSync(file, "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SOURCE_RE = /mountain project|guidebook|according to|summitpost|peakbagger|\bwta\b|trip reports?/i;

const byId = {};
for (const f of fixes) (byId[f.id] ||= []).push(f);
const cols = (id) => ["id", "approach_variants", ...new Set(byId[id].filter((f) => f.way == null).map((f) => f.field))].join(",");
const get = async (id) => {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/routes?id=eq.${encodeURIComponent(id)}&select=${cols(id)}`, { headers: headers(anonKey()) });
  if (!r.ok) throw new Error(`read ${id} -> ${r.status}`);
  const j = await r.json();
  if (j.length !== 1) throw new Error(`read ${id} -> ${j.length} rows`);
  return j[0];
};
const once = (s, from) => typeof s === "string" && s.split(from).length === 2;
const build = (row, list) => {
  const body = {};
  let variants = null;
  for (const f of list) {
    if (SOURCE_RE.test(f.to)) throw new Error(`${f.id}: replacement names a source`);
    if (f.way != null) {
      variants ||= JSON.parse(JSON.stringify(row.approach_variants));
      const v = variants[f.way];
      if (!v || !once(v[f.field], f.from)) throw new Error(`${f.id}[${f.way}].${f.field}: text not found exactly once`);
      v[f.field] = v[f.field].replace(f.from, f.to);
    } else {
      const cur = body[f.field] ?? row[f.field];
      if (!once(cur, f.from)) throw new Error(`${f.id}.${f.field}: text not found exactly once`);
      body[f.field] = cur.replace(f.from, f.to);
    }
  }
  if (variants) body.approach_variants = variants;
  return body;
};

const before = {};
for (const id of Object.keys(byId)) {
  const row = await get(id);
  before[id] = row;
  build(row, byId[id]);
  console.log(`ok   ${id}: ${byId[id].length} fix(es) match`);
}
if (!apply) { console.log("DRY RUN — nothing written."); process.exit(0); }
const rb = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", `rollback-approach-text-fixes-${Date.now()}.json`);
fs.writeFileSync(rb, JSON.stringify(before, null, 1));
console.log("rollback saved: " + rb);
for (const id of Object.keys(byId)) {
  const want = build(await get(id), byId[id]);
  await patchRow("routes", id, want);
  await sleep(1000);
  const got = await get(id);
  const ok = Object.keys(want).every((k) => JSON.stringify(got[k]) === JSON.stringify(want[k]));
  console.log(ok ? `wrote ${id}, reconciles` : `MISMATCH ${id}`);
  if (!ok) process.exit(1);
}
