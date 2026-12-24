// Tier 10-19 wave 46: r1146-r1157 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1146: { co_cemetery_blocks: [["reached by a walk of about five minutes up a gully beyond the town cemetery", "in a gully beyond the town cemetery"]] },
  1147: {
    co_east_canyon: [[" The walk in follows a trail marked with cairns and takes roughly 20 to 30 minutes, often more for someone new to it.", ""]],
    co_el_chupacabra_area: [["It is reached on trails used mainly by mountain bikers, and climber traffic is light.", "Climber traffic is light."]],
    co_horsetooth_mountain: [[", about 15 minutes from town,", ","], ["A couple of miles of hiking on good trails leads to the base of the rock, and its low elevation allows visits all year.", "Its low elevation allows visits all year."], [", which makes a helmet important", ""]],
  },
  1148: {
    co_moffatt_tunnel: [[" A short hike with a climb up the hillside leads to the ice, and snowshoes help when the snow is deep.", ""], [", while setting up a toprope and walking off are both straightforward", ""]],
    co_odessa_gorge: [["The usual approach starts at Bear Lake and is long, about four miles to Notchtop, and route finding needs care after leaving the trail near that peak.", "Notchtop lies about four miles from Bear Lake, and route finding needs care off the trail."]],
  },
  1155: {
    nv_harrison_pass: [["roughly an hour by car south of Elko", "south of Elko"]],
    nv_sawmill_canyon: [["It lies close to the town of Lund, around ten minutes away, while Ely is about an hour off.", "It lies close to the town of Lund."], ["just before the Campground Wall Area as you travel in from the west", "near the Campground Wall Area"]],
  },
  1156: { nh_campground: [[" reached by a long, easy walk of about 25 minutes,", ","]] },
  1157: { nh_metal_walls: [[", which suits a full day or a short session after work", ""], [" Allow 20 to 30 minutes to walk in on a first visit.", ""]] },
};
const skips = {
  1155: { nv_mount_charleston_winter: "Second source is a magazine." },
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
