// Owner decision 2026-12-23: remove the "Online access check (date): ... Source: <url>" paragraph (and the
// "Live route-closure check" one after it on Zion and Yosemite) that another session appended to 13 region blurbs.
// The app states no area-level access, closure, fee or permit text and names no sources.
// Run from the worktree root, inside a dbslot:  node audits/area-pages/regions/tools/owner-access-para-remove.mjs [--dry]
import fs from "node:fs";
import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../../../../scripts/lib/supabase-env.mjs";
const DRY = process.argv.includes("--dry");
const IDS = ["nc_rumbling_bald", "co_rmnp_rock", "ca_joshua_tree_national_park", "ut_zion_national_park", "co_eldorado_canyon_state_park", "nc_pilot_mountain", "ca_castle_rock_area_bouldering", "ca_castle_rock_proper", "nc_stone_mountain", "nc_moore_s_wall", "ca_yosemite_national_park", "nc_hanging_rock_state_park", "nc_crowders_mountain"];
const key = requireServiceKey();
const ROLLBACK = `audits/area-pages/regions/rollbacks/rollback-access-para-${Date.now()}.json`;
const rollback = {};
let wrote = 0, failed = 0;
for (const id of IDS) {
  const rows = await (await fetch(`${SUPABASE_URL}/rest/v1/areas?id=eq.${id}&select=id,blurb`, { headers: headers(key) })).json();
  if (!Array.isArray(rows) || rows.length !== 1) { console.log(`✗ ${id}: ${rows.length ?? "?"} rows`); failed++; continue; }
  const old = rows[0].blurb || "";
  const at = old.indexOf("\n\nOnline access check");
  if (at < 0) { console.log(`= ${id}: no access paragraph`); continue; }
  // Everything after it must be only these appended check paragraphs, each ending in its Source line.
  const tail = old.slice(at + 2).split("\n\n");
  if (!tail.every(p => /^(Online access check|Live route-closure check) \(\d{4}-\d\d-\d\d\):/.test(p) && /Source: https?:\/\/\S+$/.test(p))) {
    console.log(`✗ ${id}: something other than check paragraphs follows — left alone`); failed++; continue;
  }
  const blurb = old.slice(0, at).trim();
  if (/access check|Source:/i.test(blurb)) { console.log(`✗ ${id}: residue left`); failed++; continue; }
  console.log(`${DRY ? "would trim" : "trimming"} ${id}: ${old.length} -> ${blurb.length} chars, ${tail.length} paragraph(s)`);
  if (DRY) continue;
  rollback[id] = { blurb: old };
  fs.writeFileSync(ROLLBACK, JSON.stringify(rollback, null, 1));
  await patchRow("areas", id, { blurb });
  const back = (await (await fetch(`${SUPABASE_URL}/rest/v1/areas?id=eq.${id}&select=blurb`, { headers: headers(key) })).json())[0];
  if (back.blurb !== blurb) { console.log(`✗ ${id}: re-read differs`); failed++; } else wrote++;
  await new Promise(r => setTimeout(r, 1100));
}
console.log(`\n${DRY ? "dry run" : "done"}: ${wrote} trimmed, ${failed} refused${wrote ? ` · rollback: ${ROLLBACK}` : ""}`);
process.exit(failed ? 1 : 0);
