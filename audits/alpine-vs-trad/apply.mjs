// Apply researched alpine/trad verdicts. Usage: node apply.mjs <out-dir> [--write] [--files 001,002]
// Dry by default. A change needs: verdict != unsure, != current primary, area confidence high|medium, >=2 sources.
// Throttled by scripts/lib/supabase-env.mjs (>=1 s/write). Saves a rollback JSON BEFORE writing, re-reads to reconcile.
import fs from "node:fs";
import { requireServiceKey, patchRow, selectAll } from "../../scripts/lib/supabase-env.mjs";
const dir = process.argv[2]; const WRITE = process.argv.includes("--write");
const only = (process.argv.find((a) => a.startsWith("--files=")) || "").slice(8).split(",").filter(Boolean);
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && (!only.length || only.includes(f.slice(0, 3))));
const inDir = dir.replace(/out\/?$/, "in");
const VALID = new Set(["alpine", "trad", "sport", "toprope"]);
const doneIds = new Set(); for (const f of fs.readdirSync(`${dir}/..`).filter((x) => x.startsWith("rollback-"))) for (const p of JSON.parse(fs.readFileSync(`${dir}/../${f}`))) doneIds.add(p.id);
const plan = [], held = { unsure: 0, lowconf: 0, fewsrc: 0, same: 0, invalid: 0 };
for (const f of files) {
  const inp = JSON.parse(fs.readFileSync(`${inDir}/${f}`)); const cur = new Map();
  for (const a of inp) for (const r of a.routes) cur.set(r.id, { disc: r.disc, list: r.list, area: a.area, name: r.name });
  let out; try { out = JSON.parse(fs.readFileSync(`${dir}/${f}`)); } catch { console.error("unreadable", f); continue; }
  for (const a of out) for (const r of a.routes || []) {
    const c = cur.get(r.id); if (!c) { held.invalid++; continue; }
    if (doneIds.has(r.id)) { held.same++; continue; }
    if (r.verdict === "unsure") { held.unsure++; continue; }
    if (!VALID.has(r.verdict)) { held.invalid++; continue; }
    if (r.verdict === c.disc) { held.same++; continue; }
    if (!["high", "medium"].includes(a.confidence)) { held.lowconf++; continue; }
    if (["sport", "toprope"].includes(r.verdict) && a.confidence !== "high") { held.lowconf++; continue; } // protection style needs a page that says it
    if ((a.sources || []).length < 2) { held.fewsrc++; continue; }
    plan.push({ id: r.id, name: c.name, area: c.area, from: c.disc, to: r.verdict, list: c.list, reason: r.reason, conf: a.confidence });
  }
}
const tally = {}; for (const p of plan) tally[`${p.from}->${p.to}`] = (tally[`${p.from}->${p.to}`] || 0) + 1;
console.log("plan", plan.length, tally, "held", held);
if (!WRITE) process.exit(0);
const key = requireServiceKey();
const stamp = Date.now(); fs.writeFileSync(`${dir}/../rollback-${stamp}.json`, JSON.stringify(plan));
let done = 0;
for (const p of plan) {
  let list = Array.isArray(p.list) ? p.list.filter((d) => d !== p.from) : null;
  if (list) list = [p.to, ...list.filter((d) => d !== p.to)];
  const body = list ? { discipline: p.to, disciplines: list } : { discipline: p.to };
  await patchRow("routes", p.id, body, { filter: `discipline=eq.${p.from}` });
  done++; if (done % 50 === 0) console.log("written", done);
}
console.log("written", done);
// reconcile
const ids = plan.map((p) => p.id); let bad = 0;
for (let i = 0; i < ids.length; i += 100) {
  const rows = await selectAll("routes", "id,discipline", `id=in.(${ids.slice(i, i + 100).map((x) => `"${x}"`).join(",")})`, { key, pageSize: 100 });
  const m = new Map(rows.map((r) => [r.id, r.discipline]));
  for (const p of plan.slice(i, i + 100)) if (m.get(p.id) !== p.to) { bad++; console.log("MISMATCH", p.id); }
}
console.log("reconcile mismatches", bad);
