// Second pass for the items apply-batches.mjs REFUSED because the string's PATH moved since the audit
// (a waypoint list re-ordered, a rappel table re-numbered, a trip plan converted to day by day).
// For each refused item it searches EVERY string in that column for each copied clause: a clause found in
// exactly one string, exactly once, is spliced there; a clause found nowhere is already gone; anything else
// is left alone and listed. Same pacing, rollback file and re-read as rewrite-copied-prose.mjs.
//   node scripts/oneoff/copied-prose-live/apply-moved.mjs [--apply] [--move=src=dst ...]
import fs from "node:fs";
import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../../lib/supabase-env.mjs";

const APPLY = process.argv.includes("--apply");
const D = "audits/copied-prose-live", key = requireServiceKey();
const refused = new Set();
for (const f of fs.readdirSync(`${D}/rollback`).filter((f) => /^b\d+-\d+\.log$/.test(f)))
  for (const m of fs.readFileSync(`${D}/rollback/${f}`, "utf8").matchAll(/^REFUSED (\S+) (\S+):/gm)) refused.add(`${m[1]}|${m[2]}`);
const items = fs.readdirSync(`${D}/apply`).filter((f) => f.endsWith(".json")).flatMap((f) => JSON.parse(fs.readFileSync(`${D}/apply/${f}`, "utf8")));
// a refused path refuses its whole column group, so every item in that (id, column) is re-tried here
const refusedCols = new Set([...refused].map((k) => { const [id, p] = k.split("|"); return `${id}|${p.split(/[.[]/)[0]}`; }));
const groups = new Map();
for (const it of items) {
  if (it.path === "areas.blurb") continue;
  const col = it.path.split(/[.[]/)[0], k = `${it.id}|${col}`;
  if (!refusedCols.has(k)) continue;
  if (!groups.has(k)) groups.set(k, { id: it.id, col, edits: [] });
  groups.get(k).edits.push(...it.edits);
}
// --move src=dst: a route DELETED since the audit (merged into another) — try every edit audited on src against
// every text column of dst, the route that now carries its text.
for (const a of process.argv.filter((x) => x.startsWith("--move=")).map((x) => x.slice(7))) {
  const [src, dst] = a.split("=");
  const edits = items.filter((it) => it.id === src).flatMap((it) => it.edits);
  const row = (await (await fetch(`${SUPABASE_URL}/rest/v1/routes?id=eq.${encodeURIComponent(dst)}&select=*`, { headers: headers(key), signal: AbortSignal.timeout(15000) })).json())[0];
  for (const [col, v] of Object.entries(row || {})) {
    if (/^(id|name|name_search|area_id)$/.test(col) || v == null || typeof v === "number" || typeof v === "boolean") continue;
    const own = edits.filter(({ old }) => JSON.stringify(v).includes(JSON.stringify(old).slice(1, -1)));
    if (own.length) groups.set(`${dst}|${col}`, { id: dst, col, edits: own });
  }
}
const strings = (v, out = []) => { if (typeof v === "string") out.push(v); else if (v && typeof v === "object") Object.values(v).forEach((x) => strings(x, out)); return out; };
const mapStrings = (v, f) => typeof v === "string" ? f(v) : Array.isArray(v) ? v.map((x) => mapStrings(x, f)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mapStrings(x, f)])) : v;
const rb = [], rbFile = `${D}/rollback/rollback-moved-${Date.now()}.json`;
let spliced = 0, gone = 0, left = 0;
for (const g of groups.values()) {
  const rows = await (await fetch(`${SUPABASE_URL}/rest/v1/routes?id=eq.${encodeURIComponent(g.id)}&select=id,${g.col}`, { headers: headers(key), signal: AbortSignal.timeout(15000) })).json();
  if (!Array.isArray(rows) || rows.length !== 1) { console.log(`LEFT ${g.id}: ${rows?.length ?? "?"} rows`); left++; continue; }
  const before = rows[0][g.col];
  let val = structuredClone(before), changed = false;
  for (const { old, new: nw } of g.edits) {
    const hits = strings(val).reduce((n, s) => n + (s.split(old).length - 1), 0);
    if (hits === 0) { gone++; continue; }
    if (hits !== 1) { console.log(`LEFT ${g.id} ${g.col}: clause occurs ${hits} times — ${old.slice(0, 70)}`); left++; continue; }
    val = mapStrings(val, (s) => s.includes(old) ? s.replace(old, () => nw) : s); changed = true; spliced++;
    console.log(`${g.id} ${g.col}\n  - ${old}\n  + ${nw}`);
  }
  if (!changed || !APPLY) continue;
  rb.push({ table: "routes", id: g.id, col: g.col, before }); fs.writeFileSync(rbFile, JSON.stringify(rb));
  await patchRow("routes", g.id, { [g.col]: val }, { filter: "select=id" });
  const chk = await (await fetch(`${SUPABASE_URL}/rest/v1/routes?id=eq.${encodeURIComponent(g.id)}&select=${g.col}`, { headers: headers(key), signal: AbortSignal.timeout(15000) })).json();
  if (JSON.stringify(chk[0][g.col]) !== JSON.stringify(val)) throw new Error(`${g.id}.${g.col}: re-read does not match`);
}
console.log(`\n${APPLY ? "WRITTEN and re-read" : "DRY RUN"}: ${groups.size} columns, ${spliced} clauses spliced, ${gone} already gone, ${left} left${rb.length ? `\nrollback: ${rbFile}` : ""}`);
