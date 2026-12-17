// Tier 20-49 wave 12: r606-r608, r612-r614 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  607: {
    ut_bell_s_canyon: [["and Middle Bell Tower carries a shield of high-quality granite.", "and Middle Bell Tower has a shield of solid granite."]],
  },
  608: {
    wa_icicle_buttress_boulders: [["though a couple are much less intimidating.", "though a couple are lower."]],
  },
  612: {
    ca_jbmf_boulders: [
      ["are a popular bouldering group in Hidden Valley,", "are a bouldering group in Hidden Valley,"],
      ["from V-easy up to V5, so beginners and intermediates both find plenty.", "from V-easy up to V5."],
      ["and a west face of fun off-vertical problems.", "and a west face of off-vertical problems."],
    ],
    ca_mad_max_area: [["mostly on a steep south face that stays cool on hot days under tree shade.", "mostly on a steep south face shaded by trees."]],
  },
  613: {
    ca_rest_stop_cliffs: [["Many routes have anchors on top, which makes top-roping easy.", "Many routes have anchors on top."]],
    ca_shaver_lake_bouldering: [
      ["The rock is high quality, coarse granite.", "The rock is coarse granite."],
      [" Camp 72 has good boulders for warming up.", ""],
    ],
    ca_south_park_2: [["Winter is the best time to climb, since many routes face south and the area has decent wind protection; some formations get morning shade, so summer days can work with an early start.", "Many routes face south, winter is the main season, and some formations get morning shade."]],
  },
  614: {
    co_sedalia_crack_bouldering: [[" The area suits a half-day session to practise jamming.", ""]],
    co_sleeping_beauty: [["isolated from the rest with a remote feel.", "set apart from the rest."]],
  },
};
const skips = { 606: { or_widgi_creek: "Second source is a news story; only one real page." } };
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
