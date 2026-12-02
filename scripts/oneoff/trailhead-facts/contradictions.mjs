// Which routes' ACCESS & REGULATIONS pass text disagrees with the researched trailheadPass?
// Offline: reads groups.json + batches/*.out.json and a route dump (JSON array of
// {id, access, approach_logistics}) given as argv[2]. Writes contradictions.json.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const rows = JSON.parse(fs.readFileSync(process.argv[2]));
const PASS_RE = /northwest forest pass|nw forest pass|discover pass|recreation pass|interagency|\$\d+|day[- ]use fee|day pass|parking fee|entrance fee|vehicle pass|sno-?park/i;
const NONE_RE = /\b(no (fee|pass|parking (fee|pass))|not required|none required|free parking|no charge|none\b)/i;
const out = [];
for (const r of rows) {
  const al = r.approach_logistics || {}, ac = r.access || {};
  const tp = al.trailheadPass;
  if (!tp) continue;
  const fields = ["parking_pass", "passRequired", "fees"].filter((k) => typeof ac[k] === "string" && ac[k].trim());
  const saysNone = /^none$/i.test(tp);
  for (const k of fields) {
    const v = ac[k];
    let clash = null;
    if (saysNone && PASS_RE.test(v) && !NONE_RE.test(v.split(/[.;]/)[0])) clash = "card says None, access asks for a pass";
    else if (!saysNone && /northwest forest pass|day fee/i.test(tp) && NONE_RE.test(v) && !PASS_RE.test(v)) clash = "card names a pass, access says none";
    else if (!saysNone && /discover pass/i.test(tp) && /northwest forest pass/i.test(v) && !/discover/i.test(v)) clash = "card Discover Pass, access NW Forest Pass";
    else if (!saysNone && /northwest forest pass/i.test(tp) && /discover pass/i.test(v) && !/northwest forest/i.test(v)) clash = "card NW Forest Pass, access Discover Pass";
    else if (/^park entrance fee$/i.test(tp) && /northwest forest pass/i.test(v) && !/not (a |the )?northwest|doesn.t apply|does not apply/i.test(v)) clash = "card park fee, access NW Forest Pass";
    if (clash) out.push({ id: r.id, trailhead: al.trailhead, card: tp, field: k, access: v, clash });
  }
}
fs.writeFileSync(path.join(HERE, "contradictions.json"), JSON.stringify(out, null, 1));
const ids = new Set(out.map((o) => o.id));
console.log(`${out.length} clashing field(s) on ${ids.size} route(s)`);
const byTh = {};
for (const o of out) (byTh[o.trailhead + " | " + o.card] ||= new Set()).add(o.id);
for (const [k, s] of Object.entries(byTh).sort((a, b) => b[1].size - a[1].size)) console.log(String(s.size).padStart(3), k);
