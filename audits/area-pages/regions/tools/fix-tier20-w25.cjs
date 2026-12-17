// Tier 20-49 wave 25: r720-r734 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  721: { ca_west_face_3: [["gather popular one- and two-pitch routes", "gather one- and two-pitch routes"]] },
  722: {
    ca_wrights_lake: [
      ["The rock is clean and compact, with a Tuolumne-like feel.", "The rock is clean and compact."],
      ["Midsummer sun can make hard face climbing too hot, and fall is a good time to visit.", "Midsummer sun makes the faces hot, and fall is the main season."],
    ],
    co_classy_cliff_area: [["Sport is the main style, with many trad,", "Sport is the main style, with some trad,"]],
  },
  723: { co_school_of_rock: [
    ["hold mostly single-pitch lines suited to beginner and intermediate leaders.", "hold mostly single-pitch lines."],
    ["with vertical crack systems and good rock;", "with vertical crack systems;"],
    ["Climbers can choose sun or shade by picking a wall.", "The walls face different ways, so some are in sun while others are in shade."],
  ] },
  724: {
    ma_00_rose_ledge_bouldering: [["Styles run from roofs to highball slabs, and the rock and movement are of high quality.", "Styles run from roofs to highball slabs."]],
    ma_streeter_area: [
      ["The blocks are not especially featured: expect slopers and small crimps, with a couple of boulders holding worthwhile lines.", "The blocks are not especially featured, and the holds are mostly slopers and small crimps."],
      ["the stone is good-quality granite that is often featureless.", "the stone is granite that is often featureless."],
    ],
    mi_hogback_mountain: [["is a well-used hiking summit in Michigan's Upper Peninsula, in the Marquette area, with a lot of exposed rock and more hidden climbing spots still to be found.", "is a hiking summit in Michigan's Upper Peninsula, in the Marquette area, with a lot of exposed rock."]],
  },
  725: { mt_mario_land_boulders: [["offwidth and chimney cracks to try.", "offwidth and chimney cracks."]] },
  726: {
    nv_cave_sector_2: [["and the grades are steep for a crag:", "and the grades are hard:"]],
    nv_lower_cliffs: [["and its main wall is shaded for most of the day, which makes it an option when Red Rock is too hot and Mount Charleston too cold.", "and its main wall is shaded for most of the day."]],
    nv_paradise_valley: [
      ["are the recommended seasons; summer works in the mornings and evenings.", "are the main seasons; summer is climbed in the mornings and evenings."],
      ["get plenty of sun,", "get a lot of sun,"],
    ],
    nh_crag_in_the_clouds: [["and the climbing has an adventurous feel, with some loose rock, mostly in small pieces.", "and there is some loose rock, mostly in small pieces."]],
  },
  727: { nh_sweet_trail_boulders: [["with the best near the Dame Road end.", "with the most near the Dame Road end."]] },
  728: {
    nm_wild_and_scenic: [
      ["a crag of hard basalt known for splitter cracks and corners.", "a crag of hard basalt with splitter cracks and corners."],
      ["so summer sun can be too hot there, with mornings and evenings better and fall the best season.", "so it is hot in summer sun, and fall is the main season."],
      ["This is adventure climbing rather than roadside sport: reaching the cliffs means", "Reaching the cliffs means"],
    ],
    nm_y_the: [
      ["Climbing is trad and top-rope, and it is a popular top-roping spot, though many routes can also be led.", "Climbing is trad and top-rope, and many routes can also be led."],
      ["The narrow canyon stays cool, which makes it a summer choice,", "The narrow canyon stays cool, so it is climbed in summer,"],
    ],
  },
  729: { or_moolack: [
    ["and moss and lichen cover parts of it because few people climb there.", "and moss and lichen cover parts of it."],
    [" Cold autumn inversions, when fog fills the valleys, can make for especially good days.", ""],
  ] },
  730: {
    sd_baldy_s_lil_brother: [
      [" The rock is some of the best in the Mount Rushmore region.", ""],
      ["which has some fun moderate problems", "which has some moderate problems"],
    ],
  },
  731: {
    sd_picket_fence: [["with a good number at 5.8 to 5.9", "with many at 5.8 to 5.9"]],
    ut_mineral_mountains: [["with many bolted lines too", "with some bolted lines too"]],
    va_3_autumn_area: [[" The area also has steep roof moves and some older, lesser-known lines.", ""]],
  },
  732: { va_crescent_rocks: [
    ["Protection is thin on many lines, so most climbers top-rope.", "Protection is thin on many lines."],
    ["which makes cooler months the comfortable time and summer days hot.", "so cooler months are the main season."],
  ] },
  734: { ab_south_ghost: [
    ["South Ghost is a remote waterfall-ice area", "South Ghost is a waterfall-ice area"],
    [" Crowds are thin, and help is far away.", ""],
  ] },
};
const skips = { 720: { ca_i_south_face: "Second source is a personal photography site; only one real page." } };
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
// "Our grades/climbs" is pipeline voice: strip it everywhere in this wave.
for (let n = 720; n <= 734; n++) {
  const b = load(n); let c = 0;
  for (const [id, e] of Object.entries(b)) {
    if (id[0] === "_") continue;
    const t = e.blurb.replace(/\bOur grades\b/g, "Grades").replace(/\bOur climbs\b/g, "The climbs");
    if (t !== e.blurb) { e.blurb = t; c++; }
  }
  if (c) { save(n, b); console.log(n, "our-voice", c); }
}
console.log("ok");
