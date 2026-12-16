// Fold every stored CLIMBING ROUTE (`climbing_route`) into ROUTE BREAKDOWN (`pitch_detail`), so the
// route page has ONE section and one list (owner's note, 2026-12-16).
//
//   node scripts/oneoff/fold-climbing-route-into-breakdown.mjs                 dry run: what would be written
//   node scripts/oneoff/fold-climbing-route-into-breakdown.mjs --apply         PHASE A: write pitch_detail
//   node scripts/oneoff/fold-climbing-route-into-breakdown.mjs --clear --apply PHASE B: empty climbing_route
//   --only id1,id2   restrict to these routes
//
// PHASE A leaves climbing_route in place, so a page still running the old code keeps drawing it.
// PHASE B runs once the app that reads pitch_detail alone is live, and nulls climbing_route only on
// a route whose pitch_detail already holds the fold (it re-reads and checks first).
//
// Two kinds of route (audits/route-breakdown-merge/):
//   - climbing_route ONLY: the sections become the breakdown, by lib/breakdownRows.js sectionsAsEntries.
//   - BOTH lists: the per-route merge in out/bNN.json (BRIEF.md), each checked by validate.mjs.
// A route whose live lists no longer match the census the merge was written from is SKIPPED and
// reported. Every row written is saved first to a rollback file; every write is re-read.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { patchRow, SUPABASE_URL, requireServiceKey, headers } from "../lib/supabase-env.mjs";
import { sectionsAsEntries, pitchEntryKind } from "../../lib/breakdownRows.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIR = path.join(ROOT, "audits/route-breakdown-merge");
const argv = process.argv.slice(2);
const APPLY = argv.includes("--apply"), CLEAR = argv.includes("--clear");
const onlyAt = argv.indexOf("--only");
const ONLY = onlyAt >= 0 ? new Set(argv[onlyAt + 1].split(",")) : null;
const key = requireServiceKey();
const has = a => Array.isArray(a) && a.length > 0;
// jsonb does not keep key order, so compare with sorted keys.
const canon = v => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x)) ? Object.fromEntries(Object.keys(x).sort().map(q => [q, x[q]])) : x);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const census = JSON.parse(fs.readFileSync(path.join(DIR, "census-2026-12-15.json"), "utf8"));
const merged = new Map();
for (const f of fs.readdirSync(path.join(DIR, "out")).filter(f => /^b\d+\.json$/.test(f)).sort())
  for (const o of JSON.parse(fs.readFileSync(path.join(DIR, "out", f), "utf8"))) merged.set(o.id, o);
// Hand decisions that override a merge row's text (researched contradictions), keyed by route id.
const fixesPath = path.join(DIR, "fixes.json");
const fixes = fs.existsSync(fixesPath) ? JSON.parse(fs.readFileSync(fixesPath, "utf8")) : {};

const CARRY = ["lengthM", "bolts", "anchor", "belay"];
/** The pitch_detail a route gets, or {skip: why}. */
export function foldFor(r) {
  const cr = r.climbing_route, pd = r.pitch_detail;
  if (!has(cr)) return { skip: "no climbing_route" };
  if (typeof pd === "string" && pd.trim()) return { skip: "pitch_detail holds prose, which the page shows under beta; left as is (the app folds the sections at read time)" };
  if (!has(pd)) return { next: sectionsAsEntries(cr), kind: "sections only" };
  const m = fixes[r.id] || merged.get(r.id);
  if (!m || !has(m.merged)) return { skip: "holds both lists and has no merge yet" };
  const flips = [];
  const next = m.merged.map(row => {
    const from = row.from || { pd: [], cr: [] };
    const sole = from.pd.length === 1 && m.merged.filter(x => x.from && x.from.pd.includes(from.pd[0])).length === 1;
    // A row that IS one breakdown entry starts from that entry, so keys the merge never saw (gear, style) survive.
    const base = sole ? { ...pd[from.pd[0] - 1] } : {};
    delete base.note;
    const o = { ...base, pitch: row.pitch, grade: row.grade || "", notes: row.notes || "" };
    delete o.n;
    for (const k of CARRY) if (row[k] != null && row[k] !== "") o[k] = row[k];
    if (row.crux) o.crux = true; else if (!base.crux) delete o.crux;
    // Ground only CLIMBING ROUTE described is a section, whatever its class reads like.
    if (!from.pd.length) o.kind = "section";
    // A breakdown row keeps the KIND the page drew it as. A leg that took a section's "low 5th" as its
    // grade would otherwise turn into a roped pitch (P1) nobody recorded.
    else {
      const was = pitchEntryKind(pd[from.pd[0] - 1], r), now = pitchEntryKind(o, r);
      if (was === "stage" && now === "pitch") o.kind = "section";
      if (was === "pitch" && now === "stage") flips.push(`${r.id}: "${o.pitch}" was a roped pitch and now reads as a section`);
    }
    return o;
  });
  return { next, kind: "merged", flips };
}

async function readRows(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 40) {
    const url = `${SUPABASE_URL}/rest/v1/routes?select=id,area_id,climbing_route,pitch_detail&id=in.(${ids.slice(i, i + 40).map(encodeURIComponent).join(",")})`;
    const res = await fetch(url, { headers: headers(key), signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`read -> ${res.status} ${(await res.text()).slice(0, 200)} — stopping (database rule: do not retry fast)`);
    out.push(...await res.json());
    await sleep(300);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const ids = census.map(r => r.id).filter(id => !ONLY || ONLY.has(id));
  const live = new Map((await readRows(ids)).map(r => [r.id, r]));
  const stamp = Date.now();
  const rollbackPath = path.join(DIR, `rollback-${CLEAR ? "clear" : "fold"}-${stamp}.json`);
  const rollback = {};
  let wrote = 0, skipped = 0, done = 0;
  for (const c of census) {
    if (ONLY && !ONLY.has(c.id)) continue;
    const now = live.get(c.id);
    if (!now) { console.log(`SKIP ${c.id} — not in the live table`); skipped++; continue; }
    if (now.area_id !== c.area_id) { console.log(`SKIP ${c.id} — area_id is ${now.area_id}, the census had ${c.area_id}`); skipped++; continue; }
    const f = foldFor(c);
    if (f.skip) { console.log(`SKIP ${c.id} — ${f.skip}`); skipped++; continue; }
    for (const x of f.flips || []) console.log(`  NOTE ${x}`);
    const folded = canon(now.pitch_detail) === canon(f.next);
    if (CLEAR) {
      if (!has(now.climbing_route)) { done++; continue; }
      if (!folded) { console.log(`SKIP ${c.id} — its pitch_detail is not the fold, so its climbing_route is kept`); skipped++; continue; }
      console.log(`${APPLY ? "clear" : "would clear"} ${c.id} climbing_route (${now.climbing_route.length} sections, all in its ${now.pitch_detail.length}-row breakdown)`);
      if (APPLY) {
        rollback[c.id] = { area: now.area_id, climbing_route: now.climbing_route };
        fs.writeFileSync(rollbackPath, JSON.stringify(rollback, null, 1) + "\n");
        const after = await patchRow("routes", c.id, { climbing_route: null }, { filter: `area_id=eq.${encodeURIComponent(now.area_id)}` });
        if (after.climbing_route != null) throw new Error(`${c.id}: climbing_route did not clear`);
      }
      wrote++; continue;
    }
    if (folded) { done++; continue; }
    if (canon(now.climbing_route) !== canon(c.climbing_route) || canon(now.pitch_detail) !== canon(c.pitch_detail)) {
      console.log(`SKIP ${c.id} — its lists changed since the census (${f.kind}); merge it again from the live row`); skipped++; continue;
    }
    console.log(`${APPLY ? "fold" : "would fold"} ${c.id} (${f.kind}): ${has(c.pitch_detail) ? c.pitch_detail.length : 0} breakdown rows + ${c.climbing_route.length} sections -> ${f.next.length} rows`);
    if (APPLY) {
      rollback[c.id] = { area: now.area_id, pitch_detail: now.pitch_detail };
      fs.writeFileSync(rollbackPath, JSON.stringify(rollback, null, 1) + "\n");
      const after = await patchRow("routes", c.id, { pitch_detail: f.next }, { filter: `area_id=eq.${encodeURIComponent(now.area_id)}` });
      if (canon(after.pitch_detail) !== canon(f.next)) throw new Error(`${c.id}: the row read back differs from what was sent`);
    }
    wrote++;
  }
  console.log(`\n${CLEAR ? "clear" : "fold"}: ${APPLY ? "wrote" : "would write"} ${wrote}, already done ${done}, skipped ${skipped}` + (APPLY && wrote ? `; rollback ${path.relative(ROOT, rollbackPath)}` : ""));
}
