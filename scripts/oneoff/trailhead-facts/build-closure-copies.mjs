// Two routes start at a closed trailhead that their siblings on the SAME trailhead already warn
// about, but carry no closure themselves. Copies the sibling's access.closures (our own text,
// already live) for fix-access.mjs. Closure confirmed on the official page fetched in research
// (b04 t147 Watson Lakes: road washout; b02 t065 Mowich Lake: no access via SR 165).
// Usage: node build-closure-copies.mjs <dump.json>  -> closure-copies.json
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const d = new Map(JSON.parse(fs.readFileSync(process.argv[2])).map((r) => [r.id, r]));
const PAIRS = [["wa_bacon_peak_diobsud", "wa_mount_watson_scramble"], ["wa_mount_rainier_north_mowich_icefall", "wa_mount_rainier_mowich_face"]];
const out = PAIRS.map(([id, donor]) => {
  const to = d.get(donor)?.access?.closures;
  if (!to) throw new Error(`donor ${donor} has no closures`);
  if (d.get(id).approach_logistics?.trailhead !== d.get(donor).approach_logistics?.trailhead) throw new Error(`${id} and ${donor} name different trailheads`);
  return { id, field: "closures", from: d.get(id).access?.closures ?? null, to };
});
fs.writeFileSync(path.join(HERE, "closure-copies.json"), JSON.stringify(out, null, 1));
console.log(out.length, "copies");
