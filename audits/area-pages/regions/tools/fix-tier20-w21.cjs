// Tier 20-49 wave 21: r672-r680 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  672: { ca_savannah_area: [["the colder months are the recommended time there.", "the colder months are the main season there."]] },
  673: {
    ca_south_area: [
      ["Sport routes lead, with many trad and a few top ropes, in grades from 5.7 to 5.11 and a good spread through the middle.", "Sport routes lead, with some trad and a few top ropes, in grades from 5.7 to 5.11 spread through the middle."],
      ["and its walls are mostly slabs that reward careful technique.", "and its walls are mostly slabs."],
    ],
    ca_south_astro_dome: [["with a small rack needed because the bolts are spaced well apart.", "and the bolts are spaced well apart."]],
  },
  674: {
    ca_wawona: [["which makes fall and winter the better seasons there.", "so fall and winter are its main seasons."]],
    ca_whizz_domes: [["around Tuolumne Meadows, and part of the Sierra Nevada's Ritter Range.", "around Tuolumne Meadows."]],
    co_east_draw: [["The band mixes some loose rock with standout problems, and it gets plenty of sun, which makes it a winter spot.", "The band has some loose rock and gets a lot of sun, so it is climbed in winter."]],
  },
  675: {
    ct_granite_road_area: [["with a smaller number stretching up to around V4, so it suits climbers building up through the lower grades.", "with a smaller number stretching up to around V4."]],
    ga_beam_me_up_scotty_area: [["and the climbing there is technical, rewarding balance and careful footwork,", "and the climbing there is technical, relying on balance and footwork,"]],
  },
  676: {
    id_selkirk_crest_the: [["The Selkirk Crest is a remote granite range", "The Selkirk Crest is a granite range"]],
    md_alberton: [["so summer days can be hot and humid, and the river has a place to cool off afterward.", "so summer days can be hot and humid."]],
    ma_quarry_road_bellevue_pond_at_middlesex_fells: [["fall and winter are the better seasons there, and summer brings plenty of insects.", "fall and winter are the main seasons there, and summer brings many insects."]],
  },
  677: { mn_banning_state_park_bouldering: [["Late summer and fall suit it best, once biting insects and poison ivy ease off.", "Late summer and fall are the main seasons."]] },
  679: {
    ny_welcome_boulders: [[" The cluster has enough problems to keep a climber busy for several days.", ""]],
    ok_hunting_horse_hill: [["with plenty of hand cracks.", "with many hand cracks."]],
  },
  680: { ut_farmington_canyon: [["though a few good climbs exist and some spots are still being developed.", "and some spots are still being developed."]] },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
