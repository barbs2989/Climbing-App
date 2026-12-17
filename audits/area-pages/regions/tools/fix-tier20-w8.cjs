// Tier 20-49 wave 8: r564-r569 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  564: {
    ca_little_hunk_ne_face: [["and the best of it carries a smooth grey skin that suits both face and crack climbing.", "and some of it has a smooth grey skin."]],
    ca_old_castle: [
      ["stands about 100 feet tall and carries some of the harder lines in the north of the county.", "stands about 100 feet tall."],
      ["and The Dihedral Wall offers dihedrals, aretes and faces.", "and The Dihedral Wall has dihedrals, aretes and faces."],
    ],
  },
  565: {
    ca_slick_rock_dome: [
      ["mostly moderate, with plenty from 5.6 to 5.9.", "mostly moderate, with many from 5.6 to 5.9."],
      ["There is little shade and the rock heats up, so spring and fall are the best seasons, and summer works in the morning.", "There is little shade, and spring and fall are the main seasons."],
    ],
    co_c_lower_tier: [["with 5.5 and 5.7 popular among the easier climbs.", "with 5.5 and 5.7 common among the easier climbs."]],
  },
  566: {
    co_eureka_area: [["in San Juan County, and an ice climbing area first.", "in San Juan County, and mainly an ice climbing area."]],
    co_frying_pan_the: [
      ["Sport is the main style, with a good amount of trad", "Sport is the main style, with some trad"],
      ["that faces south, so it suits cooler days, while its left and right sides", "that faces south, while its left and right sides"],
    ],
    co_klettergarden_the: [
      ["in the aspens, where the shade keeps the setting cool, and the rock is good quality.", "in the shade of aspens."],
      ["with plenty at V0 and V1", "with many at V0 and V1"],
    ],
  },
  567: {
    co_security_risk_massif: [
      ["with plenty in both the 5.10s and the 5.12s.", "with many in both the 5.10s and the 5.12s."],
      ["with long routes and some crack climbs, so bring a generous number of quickdraws.", "with long routes and some crack climbs."],
      ["Winter is a popular time to climb here. The wind can be breezy at times, yet the rock feels warm when the air is still.", "Winter is the main season here."],
    ],
    co_tonnere_tower: [
      ["it catches morning sun and afternoon shade, which suits hot afternoons.", "it catches morning sun and afternoon shade."],
      ["May through October is the best stretch for climbing here,", "May through October is the main season,"],
    ],
    co_witches_canyon: [["and its shade is welcome on days when Penitente gets hot.", "and it has shade."]],
    co_woodstone_half_half_and_slot_rock: [
      ["with a good group of 5.10s.", "with many 5.10s."],
      ["Slot Rock is easy to identify by the large slot in its west face", "Slot Rock has a large slot in its west face"],
      ["with one- to three-pitch routes that have an alpine feel.", "with one- to three-pitch routes."],
    ],
    ct_samp_mortar_mt_laurel: [["The cliff band crumbles and offers little safe climbing, so the boulders are the draw, and those at Samp Mortar are the more solid ones.", "The cliff band crumbles and has little safe climbing, and the boulders at Samp Mortar are the more solid ones."]],
  },
  568: {
    ct_st_john_s_ledges: [["and suit beginner trad leads and top-ropes.", "and have easy trad leads and top-ropes."]],
    ma_barker_hill: [["with plenty of slopers and aretes,", "with many slopers and aretes,"]],
    ma_hemlock_pool_at_middlesex_fells: [["built around an overhang that offers traverses", "built around an overhang that has traverses"]],
    ma_painted_wall_first_overlook_areas: [["The Gritstone Boulder is slabby and tests footwork.", "The Gritstone Boulder is slabby."]],
  },
  569: {
    ma_red_cross_cliffs: [["yet offers varied terrain,", "yet has varied terrain,"]],
    nh_lone_wolf_area: [["the first big cluster of boulders for anyone working south along the hillside.", "the first big cluster of boulders heading south along the hillside."]],
    nm_manitoba_montgomery_trailhead: [[" Some boulders in the area have black knobs.", ""]],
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
