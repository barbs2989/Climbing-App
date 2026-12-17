// Builds access-fixes.json for fix-access.mjs from contradictions.json: the reviewed rewrites,
// keyed by route id + field, with `from` taken verbatim from the live dump. Official fee status:
// the Region 6 day-use fee list + each trailhead's Forest Service page; NPS: no trailhead or
// parking fee on National Park land (the North Cascades fees page).
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const c = JSON.parse(fs.readFileSync(path.join(HERE, "contradictions.json")));
const NPS = (th) => `None to park at the ${th} trailhead, which is on National Park land. An overnight stay needs the park's backcountry permit.`;
const PASAYTEN = (th) => `None at the ${th} trailhead. Some other Pasayten trailheads, such as Andrews Creek, charge a $5 day fee or take a Northwest Forest Pass.`;
const ELDO_FEES = "No trailhead parking fee. An overnight stay needs the park's backcountry permit, which carries a per-person fee in the summer season.";
const TO = {
  "wa_mix_up_peak_east_face|passRequired": NPS("Cascade Pass"),
  "wa_mount_formidable_south_face|parking_pass": NPS("Cascade Pass"),
  "wa_austera_peak|passRequired": NPS("Eldorado Creek"),
  "wa_austera_peak|fees": ELDO_FEES,
  "wa_main_peak_tepeh_towers|passRequired": NPS("Eldorado Creek"),
  "wa_main_peak_tepeh_towers|fees": ELDO_FEES,
  "wa_luna_glacier|passRequired": NPS("Ross Dam"),
  "wa_sahale_mountain_r1|passRequired": NPS("Boston Basin"),
  "wa_southeast_face|passRequired": NPS("Boston Basin"),
  "wa_cloudy_peak_southwest_slopes|passRequired": "None at the Phelps Creek trailhead. The Trinity trailhead nearby charges a $5 day fee or takes a Northwest Forest Pass. Not needed for the Holden Village ferry approach.",
  "wa_cloudy_peak_southwest_slopes|fees": "No fee at the Phelps Creek trailhead; Trinity charges $5 a day or $30 a year. The wilderness permit is free; the Lady of the Lake ferry charges its own fare.",
  "wa_mount_maude_r1|parking_pass": "None at the Phelps Creek trailhead. The Trinity trailhead nearby charges a $5 day fee or takes a Northwest Forest Pass.",
  "wa_dot_mountain_scramble|parking_pass": PASAYTEN("Slate Pass"),
  "wa_osceola_peak_scramble|parking_pass": PASAYTEN("Slate Pass"),
  "wa_ptarmigan_peak_pasayten_scramble|parking_pass": PASAYTEN("Slate Pass"),
  "wa_big_craggy_peak_scramble|parking_pass": PASAYTEN("Copper Glance"),
  "wa_blizzard_peak_standard|parking_pass": PASAYTEN("Harts Pass"),
  "wa_lake_mountain_pasayten_scramble|parking_pass": PASAYTEN("Monument Creek"),
  "wa_lake_mountain_pasayten_scramble|fees": "No fee at the Monument Creek trailhead. The Robinson Creek trailhead charges $5 a day or $30 a year (Northwest Forest Pass or a day pass).",
  "wa_lichtenberg_mountain_se_route|fees": "No fee at the Smithbrook trailhead.",
  "wa_lichtenberg_mountain_west_face_west_rib|passRequired": "None; the Smithbrook trailhead is not a fee site.",
  "wa_mount_skokomish_standard|parking_pass": "None at the Putvin trailhead. Starting from Staircase instead needs the Olympic National Park entrance fee or an interagency pass.",
};
const out = [];
for (const [k, to] of Object.entries(TO)) {
  const [id, field] = k.split("|");
  const hit = c.find((o) => o.id === id && o.field === field);
  if (!hit) throw new Error(`no contradiction row for ${k}`);
  out.push({ id, field, from: hit.access, to });
}
fs.writeFileSync(path.join(HERE, "access-fixes.json"), JSON.stringify(out, null, 1));
console.log(out.length, "fixes");
