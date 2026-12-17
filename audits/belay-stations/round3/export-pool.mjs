// Round 3 (2026-12-16): the routes whose pitch_detail arrived AFTER the October passes. Exports every
// route with 2+ numbered pitches and at least one blank belay, with what a researcher needs to match
// pitches: name, area path, and each pitch's label, grade, length, anchor and notes.
//   node audits/belay-stations/round3/export-pool.mjs   -> audits/belay-stations/round3/pool.json
import fs from "fs";
import { selectAll, requireServiceKey } from "../../../scripts/lib/supabase-env.mjs";
const key = requireServiceKey();
const rows = await selectAll("routes", "id,name,grade,area_id,pitch_detail,areas(name,parent_id)", "pitch_detail=not.is.null", { pageSize: 500, key });
const parents = new Map();
const pool = [];
for (const r of rows) {
  const pd = r.pitch_detail; if (!Array.isArray(pd)) continue;
  const label = p => String(p.pitch ?? p.n ?? "");
  const nums = pd.filter(p => p && p.kind !== "section" && /^\d+$/.test(label(p)));
  const open = nums.filter(p => !String(p.belay || "").trim());
  if (nums.length < 2 || !open.length) continue;
  pool.push({ id: r.id, name: r.name, grade: r.grade, area: r.areas?.name || null, parent_id: r.areas?.parent_id || null,
    pitches: pd.map(p => ({ label: label(p), grade: p.grade || null, lengthM: p.lengthM ?? null, anchor: p.anchor || null, notes: p.notes || p.note || null, has_belay: !!String(p.belay || "").trim(), kind: p.kind || null })) });
}
// Parent area names (one more read), so a researcher has "crag, parent" to search with.
const pids = [...new Set(pool.map(p => p.parent_id).filter(Boolean))];
for (let i = 0; i < pids.length; i += 150) {
  const got = await selectAll("areas", "id,name", `id=in.(${pids.slice(i, i + 150).map(encodeURIComponent).join(",")})`, { pageSize: 200, key });
  for (const a of got) parents.set(a.id, a.name);
}
for (const p of pool) { p.parent = parents.get(p.parent_id) || null; delete p.parent_id; }
pool.sort((a, b) => b.pitches.filter(x => !x.has_belay && /^\d+$/.test(x.label)).length - a.pitches.filter(x => !x.has_belay && /^\d+$/.test(x.label)).length || a.id.localeCompare(b.id));
fs.writeFileSync(new URL("./pool.json", import.meta.url), JSON.stringify(pool, null, 1));
console.log(pool.length, "routes;", pool.reduce((a, p) => a + p.pitches.filter(x => !x.has_belay && /^\d+$/.test(x.label)).length, 0), "open numbered pitches");
