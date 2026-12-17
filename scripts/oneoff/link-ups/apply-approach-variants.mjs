#!/usr/bin/env node
// Link-up approach variants (owner, 2026-12-17: "when there is a link-up there are usually two
// approaches": Boston Peak must offer the way in over Sahale, not only up from Boston Basin).
// Reads research-data/link-ups/approach-variants/out*.json (one entry per later leg of a researched
// link-up), appends the variant to the route's approach_variants (never replaces one), re-reads to
// reconcile. Dry run by default; --write paces one row per second and saves a rollback file.
//   node scripts/oneoff/link-ups/apply-approach-variants.mjs [--write] <out.json>...
import fs from "node:fs";
import { patchRow, requireServiceKey, SUPABASE_URL, anonKey } from "../../lib/supabase-env.mjs";
import { shoutedStrings } from "../../lib/shouted-prose.mjs";
const args = process.argv.slice(2); const WRITE = args.includes("--write"); const files = args.filter(a => !a.startsWith("--"));
const entries = files.flatMap(f => JSON.parse(fs.readFileSync(f, "utf8"))).filter(e => e && e.variant);
const key = WRITE ? requireServiceKey() : anonKey();
const rollback = []; let ok = 0, bad = 0, same = 0;
for (const e of entries) {
  const v = e.variant; const strs = [v.name, v.notes, v.whyThisWay, ...(v.hazards || [])].filter(Boolean);
  const problems = [];
  if (!v.name || v.name.length > 80) problems.push("name");
  if (!v.notes || v.notes.length > 1000) problems.push("notes length");
  if (!Array.isArray(v.hazards) || !v.hazards.length) problems.push("hazards");
  if (v.primary) problems.push("primary set");
  if (strs.some(s => /https?:|www\.|summitpost|mountain project|cascadeclimbers|peakbagger|wta\.org/i.test(s))) problems.push("names a source");
  if (shoutedStrings(strs).length) problems.push("shouted");
  const res = await fetch(`${SUPABASE_URL}/rest/v1/routes?id=eq.${encodeURIComponent(e.route_id)}&select=id,approach_variants`, { headers: { apikey: key, Authorization: "Bearer " + key } });
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length !== 1) { console.log("NOROW", e.route_id); bad++; continue; }
  const cur = rows[0].approach_variants || [];
  if (cur.some(x => x.name === v.name)) { same++; continue; }
  if (problems.length) { console.log("REFUSED", e.route_id, problems.join(",")); bad++; continue; }
  const next = [...cur, v];
  console.log((WRITE ? "WRITE " : "dry   ") + e.route_id + " (" + cur.length + " -> " + next.length + ") " + v.name);
  if (!WRITE) { ok++; continue; }
  rollback.push({ id: e.route_id, approach_variants: rows[0].approach_variants });
  const after = await patchRow("routes", e.route_id, { approach_variants: next });
  if ((after.approach_variants || []).length !== next.length) { console.log("RECONCILE FAIL", e.route_id); bad++; } else ok++;
  await new Promise(r => setTimeout(r, 1000));
}
if (WRITE && rollback.length) fs.writeFileSync(`scripts/rollback-link-up-variants-${Date.now()}.json`, JSON.stringify(rollback));
console.log({ ok, bad, already: same });
