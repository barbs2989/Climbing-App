// Tier 10-19 wave 35: r1095-r1097 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1095: {
    wy_moosehead_bay: [[", and climbers get there by boat", ""]],
    wy_the_enormodome: [["reached from Highway 16 west of Buffalo", "off Highway 16 west of Buffalo"], [" A third class scramble partway along the west side leads to the top and to many of the anchors.", ""]],
  },
  1096: {
    al_roof_rock_area: [[", found by following the trail along the water", ""]],
    ak_byers_lake: [[" Expect a long walk of roughly five miles: the usual way is up the Cascade Trail and then down to the walls from above, since devil's club makes coming from below a poor choice.", ""], [" and one of the easier approaches", ""]],
    ak_lakes_district: [["has a short walk in and pitches", "has pitches"], ["is easy to drive past and has", "has"], [" Its nearer climbs are reached up the frozen river, and the bigger ones farther up the valley by the creek trail.", ""]],
    ak_lower_goat_ridge: [[" that you reach by boat", ""], [" Bring an 80 m rope, and knot the ends.", ""]],
    ak_mount_prindle: [["The climbing is remote: after about two hours of driving, reaching the main walls takes another three to four hours on foot.", "The climbing is remote."]],
    ak_powerline_boulders: [["but watch for holds that could break", "but some holds could break"], [" Getting to the trailside problems takes around an hour on foot and much less by bike.", ""]],
  },
  1097: {
    ak_seward_peninsula: [["The easiest to find is on", "The most accessible is on"], [", about ten miles out of town", ""], [" Nome also has an indoor wall.", ""]],
    ak_tanana_river_bluffs: [[", reached from near Birch Lake on the Richardson Highway", ", near Birch Lake"], [" Anchors on top let you rappel in and set top-ropes. The walk takes a bit over an hour on a flagged trail that gets boggy, or you can float down the Tanana.", ""], [", so treat loose rock with care", ", and some rock is still loose"]],
    ak_wrangell_st_elias_university_and_fairweather_ranges: [["These ranges make up", "The Wrangell-St. Elias, University and Fairweather Ranges make up"], [" Two dirt roads, the Nabesna and the McCarthy, lead into the park, and McCarthy serves in season as a jumping-off point for expeditions that fly in.", ""]],
    ab_evan_thomas_creek: [[", off Highway 40 and roughly an hour from Calgary or Canmore", ", off Highway 40"], [" Climbers walk upstream along the creek, and the Moonlight wall takes about an hour to an hour and a half.", ""]],
  },
};
const skips = {
  1095: { yt_gato_buttress: "The two sources carry nearly the same text; effectively one source.", al_peace_cave: "Three short pages from one site; too thin." },
  1097: { ak_tee_harbor_boulders: "Sources are the parent page, an aggregator listing and a blog." },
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
