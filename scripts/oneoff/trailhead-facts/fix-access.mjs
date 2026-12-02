// Rewrites ACCESS & REGULATIONS pass/fee text (routes.access.parking_pass / passRequired / fees,
// and closures copied from a sibling on the same trailhead)
// that the official trailhead fee status contradicts. Input: a JSON array of
// { id, field, from, to } (from = null means absent; to = null deletes the key). A row is patched only while its live value
// still equals `from` exactly; patchRow paces 1 write/s and throws unless one row changed. A
// rollback of every touched row's prior access is written first; every row is re-read after.
// Usage: node scripts/oneoff/trailhead-facts/fix-access.mjs access-fixes.json [--dry]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { SUPABASE_URL, headers, requireServiceKey, patchRow } from "../../lib/supabase-env.mjs";

const args = process.argv.slice(2);
const DRY = args.includes("--dry");
const file = args.find((a) => !a.startsWith("--"));
const HERE = path.dirname(fileURLToPath(import.meta.url));
const fixes = JSON.parse(fs.readFileSync(path.resolve(file)));
const FIELDS = new Set(["parking_pass", "passRequired", "fees", "closures"]);
for (const f of fixes) {
  if (!FIELDS.has(f.field)) throw new Error(`field ${f.field} not allowed`);
  if (f.to != null && (f.to.length > (f.field === "closures" ? 600 : 300) || /https?:|www\./i.test(f.to))) throw new Error(`bad text for ${f.id}`);
}
const key = requireServiceKey();
async function readRows(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 50) {
    const q = `${SUPABASE_URL}/rest/v1/routes?select=id,access&id=in.(${ids.slice(i, i + 50).map(encodeURIComponent).join(",")})`;
    const r = await fetch(q, { headers: headers(key) });
    if (!r.ok) throw new Error(`read ${r.status} ${(await r.text()).slice(0, 200)}`);
    out.push(...(await r.json()));
  }
  return out;
}
const ids = [...new Set(fixes.map((f) => f.id))];
const rows = new Map((await readRows(ids)).map((r) => [r.id, r]));
const rollback = [], writes = [];
for (const id of ids) {
  const r = rows.get(id);
  if (!r) { console.error(`  missing ${id}`); continue; }
  const next = { ...(r.access || {}) };
  let ok = true;
  for (const f of fixes.filter((x) => x.id === id)) {
    if ((next[f.field] ?? null) !== f.from) { console.error(`  skip ${id}.${f.field}: live text changed`); ok = false; break; }
    if (f.to == null) delete next[f.field]; else next[f.field] = f.to;
  }
  if (!ok) continue;
  rollback.push({ id, access: r.access });
  writes.push({ id, next });
}
console.log(`${writes.length} row(s) to write${DRY ? " (dry run)" : ""}`);
if (DRY || !writes.length) process.exit(0);
const rb = path.join(HERE, `rollback-access-${Date.now()}.json`);
fs.writeFileSync(rb, JSON.stringify(rollback, null, 1));
console.log(`rollback: ${rb}`);
for (const w of writes) await patchRow("routes", w.id, { access: w.next });
const back = new Map((await readRows(writes.map((w) => w.id))).map((r) => [r.id, r]));
const bad = writes.filter((w) => fixes.filter((f) => f.id === w.id).some((f) => (back.get(w.id)?.access || {})[f.field] !== (f.to ?? undefined)));
console.log(`wrote ${writes.length}; mismatched ${bad.length}`);
if (bad.length) { console.error(bad.map((b) => b.id).join("\n")); process.exit(1); }
