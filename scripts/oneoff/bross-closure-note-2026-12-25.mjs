// Mount Bross's summit is closed to the public; its row on the Colorado 14ers and Centennials lists now opens the
// peak's page (owner note 2026-12-25), so the page says so. One row, saved first, verified on re-read.
//   node scripts/oneoff/bross-closure-note-2026-12-25.mjs [--apply]
import fs from "node:fs";
import { SUPABASE_URL, headers, requireServiceKey } from "../lib/supabase-env.mjs";
const key = requireServiceKey();
const ID = "co_mount_bross";
const BLURB = "The summit of Mount Bross is privately owned and closed to the public, so the peak cannot be ticked. The loop trail that links Mount Democrat, Mount Cameron and Mount Lincoln passes just below the top and stays open; leaving it for the summit is trespassing.";
const get = async () => { const r = await fetch(`${SUPABASE_URL}/rest/v1/areas?select=id,name,blurb,route_count&id=eq.${ID}`, { headers: headers(key) }); if (!r.ok) throw new Error(r.status + " " + await r.text()); return (await r.json())[0]; };
const before = await get();
if (!before || before.name !== "Mount Bross") throw new Error("not the Mount Bross row: " + JSON.stringify(before));
console.log("before:", JSON.stringify(before));
if (!process.argv.includes("--apply")) { console.log("dry run; pass --apply"); process.exit(0); }
fs.writeFileSync("research-data/list-pages-2026-12-25/rollback-bross-blurb.json", JSON.stringify(before, null, 1));
const w = await fetch(`${SUPABASE_URL}/rest/v1/areas?id=eq.${ID}`, { method: "PATCH", headers: { ...headers(key), "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ blurb: BLURB }) });
const rows = await w.json();
if (!w.ok || !Array.isArray(rows) || rows.length !== 1) throw new Error("write did not change exactly one row: " + w.status + " " + JSON.stringify(rows).slice(0, 200));
const after = await get();
if (after.blurb !== BLURB) throw new Error("re-read does not match");
console.log("written and verified on re-read");
