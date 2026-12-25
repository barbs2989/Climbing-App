// Pervertical Sanctuary (The Diamond, Longs Peak): the description carried a pitch-by-pitch list that
// the route breakdown already holds. Owner's note, 2026-12-25: pitches belong in the breakdown.
// Takes the list out of `overview`, and gives pitches 4 and 5 the lengths two published pages agree on.
// Run: node scripts/oneoff/pervertical-sanctuary-pitches-out-of-overview-2026-12-25.mjs [--apply]
import fs from "fs";
import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../lib/supabase-env.mjs";

const ID = "co_pervertical_sanctuary", AREA = "co_diamond_the";
const key = requireServiceKey();
const read = async () => {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/routes?id=eq.${ID}&select=id,area_id,name,pitches,overview,pitch_detail`, { headers: headers(key) });
  if (!r.ok) throw new Error(`read ${r.status} ${await r.text()}`);
  const rows = await r.json();
  if (rows.length !== 1 || rows[0].area_id !== AREA) throw new Error("not the Diamond's Pervertical Sanctuary");
  return rows[0];
};

const before = await read();
const pd = before.pitch_detail;
if (!Array.isArray(pd) || pd.length !== 6) throw new Error("expected six pitches in the breakdown");

const overview = "One of the more approachable free lines on the Diamond, and still a serious climb that asks for solid jamming from thin hands to offwidth. The lower pitches around the Mitten flake are loose in places; the upper ones, a steep hand crack and then a wide crack beside the Obelisk pillar, are the reason to come, with big exposure the whole way. It starts at the far left end of Broadway, on the right side of the Obelisk, and finishes on Table Ledge. Learn the layout of the wall before you go, the descent most of all, because the rappel anchors are hard to spot.";

const next = pd.map((p) => ({ ...p }));
const p4 = next.find((p) => p.pitch === "4"), p5 = next.find((p) => p.pitch === "5");
if (!p4 || !p5) throw new Error("pitch 4 or 5 missing");
p4.lengthM = 24; // 80 ft
p4.notes = "The crux, and a short pitch: a steep, strenuous crack that runs from fingers through thin hands to hands. Belay on a wedged block. Older ratings call it 5.10c or 5.10d.";
p5.lengthM = 43; // 140 ft
p5.notes = "Sustained wide crack, about four inches, up the right-facing corner on the right side of the Obelisk. Keep the largest cams for the upper half. Belay on top of the pillar.";

console.log(JSON.stringify({ overview, pitch_detail: next }, null, 1));
if (!process.argv.includes("--apply")) { console.log("dry run; --apply writes"); process.exit(0); }

fs.writeFileSync(new URL("./rollback-pervertical-sanctuary-2026-12-25.json", import.meta.url), JSON.stringify({ id: ID, overview: before.overview, pitch_detail: before.pitch_detail }, null, 1));
await patchRow("routes", ID, { overview, pitch_detail: next }, { filter: `area_id=eq.${AREA}` });
const after = await read();
if (after.overview !== overview || JSON.stringify(after.pitch_detail) !== JSON.stringify(next)) throw new Error("re-read does not match what was written");
console.log("written and re-read:", ID);
