#!/usr/bin/env node
// Is any LIVE area description copied from the pages it was researched from?
//
// Every area batch since 2026-10-31 was checked at apply time (scripts/enrich/area-page-apply.mjs
// refuses an 8-word run shared with its review.sources). This re-checks what is live NOW, without
// the database: live text comes from the nightly public snapshot, sources from the batch files
// under audits/area-pages/. It answers three things:
//   1. which live descriptions no batch file accounts for (written by something else);
//   2. the batches applied BEFORE the check existed (batch-01..07), checked in full;
//   3. a random sample of the rest, re-checked against their sources as they read today.
//
// Usage: node scripts/oneoff/area-blurb-copy-audit.mjs --areas <areas.json from the snapshot>
//          [--sample 300] [--seed 7] [--out report.json] [--census-only]
import fs from "fs";
import path from "path";
import { checkEntry, words } from "../lib/source-overlap.mjs";

const args = process.argv.slice(2);
const argOf = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const areas = JSON.parse(fs.readFileSync(argOf("--areas"), "utf8"));
const SAMPLE = +argOf("--sample", 300), OUT = argOf("--out", "area-blurb-copy-audit.json");
let seed = +argOf("--seed", 7);
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

const ROOT = "audits/area-pages";
const batch = new Map(); // id -> { sources:Set, files:[], early:boolean, texts:Set }
const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith(".json")) read(p); } };
function read(p) {
  let j; try { j = JSON.parse(fs.readFileSync(p, "utf8")); } catch { return; }
  if (!j || typeof j !== "object" || Array.isArray(j)) return;
  const early = /^batch-0[1-7]-/.test(path.basename(p)) && path.dirname(p) === ROOT;
  for (const [id, v] of Object.entries(j)) {
    if (!v || typeof v !== "object" || typeof v.blurb !== "string") continue;
    const b = batch.get(id) || { sources: new Set(), files: [], early: false, texts: new Set() };
    for (const u of (v.review && v.review.sources) || []) if (/^https?:\/\//.test(u)) b.sources.add(u.split(/\s/)[0]);
    b.files.push(p); b.early = b.early || early; b.texts.add(v.blurb.trim()); batch.set(id, b);
  }
}
walk(ROOT);

const live = areas.filter((a) => a.blurb && a.blurb.trim());
const skeleton = (s) => s.replace(/5\.\d+[a-d+-]?|V\d+|V-easy|WI\d|\d+/g, "#");
const skel = new Map(); for (const a of live) { const k = skeleton(a.blurb); skel.set(k, (skel.get(k) || 0) + 1); }
const isTemplate = (a) => skel.get(skeleton(a.blurb)) >= 5 && words(a.blurb).length < 40;
const groups = { batched: [], batchedTextDiffers: [], template: [], unaccounted: [] };
for (const a of live) {
  const b = batch.get(a.id);
  if (isTemplate(a)) groups.template.push(a);
  else if (b && b.sources.size) (b.texts.has(a.blurb.trim()) ? groups.batched : groups.batchedTextDiffers).push(a);
  else groups.unaccounted.push(a);
}
console.log(`live descriptions ${live.length}: from a batch, text as filed ${groups.batched.length}; from a batch, text since changed ${groups.batchedTextDiffers.length}; counted one-liners built from our own numbers ${groups.template.length}; in no batch file ${groups.unaccounted.length}`);
const report = { counts: Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length])), unaccounted: groups.unaccounted.map((a) => ({ id: a.id, name: a.name, state: a._state, blurb: a.blurb })), checked: [] };
if (args.includes("--census-only")) { fs.writeFileSync(OUT, JSON.stringify(report, null, 1)); process.exit(0); }

const pool = [...groups.batched, ...groups.batchedTextDiffers];
const early = pool.filter((a) => batch.get(a.id).early);
const rest = pool.filter((a) => !batch.get(a.id).early);
for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
const todo = [...early, ...groups.batchedTextDiffers.filter((a) => !batch.get(a.id).early), ...rest.slice(0, SAMPLE)];
const seen = new Set(); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let hits = 0, unread = 0, n = 0;
for (const a of todo) {
  if (seen.has(a.id)) continue; seen.add(a.id);
  const b = batch.get(a.id);
  const r = await checkEntry({ blurb: a.blurb, review: { sources: [...b.sources] } });
  n++;
  if (!r.read) unread++;
  if (r.hits.length) { hits++; console.log(`COPIED RUN ${a.id}: ${r.hits.map((h) => h.runs.join(" | ")).join(" | ")}`); }
  report.checked.push({ id: a.id, early: b.early, listed: r.listed, read: r.read, runs: r.hits.flatMap((h) => h.runs) });
  if (n % 25 === 0) { console.log(`… ${n}/${todo.length} checked, ${hits} with a shared run, ${unread} with no readable source`); fs.writeFileSync(OUT, JSON.stringify(report, null, 1)); }
  await sleep(1200);
}
fs.writeFileSync(OUT, JSON.stringify(report, null, 1));
console.log(`checked ${n}: ${hits} with a run of 8+ words shared with a source, ${unread} whose sources could not be read (not counted as clean)`);
