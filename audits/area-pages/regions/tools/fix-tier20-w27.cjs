// Tier 20-49 wave 27: r750-r767 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  750: { ut_parowan_gap_all_crags: [
    ["is a small sport-climbing area in an arid desert setting in southwest Utah,", "is a small sport-climbing area in southwest Utah,"],
    [" in midsummer, and flies can be persistent at the crag.", " in midsummer."],
  ] },
  752: {
    wa_glacier_peak_wilderness: [["covers a remote stretch of the North Cascades east of the Cascade crest, with no roads and few trails, so every objective starts with a hike.", "covers a stretch of the North Cascades east of the Cascade crest."]],
    wa_wildcat_creek: [["holds the most climbs and is the main attraction, a wall of tall columns", "holds the most climbs and is a wall of tall columns"]],
  },
  753: {
    ab_watchtower_creek: [["and a few 5.13s, which makes it a place for stronger climbers.", "and a few 5.13s."]],
    az_cathedral_rock_area: [["so sun and shade depend on the line you choose, and its classics include two- and four-pitch climbs.", "so sun and shade vary by route, and it has two- and four-pitch climbs."]],
    az_church_spires_area: [
      ["The stone is typical desert tower sandstone,", "The stone is desert-tower sandstone,"],
      ["Spring and fall are the seasons for it.", "Spring and fall are the main seasons."],
    ],
  },
  754: {
    az_spectrum_crags: [[" The rock tends to be high quality.", ""]],
    az_ventana_canyon: [["with a few remote trad routes.", "with a few trad routes."]],
    bc_new_crest_creek: [["the climbing is trad with many sport,", "the climbing is trad with some sport,"]],
  },
  755: {
    bc_pictograph_area: [[" It holds the greatest concentration of quality problems in the Old Hedley Boulders.", ""]],
    ca_cave_area: [["with plenty of hard problems", "with many hard problems"]],
    ca_cosumnes_river_bouldering: [["and winter, fall and spring are good times to visit them.", "and winter, fall and spring are their main seasons."]],
  },
  756: {
    ca_cracks_on_the_rim_area: [
      ["Quality is generally good, though a handful of problems sit on stone that could be firmer.", "A handful of problems sit on softer stone."],
      ["has problems on its south and east faces, all on excellent rock.", "has problems on its south and east faces."],
    ],
    ca_hospital_rock_area: [["The weather suits climbing through most of the year.", "It can be climbed through most of the year."]],
    ca_lamb_dome: [["Summer is the season for climbing here.", "Summer is the main season."]],
  },
  758: {
    co_bear_creek_ca_on_park: [["The climbing is mostly sport with many trad,", "The climbing is mostly sport with some trad,"]],
    co_east_elk_granite: [
      ["though most of the best lines are single-pitch sport, with trad a distant second.", "and most lines are single-pitch sport, with trad a distant second."],
      ["with a good number at 5.10", "with many at 5.10"],
    ],
    co_fume_wall: [["spring is pleasant but dirtier, and summer afternoons can be comfortable in the shade.", "spring is dirtier, and summer afternoons are climbed in the shade."]],
  },
  759: {
    co_new_castle_boulders: [["It holds only a few boulders, but the stone is Dakota sandstone and the problems on it are good ones, and the area can be climbed through much of the year.", "It holds only a few boulders of Dakota sandstone, and it can be climbed through much of the year."]],
    id_elephant_rock: [["which suits afternoons and evenings, and it needs virtually no approach.", "so it is shaded in the afternoon and evening, and the approach is very short."]],
  },
  760: { md_wolf_rock: [
    ["and can be led or top-roped, with large gear needed for the trad leads.", "and can be led or top-roped."],
    ["and the surrounding forest gives plenty of shade, so you can follow the sun or avoid it.", "and the surrounding forest gives a lot of shade, so some sides are sunny while others are shaded."],
  ] },
  765: {
    nc_sitting_bear: [
      [", and the rock is featured enough to take protection well.", "."],
      ["Spring, summer and fall are the seasons given for climbing here.", "Spring, summer and fall are the main seasons."],
    ],
    or_a_mt_hood: [
      ["with a few mixed lines, and the grades are water-ice ratings from WI2 to WI4, most of them WI3.", "with a few mixed lines."],
      ["May through mid-July is the stretch when climbing is most popular,", "May through mid-July is the main season,"],
    ],
  },
};
const skips = {
  750: { ut_springfield: "Second source is the parent Bunker Creek page only." },
  753: { wy_kemmerer_area: "No page about the region itself; both sources are single sub-area pages." },
  760: { il_d_east_falls: "Second source is a climbing blog guide about the parent Jackson Falls only." },
  763: { nm_enchanted_tower_the: "Second source is a state tourism magazine." },
  766: { or_tick_ranch_the_deep: "Second source is a local magazine article." },
  767: { pa_top_rock_area: "Second source is a Wikipedia page about the parent mountain only." },
};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { if (!b[id]) throw new Error(`${n}: no ${id} to skip`); delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
