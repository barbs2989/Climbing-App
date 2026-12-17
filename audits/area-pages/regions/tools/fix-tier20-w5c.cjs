// Tier 20-49 wave 5c: r531-r533 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  531: {
    ca_juniper_flats_area: [
      ["trad is a solid share,", "trad makes up much of the rest,"],
      ["where climbing is possible all year and autumn through spring suits it best.", "where climbing is possible all year and autumn through spring is the main season."],
    ],
    ca_shuteye_creek_area: [
      ["though fully bolted lines and good cragging are on offer too.", "though there are also fully bolted lines."],
      ["with walls facing many directions so sun or shade is available.", "with walls facing many directions."],
    ],
  },
  532: {
    co_hillside_drive_in_san_juan_national_forest: [["Grindstone Crag sits near 9,900 feet in a lush alpine setting,", "Grindstone Crag sits near 9,900 feet,"]],
    co_north_gateway_rock: [["and is bathed in afternoon sun.", "and gets afternoon sun."]],
  },
  533: {
    co_upper_pine_creek: [
      ["with a solid number at V4. The Brood offers a variety of styles across its erratics.", "and many at V4. The Brood's erratics have a variety of styles."],
    ],
    ky_hole_in_the_wall: [
      ["in the Red River Gorge, Kentucky, within the Bald Rock Recreational Preserve.", "in the Red River Gorge, Kentucky."],
      ["in summer, which keeps climbing going year-round, while the north-facing routes are shaded and work well except on cold days.", "in summer, so they can be climbed year-round, while the north-facing routes stay shaded."],
      ["with 5.11 the heart of it.", "with most at 5.11."],
    ],
    me_katahdin: [
      ["Katahdin is the big peak of Baxter State Park, north of Millinocket, Maine, and the climbing here feels wild and alpine.", "Katahdin is a peak north of Millinocket, Maine."],
      ["from shorter, friendlier ice routes to hard alpine lines,", "from shorter, easier ice routes to hard alpine lines,"],
    ],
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
