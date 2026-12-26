// Read-only: fails when a plan edits a field the research ledger has locked.
//   node scripts/oneoff/rope-contradictions/plan-locks.mjs <plan.json>
import fs from "node:fs";
import { SUPABASE_URL, headers, requireServiceKey } from "../../lib/supabase-env.mjs";
const plan = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
let bad = 0;
for (let i = 0; i < plan.length; i += 40) {
  const part = plan.slice(i, i + 40);
  const list = part.map((p) => `"${p.id}"`).join(",");
  const res = await fetch(`${SUPABASE_URL}/rest/v1/route_field_evidence?select=route_id,field,level&level=like.locked*&route_id=in.(${encodeURIComponent(list)})&limit=1000`, { headers: headers(requireServiceKey()), signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`ledger read ${res.status}`);
  const rows = await res.json();
  if (rows.length >= 1000) throw new Error("ledger page full");
  for (const p of part) for (const e of p.edits) if (rows.some((r) => r.route_id === p.id && r.field === e.field)) { bad++; console.log(`LOCKED ${p.id}.${e.field}`); }
}
console.log(bad ? `${bad} locked field(s) in the plan` : "no locked field in the plan");
process.exitCode = bad ? 1 : 0;
