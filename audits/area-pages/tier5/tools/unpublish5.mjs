// unpublish5.mjs: clear the tier-5 blurb (and approach) of crags the access sweep dropped after they went live.
import { patchRow } from "../../../../scripts/lib/supabase-env.mjs";
const rows = { ak_captain_kaboom_boulders: { blurb: null }, az_wild_wall: { blurb: null, approach: null }, az_mecca_area_northeast_face: { blurb: null } };
for (const [id, body] of Object.entries(rows)) {
  const out = await patchRow("areas", id, body);
  console.log(id, JSON.stringify(out).slice(0, 160));
}
