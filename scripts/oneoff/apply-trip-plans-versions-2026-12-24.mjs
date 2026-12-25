// Real versions of the trip plan on ten well-known climbs (owner note 2026-12-24: "Create itineraries for routes with
// real versions for real routes and test it"). Reads research-data/itinerary-versions-2026-12-24/plans.json: `versions`
// is added beside a route's own plan, which is left untouched; `main` is a first plan for a route that has none. "@N"
// in a version's days is the main plan's day N, as stored. Dry run by default; --apply writes, after saving a before-file.
import fs from "node:fs";
import { SUPABASE_URL, headers, requireServiceKey, patchRow } from "../lib/supabase-env.mjs";
import { itineraryShapeErrors } from "../../lib/itineraryShape.js";
import { gainLossFindings } from "../lib/itinerary-gain-loss.mjs";

const DIR = "research-data/itinerary-versions-2026-12-24/", APPLY = process.argv.includes("--apply");
const key = requireServiceKey();
const plans = JSON.parse(fs.readFileSync(DIR + "plans.json", "utf8"));
const canon = (v) => Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v;
const read = async () => { const r = await fetch(`${SUPABASE_URL}/rest/v1/routes?id=in.(${plans.map((p) => p.id).join(",")})&select=id,name,gain_ft,loss_ft,high_point_ft,itinerary`, { headers: headers(key) }); if (!r.ok) throw new Error("read failed " + r.status); return new Map((await r.json()).map((x) => [x.id, x])); };
const number = (days) => days.map((d, i) => ({ ...d, n: i + 1 }));

const before = await read(), todo = [];
let bad = 0;
for (const p of plans) {
  const row = before.get(p.id);
  if (!row) { console.log("MISSING " + p.id); bad++; continue; }
  if (p.main && row.itinerary && !row.itinerary.days.every((d, i) => d.title === p.main.days[i]?.title)) { console.log("HAS A PLAN ALREADY " + p.id); bad++; continue; }
  if (!p.main && !row.itinerary) { console.log("NO MAIN PLAN " + p.id); bad++; continue; }
  const next = p.main ? { totalNote: p.main.totalNote, days: number(p.main.days) } : { ...row.itinerary, versions: p.versions.map((v) => ({ name: v.name, totalNote: v.totalNote, days: number(v.days.map((d) => typeof d === "string" ? row.itinerary.days[+d.slice(1) - 1] : d)) })) };
  const errs = [...itineraryShapeErrors(next, p.main ? { complete: true } : undefined), ...(p.main ? [next] : next.versions).flatMap((v) => gainLossFindings(row, v).map((f) => (v.name || "main") + ": " + f.msg))];
  console.log((errs.length ? "BAD " : "ok  ") + p.id + " | " + row.name + " | " + [next, ...(next.versions || [])].map((v) => (v.name || "usual") + " " + v.days.length + "d " + v.days.reduce((a, d) => a + (d.gainFt || 0), 0) + "ft").join(" · "));
  errs.forEach((e) => console.log("      " + e)); bad += errs.length;
  todo.push([p.id, next]);
}
if (bad) { console.error(bad + " problem(s); nothing written."); process.exit(1); }
if (!APPLY) { console.log("Dry run. --apply writes."); process.exit(0); }
const file = DIR + "rollback-itineraries.json";
if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(Object.fromEntries([...before].map(([id, r]) => [id, r.itinerary])), null, 1) + "\n");
for (const [id, itinerary] of todo) await patchRow("routes", id, { itinerary }, { key });
const after = await read();
const wrong = todo.filter(([id, it]) => JSON.stringify(canon(after.get(id).itinerary)) !== JSON.stringify(canon(JSON.parse(JSON.stringify(it)))));
console.log(wrong.length ? "MISMATCH " + wrong.map((w) => w[0]) : "written and read back: " + todo.length); process.exit(wrong.length ? 1 : 0);
