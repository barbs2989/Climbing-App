// One-off, 2026-12-25 (owner): routes.rock holds the rock type and nothing else. Takes the plan built from the
// published state snapshot ({from, to, hazard, ids}[]); changes a row only while it still holds `from`.
// A hazard that lived only in that string moves to rock_quality when that is empty. Undo: the file it writes.
//   node scripts/oneoff/apply-rock-type-only.mjs <plan.json> [--limit N]
import fs from "node:fs";
import { SUPABASE_URL, requireServiceKey, headers } from "../lib/supabase-env.mjs";

const plan = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const limit = process.argv.includes("--limit") ? Number(process.argv[process.argv.indexOf("--limit") + 1]) : Infinity;
const key = requireServiceKey();
const undoFile = "scripts/rollback-rock-type-only-2026-12-25.json";
const undo = fs.existsSync(undoFile) ? JSON.parse(fs.readFileSync(undoFile, "utf8")) : [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function patch(ids, from, extra, body) {
  const url = `${SUPABASE_URL}/rest/v1/routes?select=id&id=in.(${ids.map((i) => `"${encodeURIComponent(i)}"`).join(",")})&rock=eq.${encodeURIComponent(from)}${extra}`;
  const t = Date.now();
  const res = await fetch(url, { method: "PATCH", headers: headers(key, { "Content-Type": "application/json", Prefer: "return=representation" }), body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  const text = await res.text();
  if (!res.ok) throw new Error(`PATCH ${res.status} ${text.slice(0, 300)}: STOPPED`);
  const ms = Date.now() - t;
  if (ms > 8000) { console.log(`slow write (${ms} ms), waiting a minute`); await sleep(60000); }
  await sleep(1500);
  return JSON.parse(text).map((r) => r.id);
}

let done = 0, hazards = 0;
for (const p of plan) {
  for (let i = 0; i < p.ids.length && done < limit; i += 100) {
    const ids = p.ids.slice(i, i + Math.min(100, limit - done));
    const moved = p.hazard ? await patch(ids, p.from, "&rock_quality=is.null", { rock_quality: p.hazard }) : [];
    const changed = await patch(ids, p.from, "", { rock: p.to });
    if (changed.length || moved.length) { undo.push({ from: p.from, to: p.to, ids: changed, rockQualitySet: moved }); fs.writeFileSync(undoFile, JSON.stringify(undo)); }
    done += changed.length; hazards += moved.length;
  }
  if (done >= limit) break;
}
console.log(`rock changed on ${done} climbs; hazard text moved to rock_quality on ${hazards}`);
