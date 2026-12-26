// Round 3: the context files are a snapshot. Before a batch is applied, read each route's LIVE row (service key) and
// take out of the batch whatever the row has gained since: a pitch table (unless the batch replaces a stored one the
// snapshot already had), a rappel table, a `rappels` line or `descent_text`. An entry left with nothing is removed.
// Rewrites the batch file in place and prints what it removed.  Usage: node audits/pitch-gap/live-guard.mjs batches/b471.json
import fs from "fs";
import os from "os";
import path from "path";
import { requireServiceKey, selectAllIn } from "../../scripts/lib/supabase-env.mjs";
const CTX = path.join(process.env.PITCH_TEXT_DIR || path.join(os.homedir(), "dev/mp-data/_mp/_pitchtext"), "ctx");
const key = requireServiceKey();
const blank = (v) => v == null || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && !v.length);
for (const f of process.argv.slice(2)) {
  const d = JSON.parse(fs.readFileSync(f, "utf8"));
  const ids = Object.keys(d).filter((k) => k !== "skip_reasons");
  const rows = await selectAllIn("routes", "id,area_id,pitch_detail,rappel_detail,rappels,descent_text", "id", ids, { key });
  const live = Object.fromEntries(rows.map((r) => [r.id, r]));
  let n = 0;
  for (const id of ids) {
    const e = d[id], r = live[id];
    const drop = (what) => { n++; console.log(`  ${id}: ${what}`); };
    if (!r) { drop("row is gone: entry removed"); delete d[id]; continue; }
    if (r.area_id !== e.area) { drop(`area is now ${r.area_id}: entry removed`); delete d[id]; continue; }
    const snap = JSON.parse(fs.readFileSync(path.join(CTX, id + ".json"), "utf8")).row;
    if (e.pitch_detail && !blank(r.pitch_detail) && blank(snap.pitch_detail)) { drop("row gained a pitch table: pitch_detail removed"); delete e.pitch_detail; delete e.replace_pitch_detail; }
    if (e.rappel_detail && !blank(r.rappel_detail)) { drop("row has a rappel table: rappel_detail removed"); delete e.rappel_detail; }
    for (const k of ["rappels", "descent_text"]) if (e.set && k in e.set && !blank(r[k])) { drop(`row has ${k}: set.${k} removed`); delete e.set[k]; }
    if (e.set && !Object.keys(e.set).length) delete e.set;
    if (!e.pitch_detail && !e.rappel_detail && !e.set) { drop("nothing left to write: entry removed"); delete d[id]; }
  }
  if (n) fs.writeFileSync(f, JSON.stringify(d, null, 1));
  console.log(`${f}: ${ids.length} routes read, ${n} change(s)`);
}
