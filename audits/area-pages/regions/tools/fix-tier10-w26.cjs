// Tier 10-19 wave 26: r1056-r1061 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1056: { wa_power_struggle_cluster: [[" Getting to it means crossing talus on a faint trail.", ""]] },
  1057: {
    wa_tatoosh_range: [[" Winter parties need to weigh avalanche danger and cliffs.", ""]],
    wa_working_class_wall: [["The routes are short enough for a 60 meter rope, and every one falls", "Every route falls"], ["is a real hazard here, so helmets are important, and snakes", "is a hazard here, and snakes"]],
    wv_axe_head_area: [[" The walk in is simple once you know the way, and hikers pass through on the same trail.", ""]],
  },
  1058: {
    wi_lime_kiln_park: [[", and hauling pads back up takes more effort than getting down", ""]],
    wi_southwest_bluff_sauk_hill: [[", and moving between sectors is rough going, with thorny woods and brushy talus to push through", ""], [", about 10 to 15 minutes uphill on foot,", ","]],
    wy_absaroka_range: [["Some of the climbing areas are on better stone.", "Other climbing areas have different stone."], [" In the mountains, roads usually open by early June, high trails tend to clear by early July, and snow returns around early September.", ""]],
  },
  1059: {
    wy_aqueduct_the: [["A climbers' path leads up through trees to the Global Warming boulder, and the Iceberg and Nautilus blocks are reached by heading back uphill from there.", "Global Warming, Iceberg and Nautilus are among its blocks."]],
    wy_baptiste_lake: [["Getting in is a long multi-day effort, either over Hailey Pass from Big Sandy or from Dickinson Park on the east side.", "It is remote enough that getting in takes more than a day."]],
    wy_klettergarten: [[" Cairns guide the short walk across bare slabs, and the Quarterpipe is the first boulder reached.", ""]],
    wy_lizard_rocks_honzel_and_grettel: [[" The walk in takes about fifteen minutes.", ""]],
    wy_pathfinder_marina: [[" Two principal cliffs are reached by an uphill hike of roughly fifteen minutes.", ""], [", and some of its anchors are poorly built and due for replacement", ""]],
    wy_sellers_mountain: [[" Getting down from its summit takes some route finding.", ""]],
  },
  1060: {
    yt_chunder_canyon: [[" The approach up the gully is steep, with dirty pitches that feel alpine, and cell coverage is very patchy.", ""]],
    ak_17_mile: [[" Walking in takes about fifteen minutes and crosses a boulder field, where loose rock and moss call for care.", ""], [", and the trail remains rough", ""]],
  },
  1061: {
    ak_fairangel_walls: [[" Getting there involves crossing the river and then an uphill hike of around twenty minutes.", ""]],
    ak_pipeline_area: [[", with anchors built from your own rack and descents made on foot", ""], [" The walk through brush and tundra is brief.", ""]],
    ar_shingles_area: [[" A muddy path climbs from the main ranch road to a zip line, which marks the location.", ""]],
    ar_the_cemetery: [["Lust Wall comes a few minutes before it. Wrath Wall, at the far right end, is the first one reached on a walk of under five minutes.", "Lust Wall and Wrath Wall are the others."]],
  },
};
const skips = {
  1058: { wi_twin_valley_north: "Sources are two sub-area pages and the parent; no page about the region itself." },
  1060: { yt_kluane_national_park: "Both sources are sub-area pages; no page about the region itself.", ak_amalga_harbor: "Second source is a personal blog." },
  1061: { ab_expressions_wall: "Second source is a magazine." },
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
