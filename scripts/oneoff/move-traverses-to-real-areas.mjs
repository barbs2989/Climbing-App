import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../lib/supabase-env.mjs";
const MOVES = { wa_ptarmigan_traverse: "wa_dome_peak", wa_ragged_ridge: "wa_mesahchie_peak", wa_inspiration_traverse: "wa_main_peak" };
const OLD = "wa_alpine_and_technical_traverses";
const k = requireServiceKey();
const g = async (p) => (await fetch(`${SUPABASE_URL}/rest/v1/${p}`, { headers: headers(k) })).json();
for (const [r, a] of Object.entries(MOVES)) {
  const [t] = await g(`areas?select=id,area_type&id=eq.${a}`); if (!t || !["peak","crag"].includes(t.area_type)) throw new Error("bad target "+a);
  const [row] = await g(`routes?select=id,area_id&id=eq.${r}`); if (row.area_id !== OLD && row.area_id !== a) throw new Error(r+" not in old area: "+row.area_id);
  if (row.area_id !== a) await patchRow("routes", r, { area_id: a });
  console.log("moved", r, "->", a);
}
for (const r of Object.keys(MOVES)) { const [x] = await g(`routes?select=id,area_id&id=eq.${r}`); console.log("verify", x.id, x.area_id); }
const left = await g(`routes?select=id&area_id=eq.${OLD}`); console.log("left in old:", left.length);
const sel = await g(`areas?select=id,name,route_count&id=in.(${[...Object.values(MOVES),OLD].join(",")})`); console.log(sel);
