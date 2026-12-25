// Puts Sherpa Peak West Ridge's gain_ft / approach_loss_ft / return_gain_ft back to what they held before
// research-data/day-gain-loss-2026-12-23/sherpa-batch.json. Those three were our own sums from published elevations, and the
// owner's rule for these columns is published figures only (docs/codebase/research-ledger.md). Also removes the three evidence
// rows that batch stored, saved first to the rollback JSON. Compare-and-set; re-reads after. Usage: node <this> [--dry]
import fs from "node:fs";
import { requireServiceKey, SUPABASE_URL, headers, patchRow } from "../lib/supabase-env.mjs";
const key = requireServiceKey(), ID = "wa_sherpa_peak_west_ridge", dry = process.argv.includes("--dry");
const WROTE = { gain_ft: 5900, approach_loss_ft: 1600, return_gain_ft: 1600 }, BEFORE = { gain_ft: 4330, approach_loss_ft: null, return_gain_ft: null };
const pause = () => new Promise((s) => setTimeout(s, 1500));
const get = async (p) => { const r = await fetch(SUPABASE_URL + "/rest/v1/" + p, { headers: headers(key) }); if (!r.ok) throw new Error(p + " " + r.status + " " + (await r.text())); return r.json(); };
const readRow = async () => (await get("routes?select=" + Object.keys(WROTE).join(",") + "&id=eq." + ID))[0];
const row = await readRow();
const ev = await get("route_field_evidence?select=*&route_id=eq." + ID + "&field=in.(" + Object.keys(WROTE).join(",") + ")");
console.log("row", JSON.stringify(row)); for (const e of ev) console.log("evidence", JSON.stringify(e).slice(0, 330));
for (const k in WROTE) if (row[k] !== WROTE[k]) throw new Error(k + " is " + row[k] + ", not what the batch wrote; stopping");
const mine = ev.filter((e) => e.batch === "sherpa-batch.json" && e.level === "unconfirmed" && Number(e.value) === WROTE[e.field]);
if (mine.length !== 3 || ev.length !== 3) throw new Error("expected exactly the 3 rows that batch stored, found " + mine.length + " of " + ev.length);
if (mine.some((e) => (e.history || []).length)) throw new Error("an evidence row carries older history; restore it by hand instead of removing it");
if (dry) { console.log("DRY: would restore", JSON.stringify(BEFORE), "and remove 3 evidence rows"); process.exit(0); }
fs.writeFileSync("scripts/rollback-sherpa-leg-figures-2026-12-24.json", JSON.stringify({ row, evidence: ev }, null, 1));
await patchRow("routes", ID, BEFORE, { key }); await pause();
for (const e of mine) {
  const r = await fetch(SUPABASE_URL + "/rest/v1/route_field_evidence?route_id=eq." + ID + "&field=eq." + e.field + "&batch=eq.sherpa-batch.json", { method: "DELETE", headers: { ...headers(key), Prefer: "return=representation" } });
  const gone = r.ok ? await r.json() : null; if (!gone || gone.length !== 1) throw new Error("removing " + e.field + ": " + r.status + ", rows " + (gone && gone.length)); await pause();
}
const back = await readRow(), left = await get("route_field_evidence?select=field&route_id=eq." + ID + "&field=in.(" + Object.keys(WROTE).join(",") + ")");
console.log(Object.keys(BEFORE).every((k) => back[k] === BEFORE[k]) && !left.length ? "verified" : "MISMATCH", JSON.stringify(back), "evidence left", left.length);
