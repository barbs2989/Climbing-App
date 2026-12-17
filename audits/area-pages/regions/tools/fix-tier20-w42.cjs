// Tier 20-49 wave 42: r864-r875 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  864: {
    ca_iron_man_area: [["that has a popular traverse on its south-facing side,", "that has a traverse on its south-facing side,"]],
    ca_kimball_canyon: [
      ["stay shaded most of the day, which helps on hot days.", "stay shaded most of the day."],
      ["The canyon is remote and the hike in is strenuous, taking an hour or more.", "The hike in is strenuous and takes an hour or more."],
    ],
    ca_legoland: [["Lower Kid Power Tower has very good rock quality, while Miniland holds six short routes on grainier rock that is not as good as the rest of Legoland.", "Miniland holds six short routes on grainier rock than the rest of Legoland."]],
    ca_lucerne_limestone: [
      ["The rock is limestone, an oddity for Southern California, with feldspar bands,", "The rock is limestone, with feldspar bands,"],
      ["which makes it one of the warmer spots around Barstow and Victorville, so cold days suit it best.", "so it stays warm in the cooler months; winter is the main season."],
    ],
  },
  866: {
    ca_slickrock_bouldering_area: [
      ["so fall and winter are the better seasons. A sunny winter day works well here.", "so fall and winter are the main seasons."],
    ],
    ca_tanglewood_slabs_area: [
      ["on granite of decent quality.", "on granite."],
      ["with easy lines between 5.2 and 5.6, a good place for beginners to learn placing protection, and it is climbed", "with easy lines between 5.2 and 5.6, and it is climbed"],
    ],
  },
  868: { co_grenadiers_the: [["On Arrow Peak the quartzite slabs are pleasant when dry and treacherous when wet, and the peak is remote, with no maintained trails.", "On Arrow Peak the quartzite slabs turn slick when wet, and no maintained trails reach the peak."]] },
  869: { co_noddle_heads: [
    ["plenty of cracks", "many cracks"],
    ["About half of our climbs are around 5.10,", "About half of the climbs are around 5.10,"],
    [" The area has seen little development so far.", ""],
  ] },
  871: { id_checkered_demon_2: [["The formation has the highest share of sport routes in the park, alongside a number of moderate trad and sport climbs, and routes run roughly 40 to 100 feet.", "Many of the trad and sport climbs are moderate, and routes run roughly 40 to 100 feet."]] },
  874: { nv_wild_granites_the: [["and classic lines of five to ten pitches.", "and lines of five to ten pitches."]] },
  875: { nh_high_camp_crags: [["Summer suits the cliff best, because it stays cooler than the lowlands and often catches a breeze.", "Summer is the main season at the cliff, which stays cooler than the lowlands and often catches a breeze."]] },
};
const skips = {
  864: { ca_love_nest_area: "Second source is a neighbouring area page, not this region." },
  865: {
    ca_middle_bliss: "Second source is the parent Bliss page only.",
    ca_north_gorge: "No page about the region itself; sources are the parent and two sub-area pages.",
    ca_potato_patch: "Second source is the parent Clark Canyon page only.",
  },
  866: { ca_shooting_gallery: "Second source is the parent Trinity Aretes page only." },
  870: { co_skull_rock_area: "No page about the region itself; both sources are sub-area pages." },
};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { if (!b[id]) throw new Error(`${n}: no ${id}`); delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
