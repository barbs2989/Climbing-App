// THE DISPATCHER: which area is next, and which climbs and fields the batch works on.
//
// Owner, 2026-12-26: every state and province, every discipline, every field, the most efficient way. So:
//   * THE QUEUE is the coverage audit's priority list (audits/coverage/, 1,297 regions and crags ranked by how much
//     is missing on the climbs people use most). States and provinces take turns in proportion to what they still
//     lack, so the big states get more batches and no province is left out; every fourth batch goes to the
//     mountain disciplines, which a list ranked by route count would otherwise starve.
//   * A batch is built from AREAS, not single climbs. A crag's walk-in, parking and season are stored once on the
//     AREA and shown on every climb there (docs/codebase/section-rules.md), and they are the largest blanks in the
//     catalog. Each area in a batch is a target of its own beside its climbs.
//   * Only what is still OPEN is asked for: blank (fill) or stored without a lock (verify), not locked in the
//     ledger, not already looked at (the research log), and not a field the scoreboard shows nobody publishes.
// It reads the database (service key: the ledger has no public policy) and writes nothing to it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { selectAllIn, SUPABASE_URL, headers, requireServiceKey } from "../lib/supabase-env.mjs";
import { isActiveLock } from "../lib/research-ledger.mjs";
import { usageWeight } from "../lib/coverage.mjs";
import { isFillerApproach, isFillerDescent } from "../../lib/fillerText.js";
import { FIELDS, relevant, blank, needsWriter } from "./fields.mjs";
import { readLog, alreadyLooked, rankSources, readBoard, lessonsFor, lowYield, group3, DATA_DIR } from "./learn.mjs";
import { newBatchId, stamp } from "./batch.mjs";
import { withLock } from "./lock.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ROUTE_FIELDS = FIELDS.filter((f) => f.on === "route" && f.write !== "open-data");
const AREA_FIELDS = FIELDS.filter((f) => f.on === "area");
export const NARROW = "id,name,area_id,discipline,grade,pitches,stars,guide_stars,classic,classic_score";
export const ROUTE_COLS = [...new Set(["id", "name", "area_id", "discipline", "grade", "pitches", ...ROUTE_FIELDS.map((f) => f.key), ...ROUTE_FIELDS.flatMap((f) => f.blankWith || [])])].join(",");
// (glacier_travel, snow_in_season and commitment are registry fields, so ROUTE_COLS already reads what the app's rule needs.)
const AREA_COLS = [...new Set(["id", "name", "parent_id", "area_type", "is_grouping", "dominant_discipline", ...AREA_FIELDS.map((f) => f.key)])].join(",");
const MOUNTAIN = ["alpine", "ice", "mixed", "mountaineering", "scrambling"];
const WINDOW = 30;   // climbs of one crag read in full at a time while looking for open ones
export const PER_AREA = 10; // climbs taken from one crag: its pages answer many climbs at once

// ── the queue ─────────────────────────────────────────────────────────────────────────────────────────────────
export const MOUNTAIN_EVERY = 4;
const DONE_DAYS = 90;
const queueFile = () => path.join(DATA_DIR, "queue.json");
const readQueue = () => { try { return JSON.parse(fs.readFileSync(queueFile(), "utf8")); } catch { return {}; } };
export function latestCoverage() {
  const d = path.join(ROOT, "audits", "coverage"), f = fs.existsSync(d) ? fs.readdirSync(d).filter((x) => x.endsWith(".json")).sort().pop() : null;
  if (!f) throw new Error("no coverage audit on file: run npm run audit:coverage");
  return JSON.parse(fs.readFileSync(path.join(d, f), "utf8")).priorities || [];
}
const mountainCount = (p) => MOUNTAIN.reduce((s, d) => s + ((p.discs || {})[d] || 0), 0);
/**
 * Pure: the next area for a line. `q` = that line's queue state { done, turns, n }.
 * A state's claim on the next turn is what it still lacks divided by the turns it has had. Inside the state an area
 * waits its turn the same way: the coverage list is only as fresh as its last audit, so without a count of visits
 * the state's top area was picked every time (ca_inner_gorge: four fills, the last of which published nothing).
 */
export function pickArea(priorities, q, { focus = null, state = null, now = new Date(), busy = new Set() } = {}) {
  const done = q.done || {}, turns = q.turns || {}, visits = q.visits || {};
  const want = focus || ((q.n || 0) % MOUNTAIN_EVERY === MOUNTAIN_EVERY - 1 ? "mountain" : "crag");
  const open = (p) => !busy.has(p.id) && !(done[p.id] && now - new Date(done[p.id].at) < DONE_DAYS * 864e5) && (!state || p.state === state);
  const score = (p) => (want === "mountain" ? mountainCount(p) * 20 : p.priority);
  const share = (p) => score(p) / ((visits[p.id] || 0) + 1);
  let pool = priorities.filter((p) => open(p) && (want !== "mountain" || mountainCount(p) >= 5));
  if (!pool.length && want === "mountain" && !focus) pool = priorities.filter(open); // no mountain area left: a crag turn
  if (!pool.length) return null;
  const claim = new Map();
  for (const p of pool) claim.set(p.state, (claim.get(p.state) || 0) + score(p));
  const st = [...claim].map(([s, c]) => [s, c / ((turns[s] || 0) + 1)]).sort((a, b) => b[1] - a[1])[0][0];
  const pick = pool.filter((p) => p.state === st).sort((a, b) => share(b) - share(a))[0];
  return { id: pick.id, name: pick.name, state: pick.state, routes: pick.routes, focus: pool.some((p) => mountainCount(p) >= 5) && want === "mountain" ? "mountain" : "crag" };
}
export function nextArea({ line, focus, state, busy }) { return pickArea(latestCoverage(), readQueue()[line] || {}, { focus, state, busy }); }
/** Record a turn: a batch id, or "nothing open" (the area is then left alone for DONE_DAYS). */
export const markArea = (entry, line, result) => withLock("files", () => {
  const all = readQueue(), q = (all[line] = all[line] || { done: {}, turns: {}, n: 0 });
  if (result === "nothing open") q.done[entry.id] = { at: new Date().toISOString() };
  else { q.turns[entry.state] = (q.turns[entry.state] || 0) + 1; q.n = (q.n || 0) + 1; (q.visits = q.visits || {})[entry.id] = (q.visits[entry.id] || 0) + 1; q.last = { area: entry.id, batch: result }; }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(queueFile(), JSON.stringify(all, null, 1) + "\n");
});

/** A fill that published this little found the area dry: it rests for DONE_DAYS. */
export const DRY_FIELDS = 10;
export const cameUpDry = (b) => b.line === "fill" && !!(b.published && b.published.applied) && (b.published.fields || []).length < DRY_FIELDS;

// ── what is open ──────────────────────────────────────────────────────────────────────────────────────────────
/** Is the stored value nothing? A stock sentence counts as nothing (lib/fillerText.js: the page already reads it so). */
export function isBlank(f, row) {
  const v = row[f.key];
  if (f.key === "approach" && f.on === "route" && isFillerApproach(v)) return true;
  if (f.key === "descent_text" && isFillerDescent(v)) return true;
  return blank(v) && (f.blankWith || []).every((k) => blank(row[k]));
}
const fieldsFor = (kind, row, disc) => (kind === "route" ? ROUTE_FIELDS : AREA_FIELDS).filter((f) => relevant(f, { ...row, discipline: disc }));

/**
 * Pure: which fields of one climb (or area) are open for this line.
 * @param {"fill"|"verify"} line
 * @param {{ locked: Set<string>, log: Map<string, any>, low?: Set<string>, now?: Date }} ctx  locked = "<id>/<field>" with a lock in force
 */
export function openFields(kind, row, disc, line, ctx) {
  const now = ctx.now || new Date(), wanted = [], skipped = [], low = [];
  for (const f of fieldsFor(kind, row, disc)) {
    if (ctx.locked.has(row.id + "/" + f.key)) continue;
    const empty = isBlank(f, row);
    if (line === "fill" ? !empty : empty) continue;
    if (line === "fill" && f.write === "owner") continue; // a classification is never blank-filled by the team
    // A RE-CHECK COMPARES VALUES, NOT PROSE. A script can say whether two figures agree; it cannot say whether a
    // stored paragraph and a fresh fact do. The first re-check batch asked for 13 text fields and had them written.
    if (line === "verify" && (needsWriter(f) || f.shape === "object")) continue;
    if (alreadyLooked(ctx.log, row.id, f.key, now)) { skipped.push(f.key); continue; }
    if (ctx.low && ctx.low.has(f.key + "|" + group3(disc))) { low.push(f.key); continue; }
    wanted.push(f.key);
  }
  return { wanted, skipped, low };
}

export async function ledgerLocks(routeIds, now) {
  const locked = new Set(), key = requireServiceKey();
  for (let i = 0; i < routeIds.length; i += 10) {
    const ids = routeIds.slice(i, i + 10).map((v) => `"${v}"`).join(",");
    const res = await fetch(`${SUPABASE_URL}/rest/v1/route_field_evidence?select=route_id,field,level,expires_at&route_id=in.(${encodeURIComponent(ids)})&limit=1000`, { headers: headers(key), signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`reading the research ledger -> ${res.status} ${(await res.text()).slice(0, 160)}`);
    const rows = await res.json();
    if (rows.length >= 1000) throw new Error("the ledger read hit its row limit; read fewer climbs at a time");
    for (const r of rows) if (isActiveLock(r, now)) locked.add(r.route_id + "/" + String(r.field).split("/")[0]);
    await new Promise((s) => setTimeout(s, 300));
  }
  return locked;
}

/** How much a climb is used, from what a narrow read of it holds. */
export const useOf = (r) => usageWeight({ classic: r.classic, classic_score: r.classic_score, guide_stars: r.guide_stars, stars: r.stars, listed: false });

/** Every area under the given ones (themselves included), walked down parent_id. */
export async function subtree(rootIds, key) {
  const all = new Map(), first = await selectAllIn("areas", AREA_COLS, "id", rootIds, { key });
  first.forEach((a) => all.set(a.id, a));
  let frontier = first.map((a) => a.id);
  for (let depth = 0; frontier.length && depth < 8; depth++) {
    const kids = (await selectAllIn("areas", AREA_COLS, "parent_id", frontier, { key })).filter((a) => !all.has(a.id));
    kids.forEach((a) => all.set(a.id, a));
    frontier = kids.map((a) => a.id);
  }
  return all;
}

/**
 * Build a batch. opts: { line, areas: [ids], routes: n, state, disciplines? }.
 * Returns the batch object (unsaved) and a short summary.
 */
export async function planBatch({ line = "fill", areas, routes: want = 20, state = null, disciplines = null, now = new Date(), busy = new Set() }) {
  if (!areas || !areas.length) throw new Error("name at least one area (a crag, a peak or a region): --area <id>");
  const key = requireServiceKey();
  const tree = await subtree(areas, key);
  if (!tree.size) throw new Error(`no such area: ${areas.join(", ")}`);
  const narrow = (await selectAllIn("routes", NARROW, "area_id", [...tree.keys()], { key })).filter((r) => !disciplines || disciplines.includes(r.discipline)).filter((r) => !busy.has(r.id));
  const stateName = state || (latestCoverage().find((p) => p.id.split("_")[0] === String(areas[0]).split("_")[0]) || {}).state || String(areas[0]).split("_")[0];
  const log = readLog(stateName), sb = readBoard(), low = lowYield(sb);
  // Most-used climbs first; a climb whose every field has already been looked at is passed over without a read.
  const ranked = narrow.map((r) => ({ r, w: useOf(r) })).sort((a, b) => b.w - a.w).map((x) => x.r)
    .filter((r) => fieldsFor("route", r, r.discipline).some((f) => !alreadyLooked(log, r.id, f.key, now)));
  // CRAG BY CRAG: a batch takes up to PER_AREA climbs from one crag before it moves to the next, so a researcher
  // opens a crag's pages once for many climbs. Crags go in order of how much their best climbs are used.
  const weightOf = new Map(narrow.map((r) => [r.id, useOf(r)]));
  const byArea = new Map();
  for (const r of ranked) { if (!byArea.has(r.area_id)) byArea.set(r.area_id, []); byArea.get(r.area_id).push(r); }
  const areaOrder = [...byArea].map(([id, list]) => [id, list.slice(0, PER_AREA).reduce((s, r) => s + weightOf.get(r.id), 0)]).sort((x, y) => y[1] - x[1]).map(([id]) => id);
  const targets = [], count = { looked: 0, low: 0 };
  // A THIN BATCH WASTES A TEAM (dt-2026-12-27-fill-005: three researchers, 224k tokens, for 64 open fields on a
  // return visit). When the climbs taken have little left to find, a crag gives up to twice as many climbs and
  // the batch up to twice as many, until there is about THIN fields a climb to research.
  const THIN = 8;
  let fields = 0;
  const batchFull = () => (targets.length >= want && fields >= want * THIN) || targets.length >= want * 2;
  for (const areaId of areaOrder) {
    if (batchFull()) break;
    const inArea = byArea.get(areaId);
    let taken = 0, areaFields = 0;
    const areaFull = () => (taken >= PER_AREA && areaFields >= PER_AREA * THIN) || taken >= PER_AREA * 2;
    for (let at = 0; at < inArea.length && !areaFull() && !batchFull(); at += WINDOW) {
      const ids = inArea.slice(at, at + WINDOW).map((r) => r.id);
      const wide = new Map((await selectAllIn("routes", ROUTE_COLS, "id", ids, { key, pageSize: 200 })).map((r) => [r.id, r]));
      const locked = await ledgerLocks(ids, now);
      for (const id of ids) {
        if (areaFull() || batchFull()) break;
        const row = wide.get(id);
        if (!row) continue;
        const o = openFields("route", row, row.discipline, line, { locked, log, low, now });
        count.looked += o.skipped.length; count.low += o.low.length;
        if (!o.wanted.length) continue;
        const a = tree.get(row.area_id) || {};
        taken++; areaFields += o.wanted.length; fields += o.wanted.length;
        targets.push({ kind: "route", id: row.id, name: row.name, area_id: row.area_id, area_name: a.name || null, region: (tree.get(a.parent_id) || {}).name || null, state: stateName, discipline: row.discipline, grade: row.grade || null, pitches: row.pitches || null, wanted: o.wanted,
          // fill: the blank exactly as stored, so the write can prove nobody filled it in the meantime.
          // verify: the stored value, kept for the SCRIPT to compare. It is never shown to the researcher.
          ...(line === "verify" ? { stored: Object.fromEntries(o.wanted.map((k) => [k, row[k]])) } : { was: Object.fromEntries(o.wanted.map((k) => [k, row[k] ?? null])) }) });
      }
    }
  }
  // The areas those climbs sit in: once per crag or peak, shown on every climb there.
  for (const id of [...new Set(targets.map((t) => t.area_id))]) {
    const a = tree.get(id);
    if (!a || a.is_grouping) continue;
    const disc = a.dominant_discipline || (targets.find((t) => t.area_id === id) || {}).discipline;
    const o = openFields("area", a, disc, line, { locked: new Set(), log, low, now });
    count.looked += o.skipped.length; count.low += o.low.length;
    if (o.wanted.length) targets.push({ kind: "area", id: a.id, name: a.name, area_id: a.parent_id || null, area_name: (tree.get(a.parent_id) || {}).name || null, state: stateName, discipline: disc || null, wanted: o.wanted,
      ...(line === "verify" ? { stored: Object.fromEntries(o.wanted.map((k) => [k, a[k]])) } : { was: Object.fromEntries(o.wanted.map((k) => [k, a[k] ?? null])) }) });
  }
  const skippedNote = `${count.looked} skipped as already looked at, ${count.low} as fields nobody publishes`;
  if (!targets.length) return { batch: null, summary: `nothing open under ${areas.join(", ")} for the ${line} line (${skippedNote})` };
  const fieldsWanted = [...new Set(targets.flatMap((t) => t.wanted))];
  const disc = (targets.find((t) => t.kind === "route") || targets[0]).discipline;
  const b = { id: newBatchId(line, now), line, created: now.toISOString(), state: stateName, areas, discipline: disc, targets, facts: [], dry: [], texts: [],
    hints: { sources: Object.fromEntries(fieldsWanted.map((f) => [f, rankSources(sb, f, disc, stateName).map((s) => s.name + (s.unreadable ? " (refuses scripts: only if nothing else has it)" : s.last ? " (already supplies most facts: try the others first)" : ""))])),
      lessons: { researcher: lessonsFor("researcher"), reviewer: lessonsFor("reviewer"), writer: lessonsFor("writer"), editor: lessonsFor("editor") } },
    skipped_already_looked: count.looked, skipped_low_yield: count.low };
  stamp(b, "plan");
  const nRoutes = targets.filter((t) => t.kind === "route").length, nAreas = targets.length - nRoutes;
  return { batch: b, summary: `${b.id}: ${nRoutes} climbs and ${nAreas} areas in ${stateName}, ${targets.reduce((s, t) => s + t.wanted.length, 0)} open fields (${skippedNote})` };
}
