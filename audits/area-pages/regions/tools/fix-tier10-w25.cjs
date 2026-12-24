// Tier 10-19 wave 25: r1047-r1055 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1047: {
    ny_morningside_park: [[", and broken glass, debris and sharp branches can turn up in the landings", ""]],
    ny_st_nicholas_park: [[" You can start straight from the sidewalk, standing on stone paving, so climbing here does not trample any grass.", ""]],
    nc_carrboro_university_lake_boulders: [["These Carrboro boulders are a small", "Carrboro/University Lake Boulders is a small"]],
    nc_section_5: [[" To reach the section, take the paved path to its far right end and go around the corner.", ""]],
  },
  1048: {
    nc_sentinel_buttress: [[" Across Moore's Wall as a whole, getting down can be an adventure, and convenient bolted rappel stations are not to be expected.", ""]],
    nc_upper_boulders_area_roped_climbs: [["This is the roped side of the Upper Boulders at Buffalo Creek Park in Lake Lure. The climbs are short, mix sport and trad, and usually make top ropes easy to set up.", "The roped climbs of the Upper Boulders are at Buffalo Creek Park in Lake Lure. They are short and mix sport and trad."], [" Getting there means an uphill hike on the park's loop trail and then the steep, rocky Upper Boulders Trail, about 1.4 miles to the first wall, passing boulders and a stream on the way.", ""]],
    on_bush_nookies_talus: [[", so you can be climbing moments after getting out of the car", ""], [", a short way down a faint, steep trail", ""]],
  },
  1049: {
    or_hills_creek_spires: [["Moss grows on the rock, so carry a wire brush.", "Moss grows on the rock."], [" The favored way to reach the upper anchors is to rappel in, and some, including those on The Arete and the west side of Main Street, take exposed, awkward moves to get to.", ""], [" and calls for bushwhacking", ""]],
    or_sleepy_hollow: [[" A hard-to-spot trail drops to the Oasis boulders first, where a pair of cairns shows the way on through the woods.", ""]],
    pa_otherlands: [[" Allow around 15 minutes for the walk in, which follows an old logging road for part of the way.", ""]],
    pa_state_game_lands_12_36: [["This is sandstone bouldering near Leroy", "State Game Lands 12 & 36 has sandstone bouldering near Leroy"], [" Walks in are fairly short, ranging from about 5 to 30 minutes.", ""], [" that can suit newer boulderers", ""]],
  },
  1053: { ut_wall_street_north: [[" and stands on a rock bench, reached by a short hike with a scramble", " and stands on a rock bench"], ["King's Hand and Point of Moab both take some walking and see less traffic", "King's Hand and Point of Moab see less traffic"]] },
  1055: {
    wa_bouldering_in_dishman: [["These boulders belong to Dishman, a climbing area", "Bouldering in Dishman covers the boulders of Dishman, a climbing area"]],
    wa_chimney_rocks: [["Watch for fractures and uneven patches in it.", "It has fractures and uneven patches."]],
    wa_cle_elum_river_valley: [[" A walk of about 15 minutes through trees and up cairned scree leads to it.", ""]],
  },
};
const skips = {
  1048: { on_cape_croker: "Access status unclear (climbing alliance lists it as unknown, with a no-climb section); second source is a magazine." },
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
