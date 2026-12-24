// Tier 5-9 wave 27: r1405-r1428 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const B = {}; [1406, 1418, 1423, 1425, 1427].forEach(n => { B[n] = load(n); });
const cuts = [
  [1406, "tx_boquillas_canyon", "What the area has here is bouldering", "What it offers is bouldering"],
  [1406, "tx_flag_pole", "and the most tucked away, with separate pockets of bouldering that see few visitors.", "and holds separate pockets of bouldering."],
  [1423, "bc_columbia_icefields", " It sees few ascents, and even its easiest line", " Even its easiest line"],
  [1427, "ca_deer_bridge_dome", " Few people climb here.", ""],
  [1427, "ca_deer_bridge_dome", "It is a secluded granite face", "It is a granite face"],
  [1427, "ca_deer_bridge_dome", " Bolt quality on the dome is uneven, as some old quarter-inch button heads are suspect while other bolts are newer three-eighths hardware.", ""],
];
const skips = [
  [1418, "wa_twin_sisters_range", "reviewer: the way in is on private logging roads behind a staffed gate, entry at the owner's discretion"],
  [1425, "ca_balls_the", "reviewer: under 60 words once the crowd line is cut, and locals keep its details off the internet on purpose"],
];
for (const [n, k, o] of cuts) { if (!B[n][k] || !B[n][k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
for (const [n, k] of skips) { if (!B[n][k]) throw new Error("missing " + k); }
for (const [n, k, o, r] of cuts) B[n][k].blurb = B[n][k].blurb.replace(o, r);
for (const [n, k, why] of skips) { delete B[n][k]; B[n]._skipped[k] = why; }
for (const n in B) save(n, B[n]);
console.log("ok");
