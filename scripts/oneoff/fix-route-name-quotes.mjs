// Three climbs carried a stray double quote in their name: two where an apostrophe belongs, one left hanging at the end.
// Found by scanning every climb name in the public snapshot (2026-12-22 and 2026-12-24).
// Run: node scripts/oneoff/fix-route-name-quotes.mjs [--dry]
import fs from "node:fs";
import { requireServiceKey, selectAll, patchRow } from "../lib/supabase-env.mjs";
const FIX = [
  ["ky_corner_pocket_geller_s_spoon", 'Geller"s Spoon', "Geller's Spoon"],
  ["ut_5_78_boulder_the_bag_of_benji_s", 'Bag of Benji"s', "Bag of Benji's"],
  ["ca_a_camel_came_to_camp", 'A Camel Came To Camp"', "A Camel Came To Camp"],
];
const read = () => selectAll("routes", "id,name", `id=in.(${FIX.map((f) => f[0]).join(",")})`, { key: requireServiceKey() });
const rows = new Map((await read()).map((r) => [r.id, r.name]));
for (const [id, was, to] of FIX) { if (rows.get(id) !== was) throw new Error(`${id} is named ${JSON.stringify(rows.get(id))}, not ${was}`); console.log(`${was}  ->  ${to}`); }
if (process.argv.includes("--dry")) process.exit(0);
fs.writeFileSync(`scripts/rollback-route-name-quotes-${Date.now()}.json`, JSON.stringify(FIX.map(([id, was]) => ({ id, name: was })), null, 1));
for (const [id, , to] of FIX) await patchRow("routes", id, { name: to });
const now = new Map((await read()).map((r) => [r.id, r.name]));
const bad = FIX.filter(([id, , to]) => now.get(id) !== to);
console.log(bad.length ? `NOT CHANGED: ${bad.map((b) => b[0])}` : `re-read: all ${FIX.length} names as written`);
process.exit(bad.length ? 1 : 0);
