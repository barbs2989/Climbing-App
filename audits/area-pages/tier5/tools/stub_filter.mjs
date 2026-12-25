// stub_filter.mjs <batch> <out>: blurb-only copy of the entries whose row still holds the listed placeholder.
import fs from "fs";
import { fileURLToPath } from "url";
import { SUPABASE_URL, headers, anonKey } from "../../../../scripts/lib/supabase-env.mjs";
const [batch, out] = process.argv.slice(2);
const before = JSON.parse(fs.readFileSync(fileURLToPath(new URL("../stubs-before.json", import.meta.url)), "utf8"));
const b = JSON.parse(fs.readFileSync(batch, "utf8"));
const ids = Object.keys(b).filter((k) => !k.startsWith("_") && b[k].blurb && before[k]);
const keep = {};
if (ids.length) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/areas?select=id,blurb&id=in.(${ids.map(encodeURIComponent).join(",")})`, { headers: headers(anonKey()) });
  if (!r.ok) { console.error("read failed", r.status); process.exit(1); }
  for (const row of await r.json()) {
    if (row.blurb === before[row.id]) keep[row.id] = { _expect: b[row.id]._expect, blurb: b[row.id].blurb, review: b[row.id].review };
    else if (row.blurb !== b[row.id].blurb) console.log("left alone, text changed since listing:", row.id);
  }
}
fs.writeFileSync(out, JSON.stringify(keep, null, 1));
console.log("replacing", Object.keys(keep).length);
