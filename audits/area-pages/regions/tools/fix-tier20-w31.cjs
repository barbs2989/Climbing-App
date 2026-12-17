// Tier 20-49 wave 31: r780-r782 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  781: { id_parking_lot_rock: [
    ["The buttress is tall and its east and west faces let a party follow sun or shade through the day, with a short walk in.", "The buttress is tall, its east and west faces split sun and shade through the day, and the walk in is short."],
    ["Spring, summer and fall are the seasons here,", "Spring, summer and fall are the main seasons,"],
  ] },
};
const skips = { 780: {
  co_hardscrabble_pass: "Second source is a tourism page.",
  co_river_boulders: "Second source is a town tourism page.",
} };
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { if (!b[id]) throw new Error(`${n}: no ${id}`); delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
