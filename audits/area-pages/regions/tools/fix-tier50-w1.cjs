// Tier 50-99, wave 1 (r250-r273): rewordings of the precheck's 8-word runs, plus one inference cut, 2026-12-09.
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..");
const fixes = {
  "batch-r253.json": { ma_other_walls_and_crags: [["within the Hammond Pond area, west-southwest of Boston near the Chestnut Hill shopping center in eastern Massachusetts.", "within the Hammond Pond area in eastern Massachusetts, a short drive west-southwest of Boston beside the Chestnut Hill shops."]] },
  "batch-r256.json": {
    ny_silver_lake: [["Spring and fall are the best times to visit.", "Spring and fall are the preferred seasons."]],
    az_la_milagrosa_canyon: [["at the foot of the Santa Catalina Mountains on the northeast edge of Tucson,", "on Tucson's northeast edge, below the Santa Catalina Mountains,"]],
  },
  "batch-r258.json": { nt_cameron_falls_hidden_lake_territorial_park: [["It is also the first trad-oriented crag in the area,", "It was also the area's first crag aimed at trad,"]] },
  "batch-r260.json": {
    co_avalon: [["the First Tier closest to the creek,", "the First Tier, nearest the creek,"], [", which can make it a comfortable choice on warmer days.", "."]],
    tn_big_south_fork: [["into Kentucky, within the Big South Fork National River and Recreation Area.", "into Kentucky, protected as a national river and recreation area."], ["much of the rock is too loose, soft or blank to climb,", "a large share of the rock is too loose, too soft or too blank for climbing,"]],
  },
  "batch-r264.json": { nv_comedy_crags: [["climbs on all but the hottest days of the year.", "climbs except on the very hottest days."]] },
  "batch-r266.json": { co_book_the: [["The Pages Wall Area and J-Crack Slab Area hold the most climbs,", "J-Crack Slab Area and the Pages Wall Area hold the most climbs,"]] },
  "batch-r267.json": { ar_bigfoot_hollow: [["the rock quality is at times great and at times a bit off.", "the rock ranges from great to somewhat poor."]] },
  "batch-r268.json": {
    ca_fresno_dome: [["Sport climbing is found on Zippity-Do-Dah Buttress and Panorama Wall.", "Panorama Wall and Zippity-Do-Dah Buttress hold the sport lines."]],
    ca_i_glacier_point_apron: [["a massive granite slab at the east end of Yosemite Valley, rising above Happy Isles", "a huge granite slab toward the eastern end of Yosemite Valley, climbing from above Happy Isles"]],
  },
  "batch-r269.json": { wa_bob_s_area: [["on Mount Washington at Exit 38, off the I-90 corridor east of Seattle,", "on Mount Washington, by Exit 38 of I-90 east of Seattle,"]] },
  "batch-r270.json": {
    wy_fossil_hill: [["but can get hot in the middle of the day.", "but midday can be hot."]],
    ak_weiner_lake_routes: [["on the Wookie Wall in the Blue Hole of the South Talkeetna Range.", "on the Wookie Wall, in the South Talkeetna Range's Blue Hole."], ["and the Left Cave gets sun most of the day.", "and the Left Cave sees sun for much of the day."]],
    az_twin_butte: [["lies on the southern edge of Sedona near the Chapel of the Holy Cross,", "lies by the Chapel of the Holy Cross, on Sedona's southern edge,"], ["with The Planetarium, The Cemetery and The Beach Areas;", "with The Beach Areas, The Cemetery and The Planetarium;"], ["around The Church Spires, The Church and Religion Walls and the Trundler's Club Buttress.", "around the Trundler's Club Buttress, The Church Spires, and The Church and Religion Walls."]],
    bc_downhill_sectors_the_tiers: [["west of the hairpin at the bottom of Cypress Bowl Road.", "west of the hairpin bend low on Cypress Bowl Road."]],
  },
  "batch-r271.json": {
    co_greyrock: [["The Southeast Face is a slabby wall laced with cracks and reaches about 500 feet.", "The Southeast Face, about 500 feet tall, is slab crossed by many cracks."]],
    nv_icebox_canyon: [["cut into the west face of the Spring Mountains in Red Rock Canyon", "on the Spring Mountains' west side, in Red Rock Canyon"]],
  },
  "batch-r272.json": { ri_narragansett: [["spread along Route 1 South, mostly between Narragansett Town Beach and Scarborough State Beach.", "spread down the shore between Narragansett Town Beach and Scarborough State Beach, along Route 1 South."]] },
  "batch-r273.json": { ak_denali_national_park: [["and is home to the tallest mountain in North America.", "and contains North America's highest peak."]] },
};
for (const [f, ids] of Object.entries(fixes)) {
  const p = path.join(D, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, reps] of Object.entries(ids)) for (const [a, c] of reps) {
    if (!b[id].blurb.includes(a)) throw new Error(`${f} ${id}: not found: ${a}`);
    b[id].blurb = b[id].blurb.replace(a, c);
  }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
console.log("fixed");
