// Which multi-pitch routes still have a blank `rappels` or `descent_text` while a saved text speaks of the way down, and
// were never read for it? Rounds 1-2 (lists b001-b454) were read for pitches only, so this is where they are.
// Reads every routes row with pitches >= 2 (service key, paged, DB slot held); writes descent/worklist.json, best-known first.
// Also writes each route's context (row + saved text path) and the reading lists descent/lists/dNNN.txt, from d600, 40 each.
// Usage: node audits/pitch-gap/descent/census.mjs
import fs from "fs";
import os from "os";
import { selectAll, requireServiceKey } from "../../../scripts/lib/supabase-env.mjs";
const T = JSON.parse(fs.readFileSync(os.homedir() + "/dev/mp-data/_mp/_pitchtext/mptext.json", "utf8"));
const L = new URL("../lists/", import.meta.url), read = new Set();
for (const f of fs.readdirSync(L).filter((n) => /^b\d+/.test(n) && +n.slice(1, 4) >= 455))
  for (const l of fs.readFileSync(new URL(f, L), "utf8").split("\n")) if (l.trim()) read.add(l.trim().split(/\s/)[0]);
const DOWN = /rappel|\brap(?:s|ped|ping)?\b|abseil|walk[- ]?off|walk down|descen[dt]|down[- ]?climb|lower off|double ropes?|two ropes/i;
const rows = await selectAll("routes", "id,name,area_id,discipline,grade,pitches,length_m,stars,classic,guide_stars,rappels,descent_text,rappel_detail,pitch_detail,fa",
  "pitches=gte.2&discipline=neq.bouldering&or=(rappels.is.null,descent_text.is.null)", { key: requireServiceKey(), pageSize: 1000 });
const n = { rows: rows.length, read: 0, noText: 0, notDown: 0, work: 0 }, work = [];
for (const r of rows) {
  if (read.has(r.id)) { n.read++; continue; }
  const t = T[r.id];
  if (!t) { n.noText++; continue; }
  if (!DOWN.test([t.Description, t.Protection, t.Location].join(" "))) { n.notDown++; continue; }
  n.work++; work.push(r);
}
const rank = (r) => (r.classic ? 100 : 0) + (r.guide_stars || 0) * 10 + (r.stars || 0) * 5 + Math.min(r.pitches, 15) / 3;
work.sort((a, b) => rank(b) - rank(a));
fs.writeFileSync(new URL("./worklist.json", import.meta.url), JSON.stringify(work));
console.log(n, "blank rappels:", work.filter((r) => !r.rappels).length, "blank descent:", work.filter((r) => !r.descent_text).length);
const DIR = os.homedir() + "/dev/mp-data/_mp/_pitchtext", PER = 40, OUT = new URL("./lists/", import.meta.url);
fs.mkdirSync(OUT, { recursive: true });
for (const row of work) {
  const t = T[row.id], txt = `${DIR}/${row.id}.txt`;
  fs.writeFileSync(txt, ["Description", "Protection", "Location"].filter((k) => t[k]).map((k) => `${k}:\n${t[k]}`).join("\n\n"));
  fs.writeFileSync(`${DIR}/ctx/${row.id}.json`, JSON.stringify({ row, source_url: t.mp ? `https://www.mountainproject.com/route/${t.mp}` : `local:${row.id}`, source_text_path: txt }, null, 1));
}
let k = 600;
for (let i = 0; i < work.length; i += PER, k++) fs.writeFileSync(new URL(`d${k}.txt`, OUT), work.slice(i, i + PER).map((r) => r.id).join("\n") + "\n");
console.log(`lists d600..d${k - 1}`);
