// Puts the Cascade Pass pin back on the Ptarmigan Traverse. fix-ptarmigan-traverse.mjs (2026-12-17) looked pins up by
// the START of their name, and "Cascade Pass" matched "Cascade Pass Trailhead" first, so the trailhead was stored twice
// and the pass was lost. The pin comes from that run's own saved before-values, not from a retyped coordinate.
// Run: node scripts/oneoff/restore-ptarmigan-cascade-pass-pin.mjs [--dry]
import fs from "node:fs";
import { requireServiceKey, selectAll, patchRow } from "../lib/supabase-env.mjs";
const ID = "wa_ptarmigan_traverse", SAVED = "scripts/rollback-ptarmigan-1797526449767.json";
const pass = JSON.parse(fs.readFileSync(SAVED, "utf8")).waypoints.find((w) => w.name === "Cascade Pass");
if (!pass || pass.lat !== 48.4683) throw new Error("the saved Cascade Pass pin is not in " + SAVED);
const read = async () => (await selectAll("routes", "id,waypoints", `id=eq.${ID}`, { key: requireServiceKey() }))[0].waypoints;
const before = await read();
if (before.some((w) => w.name === pass.name)) { console.log("already there — nothing to do"); process.exit(0); }
if (JSON.stringify(before[0]) !== JSON.stringify(before[1]) || !/^Cascade Pass Trailhead/.test(before[1].name)) throw new Error("pins 1 and 2 are not the doubled trailhead any more — read the row before writing");
const after = [before[0], pass, ...before.slice(2)];
console.log(after.map((w) => `${w.type.padEnd(10)} ${w.name}`).join("\n"));
if (process.argv.includes("--dry")) process.exit(0);
fs.writeFileSync(`scripts/rollback-ptarmigan-cascade-pass-${Date.now()}.json`, JSON.stringify({ id: ID, waypoints: before }, null, 1));
await patchRow("routes", ID, { waypoints: after });
const now = await read();
const same = JSON.stringify(now.map((w) => [w.name, w.lat, w.lng])) === JSON.stringify(after.map((w) => [w.name, w.lat, w.lng]));
console.log(same ? `re-read: ${now.length} pins, Cascade Pass at ${now[1].lat}, ${now[1].lng}` : "RE-READ DOES NOT MATCH");
process.exit(same ? 0 : 1);
