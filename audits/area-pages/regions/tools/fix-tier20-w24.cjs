// Tier 20-49 wave 24: r705-r719 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  705: { co_westwater_area: [["Mee Canyon is a remote desert canyon", "Mee Canyon is a desert canyon"]] },
  706: { id_shoshone_lava_tubes: [["the entrance faces south and gets plenty of sun,", "the entrance faces south and gets a lot of sun,"]] },
  709: { nm_north_organs: [["several on its south and west faces, reached by a cairned trail up Rabbit Ears Canyon.", "several on its south and west faces."]] },
  710: {
    ny_rogers_rock: [["Late spring and fall are the prime seasons here.", "Late spring and fall are the main seasons here."]],
    or_c_shipwreck_wall: [["many of its popular routes fall between", "many of its routes fall between"]],
    or_druid_boulders_sorted: [[" The area has generally been treated as a beginner-friendly one, though harder lines are possible.", ""]],
  },
  712: { sc_table_rock: [["It is a cold-weather cliff, and many routes carry running water.", "It is climbed mainly in cold weather, and many routes carry running water."]] },
  714: { wa_jigsaw_wall: [["The hardest pulling comes on the entablature layer", "The hardest moves are on the entablature layer"]] },
  715: { wa_silver_star_and_wine_spires: [["It is mainly a summer rock climbing destination, with the season running from mid-June to late September.", "Its season runs from mid-June to late September."]] },
  716: { ab_stanley_headwall_rock: [
    ["The face is best known for winter ice and mixed lines, but in recent summers it has grown into a sport crag.", "The face has winter ice and mixed lines, and in recent summers sport routes have been added."],
    ["catches sun only in the morning, and it is a summer destination.", "catches sun only in the morning, and it is climbed in summer."],
  ] },
  718: {
    bc_the_apron: [
      ["and is arid, so an early start keeps you in shade until about noon.", "and is arid, and the walls are shaded until about noon."],
      ["April to June and September to October are the pleasant months there.", "April to June and September to October are the main seasons there."],
    ],
    bc_zen_garden_bouldering: [["and has its best shade before mid-afternoon,", "and is shaded until mid-afternoon,"]],
    ca_campground_boulders: [["Lover's Leap itself climbs well in spring, summer and fall, with early starts suggested in summer, and sees little climbing in winter.", "Lover's Leap itself is climbed in spring, summer and fall, and sees little climbing in winter."]],
  },
};
const skips = { 717: { az_east_verde: "Second source is a county tourism page; only one real page." } };
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
