// The rows rewrite-copied-prose.mjs REFUSED because the audited JSON path no longer holds a string
// (a later pass re-ordered an array, or moved a field). The copied clause is what we replace, not the
// path: this reads the whole live column, finds every string in it that contains each copied clause,
// and splices only when the clause occurs EXACTLY ONCE in the whole column. Zero occurrences = GONE
// (nothing copied left). More than one = still refused, for a hand rewrite.
//
//   node scripts/oneoff/copied-prose-live/relocate-refused.mjs            # dry run
//   node scripts/oneoff/copied-prose-live/relocate-refused.mjs --apply    # writes, paced, rollback first
import fs from "node:fs";
import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../../lib/supabase-env.mjs";

const D = "audits/copied-prose-live", APPLY = process.argv.includes("--apply");
const key = requireServiceKey();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tokens = (p) => [...p.matchAll(/([^.[\]]+)|\[(\d+)\]/g)].map((m) => (m[2] != null ? Number(m[2]) : m[1]));

// every REFUSED (id, path) in the latest log of each batch
const refused = new Set();
for (const f of fs.readdirSync(`${D}/rollback`).filter((f) => /^b\d\d-\d+\.log$/.test(f)).sort()) {
  for (const m of fs.readFileSync(`${D}/rollback/${f}`, "utf8").matchAll(/^REFUSED (\S+) ([^:\s]+)(?::|\s)/gm)) refused.add(`${m[1]}|${m[2]}`);
}
const items = [];
for (const f of fs.readdirSync(`${D}/apply`).filter((f) => /^b\d\d\.json$/.test(f)).sort())
  for (const e of JSON.parse(fs.readFileSync(`${D}/apply/${f}`, "utf8"))) if (refused.has(`${e.id}|${e.path}`)) items.push(e);
console.log(`${refused.size} refused (id, path) pairs; ${items.length} matched an apply item`);

// (table, id, column) -> items, so two items on one jsonb column land in ONE patch
const groups = new Map();
for (const e of items) {
  const isArea = e.path === "areas.blurb", table = isArea ? "areas" : "routes", col = isArea ? "blurb" : tokens(e.path)[0];
  const k = `${table}|${e.id}|${col}`;
  if (!groups.has(k)) groups.set(k, { table, id: e.id, col, items: [] });
  groups.get(k).items.push(e);
}
// visit every string in a JSON value, with a setter
function strings(v, set, out = []) {
  if (typeof v === "string") out.push({ get: () => v, set });
  else if (Array.isArray(v)) v.forEach((x, i) => strings(x, (n) => { v[i] = n; }, out));
  else if (v && typeof v === "object") for (const k of Object.keys(v)) strings(v[k], (n) => { v[k] = n; }, out);
  return out;
}
const rbFile = `${D}/rollback/relocate-${Date.now()}.json`, rollback = [];
let written = 0, gone = 0, still = 0;
for (const g of groups.values()) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${g.table}?id=eq.${encodeURIComponent(g.id)}&select=id,${g.col}`, { headers: headers(key), signal: AbortSignal.timeout(15000) });
  const rows = await r.json();
  if (!Array.isArray(rows) || rows.length !== 1) { console.log(`STILL ${g.id}: ${rows.length ?? "?"} rows`); still++; continue; }
  const before = rows[0][g.col], wrap = { v: structuredClone(before) };
  let changed = false, bad = null;
  for (const it of g.items) for (const { old, new: nw } of it.edits) {
    const hits = strings(wrap.v, (n) => { wrap.v = n; }).map((s) => ({ s, n: s.get().split(old).length - 1 })).filter((h) => h.n > 0);
    const total = hits.reduce((a, h) => a + h.n, 0);
    if (total === 0) { console.log(`GONE ${g.id} ${it.path}: ${old.slice(0, 50)}`); gone++; continue; }
    if (total > 1) { bad = `${it.path}: clause occurs ${total} times in ${g.col} — ${old.slice(0, 60)}`; break; }
    hits[0].s.set(hits[0].s.get().replace(old, () => nw)); changed = true;
    console.log(`\n${g.id} ${g.col} (audited at ${it.path})\n  - ${old}\n  + ${nw}`);
  }
  if (bad) { console.log(`STILL ${g.id} ${bad}`); still++; continue; }
  if (!changed) continue;
  if (APPLY) {
    rollback.push({ table: g.table, id: g.id, col: g.col, before });
    fs.writeFileSync(rbFile, JSON.stringify(rollback));
    await patchRow(g.table, g.id, { [g.col]: wrap.v }, { filter: "select=id" });
    const chk = await (await fetch(`${SUPABASE_URL}/rest/v1/${g.table}?id=eq.${encodeURIComponent(g.id)}&select=${g.col}`, { headers: headers(key), signal: AbortSignal.timeout(15000) })).json();
    if (JSON.stringify(chk[0][g.col]) !== JSON.stringify(wrap.v)) throw new Error(`${g.id}.${g.col}: re-read does not match what was written`);
    await sleep(1200);
  }
  written++;
}
console.log(`\n${APPLY ? "WRITTEN and re-read" : "DRY RUN"}: ${written} columns spliced, ${gone} clauses already gone, ${still} still refused${APPLY && rollback.length ? `\nrollback: ${rbFile}` : ""}`);
