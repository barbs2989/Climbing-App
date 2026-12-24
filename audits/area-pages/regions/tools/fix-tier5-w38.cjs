// Tier 5-9 wave 38: r1480-r1482 review (KAYA source, crowd framing, approach text). Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const B = {}; [1480, 1481, 1482].forEach(n => { B[n] = load(n); });
const cuts = [
  [1480, "wa_fireside_boulders", "is a lightly visited bouldering area", "is a bouldering area"],
  [1481, "wa_orchard_rock", "at Peshastin Pinnacles, and it is the first one you meet on the right after passing the gate.", "at Peshastin Pinnacles, near the park's entrance."],
  [1481, "wa_pride_boulders", "is a remote and compact bouldering area", "is a compact bouldering area"],
  [1481, "wa_pride_boulders", "It is a secluded set of large boulders", "It is a set of large boulders"],
  [1482, "wa_the_beach", "close to a popular and somewhat sandy stretch of riverbank", "close to a somewhat sandy stretch of riverbank"],
  [1482, "wa_the_beach", "standing just behind a speed limit sign that carries a red warning flag, across the road from the river beach.", "across the road from the river beach."],
];
for (const [n, k, o] of cuts) { if (!B[n][k] || !B[n][k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
if (!B[1480].wa_lower_gold_bar_boulders) throw new Error("missing gold bar");
for (const [n, k, o, r] of cuts) B[n][k].blurb = B[n][k].blurb.replace(o, r);
delete B[1480].wa_lower_gold_bar_boulders;
B[1480]._skipped.wa_lower_gold_bar_boulders = "reviewer: rests on a KAYA app page; under 60 words without it";
for (const [n, k] of [[1480, "wa_fireside_boulders"], [1482, "wa_the_beach"], [1481, "wa_orchard_rock"]]) {
  const wc = B[n][k].blurb.split(/\s+/).length; console.log(k, wc);
  if (wc < 60) { delete B[n][k]; B[n]._skipped[k] = "reviewer: under 60 words after cuts"; }
}
for (const n in B) save(n, B[n]);
console.log("ok");
