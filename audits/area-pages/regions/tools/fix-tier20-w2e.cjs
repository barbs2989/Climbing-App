// Tier 20-49 wave 2e: precheck copy-run rewords for r483-r500. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  483: {
    wy_aspen_glade: [
      ["Aspen Glade is the left half of the Gun Street escarpment at Wild Iris, near Lander, Wyoming.", "At Wild Iris, near Lander, Wyoming, Aspen Glade forms the left part of the Gun Street escarpment."],
      ["The cliff splits into three sections: The Aspen Glade main wall, Gun Street Wall and Cowboy King Wall, and Mock 10 Wall is also part of it.", "Its sections are Gun Street Wall, Cowboy King Wall and The Aspen Glade main wall, and Mock 10 Wall is also part of it."],
      ["Climbing here is generally workable from mid-June to mid-October, depending on the year.", "The season usually runs from about the middle of June to the middle of October, varying by year."],
    ],
    wy_rawlins_area: [["Rawlins Area spreads climbing around the small town of Rawlins, Wyoming,", "Rawlins Area covers crags near Rawlins, Wyoming,"]],
  },
  484: {
    az_linda_vista: [["on the northwest side of the Santa Catalina Mountains in southern Arizona.", "at the northwest corner of the Santa Catalinas in southern Arizona."]],
  },
  485: {
    ca_buck_s_bar_dome: [["Routes can be lowered off or walked off.", "Most routes end with a lower-off or a walk down."]],
    ca_cottage_domes: [["in the Tuolumne Meadows area of Yosemite National Park,", "near Tuolumne Meadows in Yosemite,"]],
  },
  488: {
    mt_lower_pipestone_forest: [["between Whitehall and Butte, on the east slope of the Continental Divide", "east of the Continental Divide, in the country between Butte and Whitehall"]],
  },
  489: {
    nv_west_shoulder_of_kraft_mountain: [["The West Shoulder of Kraft Mountain is a wide, scattered zone of cliff tiers in Calico Basin at Red Rocks, in southern Nevada.", "Cliff tiers are scattered widely across Kraft Mountain's west shoulder, in Calico Basin at Red Rocks in southern Nevada."]],
  },
  499: {
    sd_moonlight_ridge: [["The ridge is split into three sections: The Galaxy, Thin Fin and The Point.", "Its three sections are Thin Fin, The Galaxy and The Point."]],
    wa_lava_point: [["Lava Wall in mid to late afternoon. In low-snow years it can open as early as February.", "Lava Wall later in the afternoon. When snow is light, the season can start in February."]],
  },
  500: {
    wv_southern_pillar: [["and some of the shorter routes are shaded by trees all day.", "and trees keep some shorter routes in shade all day."]],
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
