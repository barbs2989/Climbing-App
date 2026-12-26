// Read-only. One plain keyset pass over `routes` (primary-key pages, no filter for the database to
// evaluate), keeping locally only the rows that mention a rope or state a rope length anywhere.
// Usage: node scripts/oneoff/rope-contradictions/census-pull.mjs <out.jsonl>
import fs from "fs";
import { SUPABASE_URL, requireServiceKey, headers } from "../../lib/supabase-env.mjs";
const out = process.argv[2];
if (!out) throw new Error("give an output path");
export const COLS = "id,area_id,name,discipline,grade,pitches,length_m,rope_type,rope_length_m,rope_note,rappels,rappel_detail,rappel_count_note,gear,detailed_rack,what_to_bring,pro_tips,watch_out,descent,descent_text,overview,beta,description,bail,pitch_detail,partner_requirements,itinerary,rack,rack_items,assumed_gear,pro_needs,approach,extra_facts,seasonal_guidance,anchor,fixed_gear,location,variations,corrections";
const key = requireServiceKey();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = "", total = 0, kept = 0;
if (fs.existsSync(out + ".cursor")) { last = fs.readFileSync(out + ".cursor", "utf8").trim(); console.log("resuming after", last); }
const fd = fs.openSync(out, last ? "a" : "w");
for (;;) {
  const url = `${SUPABASE_URL}/rest/v1/routes?select=${COLS}${last ? `&id=gt.${encodeURIComponent(last)}` : ""}&order=id.asc&limit=1000`;
  const t0 = Date.now();
  let res;
  for (let attempt = 0; ; attempt++) {
    try { res = await fetch(url, { headers: headers(key), signal: AbortSignal.timeout(30000) }); if (res.ok) break; } catch (e) { res = null; }
    if (attempt >= 1) { console.error("STOPPED: the database is not answering after", last); process.exit(2); }
    console.error("slow or failed page; backing off 90 s"); await sleep(90000);
  }
  const rows = await res.json();
  if (!rows.length) break;
  for (const r of rows) {
    total++;
    const { id, area_id, name, discipline, grade, pitches, length_m, ...rest } = r;
    if (r.rope_length_m != null || /\brop(e|es|ed|ing)\b/i.test(JSON.stringify(rest))) { fs.writeSync(fd, JSON.stringify(r) + "\n"); kept++; }
  }
  last = rows[rows.length - 1].id;
  fs.writeFileSync(out + ".cursor", last);
  const dt = Date.now() - t0;
  if (total % 20000 === 0) console.log(total, "read,", kept, "kept, last page", dt, "ms");
  if (dt > 10000) { console.error("page took", dt, "ms; backing off 60 s"); await sleep(60000); }
  if (rows.length < 1000) break;
  await sleep(250);
}
console.log("DONE", total, "read,", kept, "kept");
