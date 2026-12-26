// Every route whose rope type header is set: one plain keyset pass over `routes` (no filter the database has
// to evaluate), keeping locally the rows with a rope_type. Usage: node scripts/oneoff/rope-type-values/pull.mjs <out.jsonl>
import fs from "node:fs";
import { SUPABASE_URL, requireServiceKey, headers } from "../../lib/supabase-env.mjs";
const key = requireServiceKey();
const COLS = "id,area_id,name,discipline,grade,rope_type,rope_length_m,rope_note,gear,rappels,glacier_travel,detailed_rack,descent";
const out = process.argv[2]; if (!out) { console.error("usage: pull.mjs <out.jsonl>"); process.exit(2); }
const fd = fs.openSync(out, "w"); let last = "", read = 0, kept = 0;
for (;;) {
  const url = `${SUPABASE_URL}/rest/v1/routes?select=${COLS}&order=id.asc&limit=1000` + (last ? `&id=gt.${encodeURIComponent(last)}` : "");
  const t = Date.now(); const res = await fetch(url, { headers: headers(key) });
  if (!res.ok) { console.error("HTTP", res.status, await res.text()); process.exit(1); }
  const rows = await res.json(); if (!rows.length) break;
  for (const r of rows) if (r.rope_type != null && String(r.rope_type).trim() !== "") { fs.writeSync(fd, JSON.stringify(r) + "\n"); kept++; }
  read += rows.length; last = rows[rows.length - 1].id;
  if (Date.now() - t > 8000) { console.error("slow page, pausing 60 s"); await new Promise(r => setTimeout(r, 60000)); }
  if (read % 50000 < 1000) console.log(read, "read,", kept, "kept");
  await new Promise(r => setTimeout(r, 150));
}
console.log("done:", read, "read,", kept, "kept");
