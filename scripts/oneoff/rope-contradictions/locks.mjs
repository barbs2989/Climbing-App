// Read-only: which (route, field) pairs the research ledger has LOCKED, for the ids in a JSON list.
// Usage: node scripts/oneoff/rope-contradictions/locks.mjs <ids.json>   (prints {id: {field: level}})
import fs from "fs";
import { SUPABASE_URL, headers, requireServiceKey } from "../../lib/supabase-env.mjs";
const ids = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const out = {};
for (let i = 0; i < ids.length; i += 40) {
  const list = ids.slice(i, i + 40).map((v) => `"${v}"`).join(",");
  const res = await fetch(`${SUPABASE_URL}/rest/v1/route_field_evidence?select=route_id,field,level&level=like.locked*&route_id=in.(${encodeURIComponent(list)})&limit=1000`, { headers: headers(requireServiceKey()), signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`ledger read ${res.status} ${(await res.text()).slice(0, 200)}`);
  const rows = await res.json();
  if (rows.length >= 1000) throw new Error("a ledger page came back full; lower the chunk size");
  for (const r of rows) (out[r.route_id] ||= {})[r.field] = r.level;
  await new Promise((r) => setTimeout(r, 250));
}
console.log(JSON.stringify(out, null, 1));
