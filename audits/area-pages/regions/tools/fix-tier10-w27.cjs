// Tier 10-19 wave 27: r1065-r1070 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1065: {
    ca_granite_creek: [["A walk of about five minutes down from the road reaches The Corridor, a short feature", "The Corridor is a short feature"], [", and the old toprope bolts there appear to be gone", ""], [" Two bolts sit on top of that wall, and cracks take cams.", ""], [", so low tide with small waves is the time to visit the seaward side", ""]],
    ca_group_campsite_11: [["Africa Face is an easy walk from the road, below", "Africa Face sits below"], [", reached by a gully", ""], [", and big cams placed behind the summit can anchor a toprope on the easier lines", ""]],
  },
  1066: {
    ca_hollywood_area: [["Expect a hike of 45 to 60 minutes, mostly easy walking up a sandy wash, which is a longer approach than any other part of the OZ Area asks.", "It is the most remote part of the OZ Area."]],
    ca_icebox_canyon: [[", about 15 minutes up a steep trail", ""], [", around 45 minutes out,", ","]],
    ca_knight_s_ferry: [["a drive of around half an hour or a bit more eastward from Modesto", "east of Modesto"], [", and river jumping can follow a session", ""], [", reached by a steep trail,", ","], ["Watch for rattlesnakes and poison oak, and stay on the trails, since erosion is a problem here.", "Rattlesnakes and poison oak are present, and erosion is a problem here."]],
    ca_lakeside_rock: [[", reached by the dam trail", ""], [", and takes about 15 to 20 minutes to reach from the Barker Dam lot", ""]],
  },
  1067: {
    ca_monastery_south: [[" The approach trail starts among boulders at the bottom of the hill below the cliff.", ""]],
    ca_ordinance_crags: [[" A faint foot path, marked here and there with rocks, links the formations.", ""], [", and the walk in takes about 20 to 30 minutes", ""]],
    ca_outhouse_rock: [[" To come down, walk to the western end and rappel from bolted anchors.", ""]],
  },
  1068: {
    ca_playground_the_2: [[" Reaching it means about a quarter hour on foot, crossing an open field to rock outcrops at the shore.", ""]],
    ca_rectory_the: [[" The walk in takes under half an hour and is mostly easy going. Watch for a cairn marking a trail, because the ground steepens beyond it.", ""]],
    ca_russian_wilderness: [[", with trailheads reached from Sawyers Bar, Etna and Callahan", ""], [" Getting to it involves the Music Creek Trail and later an unofficial path up the lake's outflow drainage.", ""]],
  },
  1069: {
    ca_siberia_creek_tower: [[", approached along the Siberia Creek Trail. It comes into sight after roughly three quarters of a mile of hiking.", ", above Siberia Creek."], [", and it stays largely hidden until you are well along the trail", ""], [" You can reach it by contouring beneath the southeast face and turning the corner, or by following the trail farther and dropping down a steep slope on a faint path across the creek.", ""]],
    ca_sport_boulder: [[" The approach goes down to the creek and across it.", ""]],
    ca_upper_buttresses: [[" Getting there is a committed hike of one to two hours, mostly uphill, on a route that turns rough and tricky after it leaves the main trail.", ""]],
  },
};
const skips = {
  1070: { ca_upper_gorge_2: "Both sources are sub-area pages; no page about the region itself." },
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
