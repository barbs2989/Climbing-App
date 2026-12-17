#!/usr/bin/env node
// Before a rappel-gap batch is applied, re-read its routes LIVE and drop any that gained a RAPPELS
// section since the nightly snapshot the lines were written from. enrich:apply sets `rappels`
// without asking what is there, so this is the guard that keeps the fill from overwriting
// anything a climber or another pass wrote in the meantime.
//
//   node scripts/oneoff/rappel-gap-live-filter.mjs audits/rappel-section-gap/batch-001.json
//   -> writes batch-001.live.json beside it (only routes still empty, area unchanged)
import fs from "node:fs";
import { selectAll, requireServiceKey } from "../lib/supabase-env.mjs";

const file = process.argv[2];
if (!file) { console.error("usage: rappel-gap-live-filter.mjs batch.json"); process.exit(2); }
const batch = JSON.parse(fs.readFileSync(file, "utf8"));
const ids = Object.keys(batch);
const key = requireServiceKey();
const live = new Map();
for (let i = 0; i < ids.length; i += 50) {
  const chunk = ids.slice(i, i + 50);
  const filter = `id=in.(${chunk.map(id => `"${id}"`).join(",")})`;
  for (const r of await selectAll("routes", "id,area_id,rappels,rappel_detail", filter, { key, pageSize: 60 })) live.set(r.id, r);
}
const out = {}; const dropped = [];
for (const id of ids) {
  const r = live.get(id);
  if (!r) { dropped.push(`${id}: not found live`); continue; }
  if (r.area_id !== batch[id].area) { dropped.push(`${id}: area is now ${r.area_id}`); continue; }
  if (String(r.rappels || "").trim()) { dropped.push(`${id}: rappels now stored`); continue; }
  if (Array.isArray(r.rappel_detail) ? r.rappel_detail.length : r.rappel_detail) { dropped.push(`${id}: rappel_detail now stored`); continue; }
  out[id] = batch[id];
}
const dest = file.replace(/\.json$/, ".live.json");
fs.writeFileSync(dest, JSON.stringify(out, null, 2) + "\n");
console.log(`${file}: ${Object.keys(out).length} still empty, ${dropped.length} dropped -> ${dest}`);
for (const d of dropped) console.log("  dropped " + d);
