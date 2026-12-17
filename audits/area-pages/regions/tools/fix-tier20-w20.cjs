// Tier 20-49 wave 20: r663-r671 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  663: { pa_45_area: [["with plenty at V0 to V2", "with many at V0 to V2"]] },
  664: {
    qc_b_lac_castor: [["alongside many trad lines", "alongside some trad lines"]],
    qc_mont_king: [["and a solid group from V6 to V8.", "and a group from V6 to V8."]],
  },
  665: {
    sd_low_side: [
      ["Bone Collector's sandstone is decent quality, though it can be fragile and grainy.", "Bone Collector's sandstone can be fragile and grainy."],
      [" Moving between problems can be awkward until you know the layout.", ""],
    ],
    sd_photographers_peak_area: [["Each route has a fixed rappel, which often needs double ropes. Routes wrap around Photographer's Peak, so the approach depends on which line you choose.", "Each route has a fixed rappel, and the routes wrap around Photographer's Peak."]],
    ut_bear_hollow: [[" Helmets are recommended.", ""]],
  },
  666: {
    ut_millcreek_canyon: [[" Hikers, bikers and skiers make up most of the canyon's visitors, and climbers are usually scarce.", ""]],
    ut_moosehorn: [
      ["Trad and sport both have a home here,", "Trad and sport are both here,"],
      ["and a fair number at 5.9 and 5.11.", "and many at 5.9 and 5.11."],
      ["The Uinta range as a whole has grown into a popular sport-climbing destination, and its high elevation makes it a place to climb when the valleys are hot.", "The Uinta range's high elevation keeps it climbable when the valleys are hot."],
    ],
    ut_serenity: [["American Fork Canyon as a whole is known for steep, pocket-filled limestone,", "American Fork Canyon as a whole has steep, pocketed limestone,"]],
  },
  667: { va_drop_area_horseshoe_area: [["with plenty of variations and link-ups.", "with many variations and link-ups."]] },
  668: {
    wa_clamshell: [["including some enjoyable cracks,", "including some cracks,"]],
    wv_long_mountain: [["and it has an adventurous feel, with loose rock in places.", "and there is loose rock in places."]],
    wy_shell_canyon: [["some popular for decades and others only recently active.", "some climbed for decades and others only recently."]],
  },
  669: {
    az_higher_solitude: [["so fall, winter and spring are the comfortable seasons.", "so fall, winter and spring are the main seasons."]],
    az_raptor_ridge: [
      ["so it stays cool while the rest of The Refuge heats up; its long trad lines are best saved for the warmer months.", "so it stays cool while the rest of The Refuge heats up, and it is climbed in the warmer months."],
      ["that pick up good afternoon sun.", "that get afternoon sun."],
    ],
    bc_mt_macdonald: [["The rock is solid with plenty of cracks,", "The rock is solid and has many cracks,"]],
  },
  670: { bc_western_chilliwack_range: [["and the granite routes there are short but airy, with a strongly alpine feel.", "and the granite routes there are short and exposed."]] },
  671: {
    ca_granite_basin: [[" The stone is high-quality granite.", ""]],
    ca_indian_wells_canyon: [
      ["with solid rock and a large number of easy to moderate routes,", "with solid rock and many easy to moderate routes,"],
      ["Its low elevation makes summer a poor time to climb.", "Its low elevation makes summer hot."],
    ],
  },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
