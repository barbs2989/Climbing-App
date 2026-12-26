#!/usr/bin/env node
// Checks reworded descriptions against the pages they followed: no run of 8+ words shared with a
// page (name-and-number runs aside), no filler, every number already in the original.
// Usage: node audits/area-pages/copy-reword/validate.mjs r01 [r02 …]
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { copiedRuns, sourceIndex, fetchSourceText } from "../../../scripts/lib/source-overlap.mjs";
import { hasFiller } from "../../../scripts/lib/area-filler.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(os.homedir(), "dev/area-copy-cache");
const nameRun = (run, text) => { const toks = run.split(" "); const re = new RegExp(toks.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[^a-z0-9]+"), "i"); const m = text.match(re); if (!m) return false; const o = m[0].split(/\s+/); return o.filter((w) => /^[A-Z0-9]/.test(w.replace(/^[^A-Za-z0-9]+/, ""))).length / o.length >= 0.6; };
async function pageText(e, url) {
  const mp = /mountainproject\.com\/area\/(\d+)/.exec(url);
  for (const f of [mp && `mp-${mp[1]}.txt`, /wikipedia\.org/.test(url) && `wp-${e.id}.txt`].filter(Boolean)) { const p = path.join(CACHE, f); if (fs.existsSync(p) && fs.statSync(p).size > 500) return fs.readFileSync(p, "utf8"); }
  return fetchSourceText(url);
}
let bad = 0, n = 0, unread = 0;
for (const c of process.argv.slice(2)) {
  const inp = JSON.parse(fs.readFileSync(path.join(here, "in", c + ".json"), "utf8"));
  let out; try { out = JSON.parse(fs.readFileSync(path.join(here, "out", c + ".json"), "utf8")); } catch (err) { console.log(`✗ ${c}: no readable output (${err.message})`); bad++; continue; }
  for (const e of inp) {
    n++; const t = out[e.id]; const fail = (m) => { bad++; console.log(`✗ ${c} ${e.id}: ${m}`); };
    if (typeof t !== "string" || t.trim().length < 40) { fail("missing or too short"); continue; }
    if (hasFiller(t)) { fail("filler or a source name"); continue; }
    if (/[—;]/.test(t)) { fail("em dash or semicolon"); continue; }
    if (t.length > e.blurb.length * 1.25 + 80) { fail("much longer than the original"); continue; }
    const oldNums = new Set(e.blurb.match(/\d+(\.\d+)?/g) || []); const newNums = (t.match(/\d+(\.\d+)?/g) || []).filter((d) => !oldNums.has(d));
    if (newNums.length && !e.check) { fail("a number that was not in the original: " + newNums.join(", ")); continue; }
    const texts = []; for (const u of e.pages || []) { const x = await pageText(e, u); if (x) texts.push(x); }
    if (!texts.length) { unread++; continue; }
    const runs = copiedRuns(t, sourceIndex(texts)).filter((r) => !nameRun(r, t));
    if (runs.length) fail("still shares with the page: " + runs.join(" | "));
  }
}
console.log(`${n} checked, ${bad} refused, ${unread} whose pages could not be read (checked for form only)`);
process.exit(bad ? 1 : 0);
