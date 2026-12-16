// Read-only: the live timing of the routes the 2026-10-28 route-time audit held for the owner.
import { SUPABASE_URL, requireServiceKey, headers } from "../lib/supabase-env.mjs";
const key = requireServiceKey();
const q = async (filter) => (await fetch(`${SUPABASE_URL}/rest/v1/routes?${filter}&select=id,name,area_id,discipline,dist_km,gain_ft,timing`, { headers: headers(key) })).json();
for (const f of ["id=eq.wa_mount_washington_olympic_standard", "id=eq.wa_liberty_crack", "id=like.wa_mount_blum*", "id=like.wa_nooksack_tower*", "id=eq.wa_mount_stuart_west_ridge", "id=eq.wa_whitehorse_mountain_nw_shoulder"]) {
  const t0 = Date.now(); const rows = await q(f);
  console.log(`# ${f} (${Date.now() - t0} ms)`);
  for (const r of rows) console.log(JSON.stringify(r));
}
