// Tier 10-19 wave 34: r1092-r1094 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1092: {
    wa_chilliwack_range: [["Reaching the peaks takes very hard backpacking and cross-country travel, and glaciers, snow and loose ground are part of many outings.", "Glaciers, snow and loose ground are part of many outings."]],
    wa_eight_mile_buttresses: [[" The trail to the middle buttress is steep and takes roughly half an hour to forty-five minutes. That middle section faces", " The middle buttress faces"]],
    wa_europa: [[", so cool days in spring and fall suit it best", ""], [" Reaching it means a hike of about twenty to thirty minutes up a switchbacking trail.", ""]],
  },
  1093: {
    wa_north_west_face: [[" Getting to it involves scrambling from a talus gully onto ledges partway up, and coming down can mean a walk-off or several rappels.", ""], [" and is reached by way of the gully along its base", ""]],
    wa_the_burnout: [[", and a little gear is needed on the odd line", ""], [" and is the first section reached on the trail", ""], [" The approach takes around 45 minutes, on foot or by bike.", ""]],
  },
  1094: {
    wa_windy_point: [[" The walk up by the Frog Pond trail takes a little over ten minutes.", ""]],
    wv_lost_cave_boulders: [[" and are reached by long, steep trails", ""]],
    wi_3_south_side: [[", and because no official trail follows the top of the cliff there, it sees less bustle than some other cliffs in the park", ""]],
  },
};
const skips = {
  1094: { wv_roadside: "Second source is the parent page only." },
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
