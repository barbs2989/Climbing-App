// One-off (2026-12-26): b684 was reviewed twice by mistake, and the second, stricter read took out five
// descent lines the first had kept, and corrected the notes of one pitch table. This puts the live rows
// in line with the stricter read: each line is cleared ONLY if the row still holds exactly what b684
// wrote (the field was blank before, see records in audits/route-breakdown/rollback-1798301657701.json),
// and the pitch table is replaced only if it is still b684's. Previews unless --apply; re-reads after.
import fs from "node:fs";
import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../../scripts/lib/supabase-env.mjs";

const APPLY = process.argv.includes("--apply");
const live = JSON.parse(fs.readFileSync(new URL("./batches/b684.json", import.meta.url)));
const strict = JSON.parse(fs.readFileSync(new URL("./b684-second-review.json", import.meta.url)));
const CLEAR = [
  ["ut_the_toad", "descent_text"],
  ["nv_centerfold", "descent_text"],
  ["nv_deangelo_duncan_route_aka_double_d", "rappels"],
  ["ca_blood_coin", "rappels"],
  ["ca_blood_coin", "descent_text"],
];
const TABLE = "co_pound_town_2";
const key = requireServiceKey();
const read = async (id) => {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,area_id,rappels,descent_text,pitch_detail&id=eq.${encodeURIComponent(id)}`, { headers: headers(key) });
  if (!r.ok) throw new Error(`read ${id} -> ${r.status}`);
  const rows = await r.json();
  if (rows.length !== 1) throw new Error(`read ${id}: ${rows.length} rows`);
  return rows[0];
};
// jsonb hands keys back in its own order, so tables are compared with their keys sorted.
const norm = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x)) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : 1)) : x);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const undo = {};
let done = 0, left = 0;
for (const [id, field] of CLEAR) {
  const row = await read(id);
  if (row.area_id !== live[id].area) throw new Error(`${id}: area ${row.area_id} is not ${live[id].area}`);
  if (row[field] !== live[id].set[field]) { console.log(`leave ${id}.${field}: no longer what b684 wrote`); left++; continue; }
  console.log(`${APPLY ? "clear" : "would clear"} ${id}.${field}`);
  if (!APPLY) continue;
  (undo[id] ||= { area: row.area_id })[field] = row[field];
  await patchRow("routes", id, { [field]: null }, { filter: `area_id=eq.${encodeURIComponent(row.area_id)}` });
  await sleep(1000);
  const after = await read(id);
  if (after[field] !== null) throw new Error(`${id}.${field} did not clear`);
  done++;
}
{
  const row = await read(TABLE);
  if (row.area_id !== live[TABLE].area) throw new Error(`${TABLE}: area mismatch`);
  if (norm(row.pitch_detail) !== norm(live[TABLE].pitch_detail)) { console.log(`leave ${TABLE}.pitch_detail: no longer what b684 wrote`); left++; }
  else {
    console.log(`${APPLY ? "replace" : "would replace"} ${TABLE}.pitch_detail (${strict[TABLE].pitch_detail.length} pitches)`);
    if (APPLY) {
      undo[TABLE] = { area: row.area_id, pitch_detail: row.pitch_detail };
      await patchRow("routes", TABLE, { pitch_detail: strict[TABLE].pitch_detail }, { filter: `area_id=eq.${encodeURIComponent(row.area_id)}` });
      await sleep(1000);
      const after = await read(TABLE);
      if (norm(after.pitch_detail) !== norm(strict[TABLE].pitch_detail)) throw new Error(`${TABLE} did not take`);
      done++;
    }
  }
}
if (APPLY) fs.writeFileSync(new URL("./records-fix-b684-undo.json", import.meta.url), JSON.stringify(undo, null, 1) + "\n");
console.log(`${APPLY ? "written" : "preview"}: ${done} changed and re-read, ${left} left alone`);
