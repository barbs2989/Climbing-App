// Reads {id, access, approach_logistics} for every route in groups.json (service key, 50 ids a
// request, paced) and writes the array to argv[2]. Read-only.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { SUPABASE_URL, headers, requireServiceKey } from "../../lib/supabase-env.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ids = JSON.parse(fs.readFileSync(path.join(HERE, "groups.json"))).flatMap((g) => g.routes);
const key = requireServiceKey();
const out = [];
for (let i = 0; i < ids.length; i += 50) {
  const q = `${SUPABASE_URL}/rest/v1/routes?select=id,access,approach_logistics&id=in.(${ids.slice(i, i + 50).map(encodeURIComponent).join(",")})`;
  const t0 = Date.now();
  const r = await fetch(q, { headers: headers(key) });
  if (!r.ok) throw new Error(`read ${r.status} ${(await r.text()).slice(0, 200)}`);
  out.push(...(await r.json()));
  if (Date.now() - t0 > 10000) { console.error("slow read; stopping"); process.exit(2); }
  await new Promise((s) => setTimeout(s, 500));
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log(`${out.length} of ${ids.length} rows`);
