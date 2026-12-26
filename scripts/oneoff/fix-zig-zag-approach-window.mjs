// Zig Zag (Main Wall West, Mount Erie): the approach card's season window said which web page was read and when
// ("no raptor closure was listed on the city's Community Forest Lands page as of September 26, 2026"). A window is a
// value, and no screen prints text about a source. It becomes "Year-round". One row; the old value is saved first.
//   node scripts/oneoff/fix-zig-zag-approach-window.mjs [--apply] ROLLBACK.json
import fs from "node:fs";
import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../lib/supabase-env.mjs";
const apply = process.argv.includes("--apply"), out = process.argv.filter((a) => a.endsWith(".json"))[0];
const ID = "wa_zig_zag", AREA = "wa_a_main_wall_west";
const read = async () => { const r = await fetch(`${SUPABASE_URL}/rest/v1/routes?id=eq.${ID}&select=id,area_id,name,approach_variants`, { headers: headers(requireServiceKey()) }); if (!r.ok) throw new Error("read " + r.status); return (await r.json())[0]; };
const row = await read();
if (!row || row.area_id !== AREA) throw new Error("not the Mount Erie Zig Zag: " + JSON.stringify(row && row.area_id));
const v = row.approach_variants;
if (!Array.isArray(v) || v.length !== 1 || !/Community Forest Lands page/.test(String(v[0].season))) { console.log("nothing to do: season is", JSON.stringify(v && v[0] && v[0].season)); process.exit(0); }
if (out) fs.writeFileSync(out, JSON.stringify(row, null, 1));
const next = [{ ...v[0], season: "Year-round" }];
console.log("was:", v[0].season, "\nnow:", next[0].season);
if (!apply) { console.log("(dry run; --apply writes)"); process.exit(0); }
await patchRow("routes", ID, { approach_variants: next }, { filter: "area_id=eq." + AREA });
const after = await read();
if (after.approach_variants[0].season !== "Year-round" || after.approach_variants[0].notes !== v[0].notes) throw new Error("re-read does not match");
console.log("written and re-read: ok");
