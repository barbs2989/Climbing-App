// Tier 10-19 wave 32: r1080-r1085 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1080: {
    mt_gigarete_area: [["On the way in you pass the Gigarete Boulder first, with the High Output Boulder just past it.", "The High Output Boulder sits just past the Gigarete Boulder."]],
    mt_mother_lode_boulders: [[", and the shade makes it a good choice in summer", ", mostly in shade"]],
    nv_chert_locker_the: [["is a real hazard.", "is a hazard."], [" Anchors are fitted with hooks that make cleaning simple. A 60 m rope is enough on the bottom level, while the top level calls for 70 m, and its sharp rails favor slow lowering.", ""]],
  },
  1081: {
    nh_londonderry_boulder_the: [[", which suits a short session before or after work", ""], [", where the shade helps on hot days", ", in shade"]],
    nh_power_street: [["just off the power line trail about five minutes along it", "beside the power line trail"]],
    nh_the_buffalo_corral: [[", only a few minutes' walk from the road", ""], [", which suits beginner and intermediate climbers", ""], [", straight ahead as you walk in,", ","]],
    nm_domingo_baca_canyon_lower: [[" The canyon mouth is reached on foot from the Elena Gallegos picnic area.", ""], [" No trails link its formations, and brush and cactus grow thick.", ""]],
  },
  1082: {
    nm_lower_la_cueva_canyon: [[", about a hundred feet north of the trail and a short walk up", ""]],
    nm_porvenir_canyon: [[", and a Forest Service trail follows the creek up the canyon", ""], [", reached by a steep hike of about an hour", ""]],
    nm_saddle_rock: [["about twenty minutes west of Silver City", "west of Silver City"]],
    nm_smith_family_boulders: [["Its colorful faces make a good place to warm up before moving uphill to tougher blocks.", "Its colorful faces carry easier problems."]],
  },
  1083: {
    nm_volcano_the: [["grades in our range running", "grades running"]],
    ny_e_interior_high_peaks: [[", reached from trailheads at Keene Valley or at the Adirondack Loj near Lake Placid", ""], [" From the Loj, the way there goes past Marcy Dam and runs about five miles, and skis suit it well.", ""]],
    ny_southern_loop: [[", and the preserve suits local sessions more than a long trip", ""]],
    nc_wiseman_s_view: [[" Reaching it takes around 15 minutes on foot along a path that can be overgrown.", ""]],
  },
  1085: {
    or_steins_pillar: [[" The walk in takes 30 to 45 minutes.", ""], ["is a real hazard", "is a hazard"], [", once the trail is free of snow", ""]],
    or_the_green_gate: [[", a short drive out of Bend and close to", " near Bend, close to"], [", which makes it a useful choice in hot weather", ""], ["Grades in our range go", "Grades go"], ["a short walk down the old road from the gate", "along the old road past the gate"]],
  },
};
const skips = {
  1080: { mt_beehive_basin: "Second source is a local magazine page.", nv_fin_du_monde_drainage: "No page about the region itself; sources are sub-areas, the parent and an app listing." },
  1084: { oh_raven_rocks_2: "Second source is the parent park page only." },
  1085: { on_agawa_canyon: "Sources are news and magazine pages plus a general reference page; no climbing page about it.", on_west_of_the_ladder: "Parent Cape Croker access status is unclear (skipped for the same reason)." },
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
