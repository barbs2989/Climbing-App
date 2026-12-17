// The descent-in-RACK pass, second half: the same rewrites as rack-rewrites-descent.json, for the
// sentences stored in `pro_needs` (a protection statement) and in the `rack` array (one entry per
// item) rather than in `detailed_rack`. A rope length that only matters on the way down is DESCENT
// ("Descent raps are reached with a single 60m rope"), so it moves to descent_text; route
// description moves to beta; the rack remainder stays. Rewrites: rack-rewrites-descent-other.json,
// each keyed by id AND the exact stored string, so an edited row is skipped, not half-repaired.
//   node scripts/oneoff/fix-rack-descent-other-columns.mjs [--apply]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SUPABASE_URL, headers, requireServiceKey, patchRow } from "../lib/supabase-env.mjs";
const APPLY = process.argv.includes("--apply");
const here = path.dirname(fileURLToPath(import.meta.url));
const RW = JSON.parse(fs.readFileSync(path.join(here, "rack-rewrites-descent-other.json"), "utf8"));
const key = requireServiceKey();
const ids = [...new Set(RW.map(x => x.id))];
const res = await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,name,pro_needs,rack,beta,descent_text&id=in.(${ids.map(encodeURIComponent).join(",")})`, { headers: headers(key) });
if (!res.ok) throw new Error(`GET ${res.status}`);
const rows = new Map((await res.json()).map(r => [r.id, r]));
const plans = [];
for (const id of ids) {
  const r = rows.get(id); if (!r) { console.log(`gone: ${id}`); continue; }
  const patch = {}; const dAdd = [], bAdd = [];
  for (const x of RW.filter(y => y.id === id)) {
    const said = String(r.descent_text || "").toLowerCase();
    const note = () => { if (x.toDescent && x.descent && !said.includes(x.descent.replace(/\.$/, "").slice(0, 40).toLowerCase())) dAdd.push(x.descent); if (x.toBeta && x.beta) bAdd.push(x.beta); };
    if (x.col === "pro_needs") {
      const cur = String(patch.pro_needs ?? r.pro_needs ?? "");
      if (!cur.includes(x.s)) { console.log(`skip ${id}: pro_needs changed`); continue; }
      patch.pro_needs = cur.replace(x.s, x.keep || "").replace(/\s+/g, " ").trim() || null; note();
    } else {
      const arr = (patch.rack ?? r.rack) || [];
      if (!Array.isArray(arr) || !arr.includes(x.s)) { console.log(`skip ${id}: rack entry changed`); continue; }
      const next = arr.flatMap(e => e === x.s ? (x.keep ? [x.keep] : []) : [e]);
      patch.rack = next.length ? next : null; note();
    }
  }
  if (dAdd.length) { const d = String(r.descent_text || "").replace(/\s+$/, ""); patch.descent_text = (d ? d + " " : "") + dAdd.join(" "); }
  if (bAdd.length) { const b = r.beta == null ? "" : (Array.isArray(r.beta) ? r.beta.join(" ") : String(r.beta)); patch.beta = (b ? b.replace(/\s+$/, "") + " " : "") + bAdd.join(" "); }
  if (Object.keys(patch).length) plans.push({ id, patch, before: r });
}
for (const p of plans) console.log(p.id, JSON.stringify(p.patch).slice(0, 300));
if (!APPLY) { console.log(`${plans.length} routes; dry run.`); process.exit(0); }
const rb = path.join(here, "..", `rollback-rack-descent-other-${Date.now()}.json`);
fs.writeFileSync(rb, JSON.stringify(plans.map(p => ({ id: p.id, pro_needs: p.before.pro_needs, rack: p.before.rack, beta: p.before.beta, descent_text: p.before.descent_text })), null, 1));
let bad = 0;
for (const p of plans) { try { await patchRow("routes", p.id, p.patch); } catch (e) { bad++; console.error(`FAILED ${p.id}: ${e.message}`); } await new Promise(r => setTimeout(r, 1000)); }
const r2 = await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,pro_needs,rack,beta,descent_text&id=in.(${plans.map(p => encodeURIComponent(p.id)).join(",")})`, { headers: headers(key) });
const after = new Map((await r2.json()).map(r => [r.id, r])); let mm = 0;
for (const p of plans) for (const k of Object.keys(p.patch)) if (JSON.stringify(after.get(p.id)[k]) !== JSON.stringify(p.patch[k])) { mm++; console.error(`MISMATCH ${p.id}.${k}`); }
console.log(`wrote ${plans.length - bad}, failed ${bad}, mismatched ${mm}`);
process.exit(bad || mm ? 1 : 0);
