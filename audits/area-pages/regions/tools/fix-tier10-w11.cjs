// Tier 10-19 wave 11: r984-r998 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  985: { co_uncompahgre_big_blue_wilderness: [["This wilderness covers more than", "The Uncompahgre/Big Blue Wilderness covers more than"]] },
  998: { wa_stehekin: [
    ["Stehekin is a remote, thinly populated spot in the Central-East Cascades of Washington, without cell reception.", "Stehekin is a remote valley community in Washington's Central-East Cascades."],
    [" Expect landings there to be uncertain.", ""],
  ] },
};
const skips = {
  985: { id_mores_mountain: "Both sources are about single spires; no page about the region itself." },
  988: { mt_upper_bear_canyon: "Sources are sub-area pages and the parent canyon page; no page about the region itself." },
};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id} to skip`);
    delete b[id]; (b._skipped = b._skipped || {})[id] = why;
  }
  save(n, b);
}
console.log("ok");
