// Tier 20-49 wave 2: r486-r497 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  486: {
    co_twilight_area: [["while a handful of trad lines and boulder problems fill out the rest.", "and there are also a handful of trad lines and boulder problems."]],
  },
  487: {
    id_discovery_wall_the: [
      ["with the bulk at 5.12 and a solid group at 5.13.", "with the bulk at 5.12 and many at 5.13."],
      ["fall into full shade by about one in the afternoon, and the afternoons and evenings of hot summer days can still climb well.", "fall into full shade by about one in the afternoon."],
    ],
  },
  488: {
    me_j_the_maine_highlands_inc_bsp_katahdin: [
      ["frozen flows in the cirque draw ice climbers.", "frozen flows form in the cirque."],
      [" The climbing here has a remote, adventure feel.", ""],
    ],
    ma_wilson_mountain_reservation: [["The rock is granite that is pleasant to climb on, and the area has seen little traffic from climbers, leaving room for new problems.", "The rock is granite."]],
    mt_lower_pipestone_forest: [
      ["The boulders are granite, specifically quartz monzonite, set among sage, juniper, pine and prickly pear cactus.", "The boulders are granite, specifically quartz monzonite."],
      ["landings are friendly and the climbing works through most of the year, being comfortable whenever it is sunny and above freezing.", "landings are good, and it can be climbed most of the year on sunny days above freezing."],
    ],
    nv_castle_rock: [
      ["with plenty of features", "with many features"],
      ["and Village Wall, whose vertical, easy routes feel like a climbing gym.", "and Village Wall, which has vertical, easy routes."],
    ],
  },
  492: {
    wa_marymoor_park_outdoor_sport_crag: [
      ["is a man-made climbing wall inside Marymoor Park in Redmond,", "is a man-made climbing wall in Marymoor Park in Redmond,"],
      ["The routes run from 5.7 to 5.11, so the wall is a spot for moderate to mid-grade training.", "The routes run from 5.7 to 5.11."],
    ],
    wa_matrix_the: [["The crag is best in the shoulder seasons, or on summer days that are not too hot.", "It is climbed mostly in spring and fall, and on cooler summer days."]],
  },
  493: {
    wi_1_north_shore: [
      ["The Baraboo Hills are mostly quartzite, a rock hard enough to climb.", "The Baraboo Hills are mostly quartzite."],
      ["The area packs many problems into a small space across a wide range of difficulty, mostly V0 to V2,", "Many problems sit close together, mostly V0 to V2,"],
    ],
    az_north_side_2: [
      ["with striking columns and corners.", "with columns and corners."],
      ["Tralfamadore Wall has some of the longest, cleanest moderate lines in the canyon,", "Tralfamadore Wall has long moderate lines,"],
      ["while spring and fall are excellent.", "while spring and fall are the main seasons."],
    ],
    bc_beachside: [
      ["with plenty of features", "with many features"],
      ["from low beginner-friendly problems to tall highballs,", "from low problems to tall highballs,"],
    ],
    ca_7_main_wall: [
      ["and it is the most popular area at the Pie Shop, with the most routes and the widest spread of grades.", "and it has the most routes and the widest spread of grades there."],
      ["A sunny mid-winter day is a good time to climb here.", "It can be climbed on sunny days in midwinter."],
    ],
  },
  494: {
    ca_bachar_boulders: [["the Right Sector is nearly as full,", "followed by the Right Sector,"]],
  },
  496: {
    me_jockey_cap: [["bouldering climbing on good but limited rock.", "bouldering."]],
    me_1_square_dock_rock_climbing: [
      ["with a solid group of 5.12s.", "and many 5.12s."],
      ["The cooler months suit it best, and spring is tolerable until the black flies hatch.", "It is climbed mostly in the cooler months, and black flies come out in late spring."],
    ],
  },
};
const skips = {
  486: { ca_sunset_boulders: "Second source is a personal climbing blog; only one real page about the area." },
  494: { ca_near_east: "Only one page about the area; the second (Wonderland parent) supports only a general closing line." },
  497: { nm_nova_canyon: "Both sources are news stories about a guidebook, not pages about the climbing." },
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
