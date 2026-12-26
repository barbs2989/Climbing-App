#!/usr/bin/env node
// The 11 routes whose description states one pitch count and whose Pitches figure states another, left by
// audit:prose-length's third pass with one source each (audits/prose-length/2026-12-25/: in.json, out-1.json,
// out-2.json, DECISIONS.md). Owner, 2026-12-25: "do the 11 pitch counts". Decided as #4816 decided the same
// kind: where a route page's header count and its own pitch-by-pitch list disagree, the list is the count.
// 8 figures follow the list, 1 sentence follows the figure, 2 routes were right already. --apply writes.
import fs from "node:fs";
import { runDataJob } from "../lib/data-job.mjs";
const area = new Map(JSON.parse(fs.readFileSync("audits/prose-length/2026-12-25/in.json", "utf8")).map((x) => [x.id, x.area_id]));
const count = (id, was, now, more) => ({ id, expect: { area_id: area.get(id), pitches: was }, set: { pitches: now, ...more } });
const IV = "On the right flank of the South Summit Wall, this imposing four-pitch line follows a dihedral that crosses overhangs and diorite bands. Pitch two (5.10a) is the crux, where the crack pinches out and a rightward traverse reaches a corner without a crack. The upper pitches are airy, with a hanging belay and loose rock near the top.";
await runDataJob({ job: "pitch-counts-11", plan: [
  count("az_waterfall_area_hannah_barbeara_meets_charlie_brown_s_christmas", 3, 2),
  count("ca_west_face_14_things_shouldn_t_be_so_hard", 6, 5),
  count("on_shotgun_riverside_mid_life_wasted_bolting", 4, 3),
  count("qc_d_en_vin_enchainement_c_t_coderre_linkup", 8, 7),
  { id: "qc_main_wall_3_la_chemin_e_open_project", expect: { area_id: area.get("qc_main_wall_3_la_chemin_e_open_project"), pitches: 4, length_m: 168 }, set: { pitches: 2, length_m: 60 } },
  count("yt_the_classroom_f_s_l_french_2nd_language", 3, 2),
  count("yt_the_classroom_mathematics", 3, 2),
  count("yt_the_classroom_physics", 3, 2),
  { id: "ut_inner_vision", expect: { area_id: area.get("ut_inner_vision"), pitches: 3, overview: IV },
    set: { overview: IV.replace("four-pitch", "three-pitch").replace("The upper pitches are airy", "Higher up it is airy") } },
] });
