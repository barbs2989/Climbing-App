// Tier 20-49 wave 7d: r555-r557 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  555: {
    co_wildcat_complex: [[" Wildcat One was set up in part to spread climbers out across the canyon instead of crowding them onto a single wall.", ""]],
    mi_lily_pond: [["Bugs are bad in the warm months, so fall, winter and spring are the preferred times to boulder here.", "Bugs are bad in the warm months, and fall, winter and spring are the main seasons."]],
  },
  556: {
    mt_glacier_national_park: [["on large, remote faces of glaciated peaks,", "on large faces of glaciated peaks,"]],
    nv_stick_gully_boulders: [["Most of the gully faces south, which makes it a popular winter destination,", "Most of the gully faces south, so it is climbed in winter,"]],
    nm_big_enchilada_the: [["faces east and offers earlier sun.", "faces east and gets earlier sun."]],
  },
  557: {
    nm_la_cueva: [
      ["Shady Side holds the most climbs, faces north and is the better choice on hot days, with mostly trad leads.", "Shady Side holds the most climbs, faces north and has mostly trad leads."],
      ["its broad slabs suit newer climbers, and a handful of sport routes sit there.", "it has broad slabs and a handful of sport routes."],
    ],
    on_silver_harbour: [[" The routes across the five walls include bolted lines, trad lines and top-rope setups.", ""]],
    or_the_crops: [["with many of the better-known problems at V6 and up.", "with many problems at V6 and up."]],
  },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
