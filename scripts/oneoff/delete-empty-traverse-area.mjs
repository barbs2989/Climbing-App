import { SUPABASE_URL, requireServiceKey, headers } from "../lib/supabase-env.mjs";
const k = requireServiceKey(); const id = "wa_alpine_and_technical_traverses";
const g = async (p) => (await fetch(`${SUPABASE_URL}/rest/v1/${p}`, { headers: headers(k) })).json();
const kids = await g(`areas?select=id&parent_id=eq.${id}`), rs = await g(`routes?select=id&area_id=eq.${id}`);
if (kids.length || rs.length) throw new Error("not empty");
const res = await fetch(`${SUPABASE_URL}/rest/v1/areas?id=eq.${id}`, { method: "DELETE", headers: headers(k, { Prefer: "return=representation" }) });
console.log(res.status, (await res.text()).slice(0, 300));
console.log("after:", await g(`areas?select=id&id=eq.${id}`));
