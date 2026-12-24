// Tier 5-9 wave 20: r1354-r1359 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const B = {}; [1354, 1356, 1357, 1358].forEach(n => { B[n] = load(n); });
const cuts = [
  [1354, "ut_murdock_basin", " It draws many more hikers, hunters, campers and anglers than climbers.", ""],
  [1354, "ut_murdock_basin", "That wall is a quiet place with no sport climbing, only traditional leading.", "That wall has no sport climbing, only traditional leading."],
  [1356, "vt_rivendell", " Fewer people gather here than at the falls themselves, although Rivendell can still become crowded in the height of summer.", ""],
  [1357, "va_bench_boulders", "standing in the water beside the trail just short of the Casablanca boulders", "standing in the river near the Casablanca boulders"],
  [1358, "wa_main_wall_6", "makes up most of what is on have", "makes up most of what is here"],
];
for (const [n, k, o] of cuts) { if (!B[n][k] || !B[n][k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
if (!B[1357].va_down_the_gully_area) throw new Error("missing gully");
for (const [n, k, o, r] of cuts) B[n][k].blurb = B[n][k].blurb.replace(o, r);
delete B[1357].va_down_the_gully_area;
B[1357]._skipped.va_down_the_gully_area = "reviewer: climbing is prohibited in the Goshen Pass preserve next door, and no page says which side of it this area lies";
for (const n in B) save(n, B[n]);
console.log("ok");
