// THE LIVE EDITOR'S LINE: text that is already on a page, whoever wrote it.
//
// Owner, 2026-12-26: "add an editor agent that reviews already written text". The Editor (data-editor.md) reads a
// NEW text before it goes live and has the source passages beside it. Text already in the catalog mostly has none,
// so this line asks only what a page can answer about itself:
//   reads badly        -> reworded from the text itself, then compared with it: same facts, or it is not written
//   contradicts        -> listed for a re-check or the owner; nobody here can know which side is right
//   reads as lifted    -> listed too: rewording a lifted text would only disguise it
//
// WHAT IT NEVER DOES. It never blanks a live text (a true warning stays up, however clumsy), never adds a fact, and
// never touches a locked value or a climb or area whose fields a climber has edited. A text it has read is not read
// again until it changes (data/research/data-team/proofread.jsonl keeps a fingerprint of each).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { SUPABASE_URL, headers, requireServiceKey, selectAllIn } from "../lib/supabase-env.mjs";
import { runDataJob } from "../lib/data-job.mjs";
import { NARROW, ROUTE_COLS, ledgerLocks, subtree, useOf } from "./plan.mjs";
import { FIELDS, blank, fieldOf, needsWriter, shapeErrors } from "./fields.mjs";
import { newBatchId, targetOf } from "./batch.mjs";
import { strings } from "./copycheck.mjs";
import { DATA_DIR, lessonsFor } from "./learn.mjs";

export const TEXTS_PER_EDITOR = 45; // one editor's load; a climb's texts are never split between two
const logFile = () => path.join(DATA_DIR, "proofread.jsonl");
const canon = (v) => JSON.stringify(v ?? null, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x));
export const fingerprint = (v) => crypto.createHash("sha256").update(canon(v)).digest("hex").slice(0, 16);
export function readSeen() {
  const m = new Map();
  if (fs.existsSync(logFile())) for (const l of fs.readFileSync(logFile(), "utf8").split("\n").filter(Boolean)) { const e = JSON.parse(l); m.set(`${e.kind}:${e.target}/${e.field}`, e.print); }
  return m;
}

/** The texts of one row this line may read: written fields that hold something, are not locked and are not already read. */
export function openTexts(kind, row, { locked = new Set(), seen = new Map() } = {}) {
  return FIELDS.filter((f) => f.on === kind && needsWriter(f) && f.write !== "owner" && !blank(row[f.key]) && !locked.has(row.id + "/" + f.key) && seen.get(`${kind}:${row.id}/${f.key}`) !== fingerprint(row[f.key])).map((f) => f.key);
}
/** The plain values stored for a row: what its texts must agree with. */
const figures = (kind, row) => Object.fromEntries(FIELDS.filter((f) => f.on === kind && !needsWriter(f) && !blank(row[f.key])).map((f) => [f.key, row[f.key]]));

/** Rows a climber has edited, in any state: their words are not the team's to reword. */
async function climberEdited(col, ids, key) {
  const out = new Set();
  for (let i = 0; i < ids.length; i += 25) {
    const list = ids.slice(i, i + 25).map((v) => `"${v}"`).join(",");
    const res = await fetch(`${SUPABASE_URL}/rest/v1/contributions?select=${col}&kind=eq.field&${col}=in.(${encodeURIComponent(list)})&limit=1000`, { headers: headers(key), signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`reading climbers' edits -> ${res.status}`);
    for (const r of await res.json()) out.add(r[col]);
  }
  return out;
}

export async function planProof({ areas, state, routes: want = 20, now = new Date() }) {
  const key = requireServiceKey(), tree = await subtree(areas, key), seen = readSeen();
  if (!tree.size) throw new Error(`no such area: ${areas.join(", ")}`);
  // The climbs people use most are read first.
  const ids = (await selectAllIn("routes", NARROW, "area_id", [...tree.keys()], { key })).sort((x, y) => useOf(y) - useOf(x) || (x.id < y.id ? -1 : 1)).map((r) => r.id);
  const edited = await climberEdited("route_id", ids, key), targets = [], skipped = { climber: edited.size, read: 0 };
  const free = ids.filter((id) => !edited.has(id));
  for (let at = 0; at < free.length && targets.length < want; at += 30) {
    const part = free.slice(at, at + 30), locked = await ledgerLocks(part, now);
    const wide = new Map((await selectAllIn("routes", ROUTE_COLS, "id", part, { key, pageSize: 200 })).map((r) => [r.id, r]));
    for (const row of part.map((id) => wide.get(id)).filter(Boolean)) {
      if (targets.length >= want) break;
      const fields = openTexts("route", row, { locked, seen });
      if (!fields.length) { skipped.read++; continue; }
      const a = tree.get(row.area_id) || {};
      targets.push({ kind: "route", id: row.id, name: row.name, area_id: row.area_id, area_name: a.name || null, state, discipline: row.discipline, grade: row.grade || null, pitches: row.pitches || null, figures: figures("route", row), live: Object.fromEntries(fields.map((k) => [k, row[k]])),
        rest: Object.fromEntries(FIELDS.filter((f) => f.on === "route" && needsWriter(f) && !fields.includes(f.key) && !blank(row[f.key])).map((f) => [f.key, row[f.key]])) });
    }
  }
  const areaIds = [...new Set([...areas, ...targets.map((t) => t.area_id)])], areaEdited = await climberEdited("area_id", areaIds, key);
  for (const id of areaIds) {
    const a = tree.get(id), fields = a && !areaEdited.has(id) ? openTexts("area", a, { seen }) : [];
    if (fields.length) targets.push({ kind: "area", id, name: a.name, area_id: a.parent_id || null, area_name: (tree.get(a.parent_id) || {}).name || null, state, discipline: a.dominant_discipline || null, figures: figures("area", a), live: Object.fromEntries(fields.map((k) => [k, a[k]])), rest: {} });
  }
  if (!targets.length) return { batch: null, summary: `no unread text under ${areas.join(", ")}` };
  const b = { id: newBatchId("proofread", now), line: "proofread", created: now.toISOString(), state, areas, discipline: (targets.find((t) => t.kind === "route") || targets[0]).discipline, targets, facts: [], texts: [], step: "read", hints: { lessons: { "live-editor": lessonsFor("live-editor"), writer: lessonsFor("writer") } } };
  const n = targets.reduce((s, t) => s + Object.keys(t.live).length, 0);
  return { batch: b, summary: `${b.id}: ${n} live texts on ${targets.filter((t) => t.kind === "route").length} climbs and ${targets.filter((t) => t.kind === "area").length} areas in ${state} (${skipped.climber} climbs left alone: a climber has edited them)` };
}

// ── what the agents are told ──────────────────────────────────────────────────────────────────────────────────
export const proofTag = (b, step) => `${b.id}:${step}`;
const lessons = (b, role) => { const l = ((b.hints || {}).lessons || {})[role] || []; return l.length ? `\nLearned on earlier batches:\n${l.map((x) => "  - " + x).join("\n")}\n` : ""; };
const holds = (pairs) => [...new Map(pairs.map(([kind, k]) => [kind + k, `  ${k}${kind === "area" ? " (area)" : ""} [${fieldOf(kind, k).shape}]: ${fieldOf(kind, k).holds}`])).values()].join("\n");
const who = (t) => ({ target: t.id, name: t.name, kind: t.kind === "area" ? "area" : t.discipline, grade: t.grade || undefined, pitches: t.pitches || undefined, place: [t.area_name, t.state].filter(Boolean).join(", ") });
export function readBriefs(b) {
  const loads = [];
  let cur = [], n = 0;
  for (const t of b.targets) { const k = Object.keys(t.live).length; if (cur.length && n + k > TEXTS_PER_EDITOR) { loads.push(cur); cur = []; n = 0; } cur.push(t); n += k; }
  if (cur.length) loads.push(cur);
  return loads.map((part, i) => ({ key: `read#${i + 1}`, prompt: [`Batch ${b.id}. JOB 1: read the page. Judge every text under \`texts\`; \`figures\` and \`also_on_the_page\` are there to compare with and get no answer.`, `Return "tag": "${proofTag(b, "read")}".`, lessons(b, "live-editor"),
    `\nWhat each field holds:\n${holds(part.flatMap((t) => Object.keys(t.live).map((k) => [t.kind, k])))}`,
    `\nPages:\n${JSON.stringify(part.map((t) => ({ ...who(t), figures: t.figures, texts: t.live, ...(Object.keys(t.rest || {}).length ? { also_on_the_page: t.rest } : {}) })), null, 1)}`].filter(Boolean).join("\n") }));
}
export function polishBriefs(b) {
  const poor = b.texts.filter((t) => t.outcome === "poor"), out = [];
  for (let i = 0; i < poor.length; i += TEXTS_PER_EDITOR) {
    const part = poor.slice(i, i + TEXTS_PER_EDITOR), ts = [...new Set(part.map((x) => x.target))].map((id) => targetOf(b, id));
    out.push({ key: `polish#${out.length + 1}`, before: part.map((x) => ({ target: x.target, field: x.field, before: x.before })),
      head: [`Batch ${b.id}. These texts are already on the app and are our own words, but each reads badly. Write each one again so it reads well.`, `Return "tag": "${proofTag(b, "polish")}".`,
        "Here the ONLY facts you have for a text are the ones in its \"now\" value: set facts_used to [\"now\"]. Keep every fact, warning, place, figure and degree of certainty in it. Add nothing: no cause, no advice, no detail. Keep any wording that was already fine; change what the fault names. Keep the same shape (a list stays a list, rows keep their keys and their order). If it cannot be made better without losing or adding a fact, leave it out of your answer.",
        lessons(b, "writer"), `\nClimbs and areas:\n${ts.map((t) => "  " + JSON.stringify(who(t))).join("\n")}`, `\nWhat each field holds:\n${holds(part.map((x) => [targetOf(b, x.target).kind, x.field]))}`,
        `\nTexts:\n${JSON.stringify(part.map((x) => ({ target: x.target, field: x.field, now: x.before, fault: x.reason })), null, 1)}`].filter(Boolean).join("\n"),
      compareHead: [`Batch ${b.id}. JOB 2: compare each rewording with the text it would replace.`, `Return "tag": "${proofTag(b, "compare")}".`, lessons(b, "live-editor")].filter(Boolean).join("\n") });
  }
  return out;
}

// ── reading the answers in ────────────────────────────────────────────────────────────────────────────────────
/** One verdict's outcome. Anything but a clear pass on a question fails it; no answer leaves the text unread. */
export function outcomeOf(j) {
  if (!j) return "unanswered";
  if (j.own !== "yes") return "lifted";
  if (j.agrees !== "yes") return "conflict";
  return j.reads === "well" ? "ok" : "poor";
}
export function takeRead(b, judgements) {
  const by = new Map(judgements.map((j) => [j.target + "|" + j.field, j]));
  b.texts = b.targets.flatMap((t) => Object.entries(t.live).map(([field, before]) => { const j = by.get(t.id + "|" + field); return { kind: t.kind, target: t.id, field, before, outcome: outcomeOf(j), reason: j ? String(j.reason || "").slice(0, 300) : "" }; }));
  b.step = b.texts.some((t) => t.outcome === "poor") ? "polish" : "apply";
  return count(b);
}
const digits = (v) => [...new Set(strings(v).flatMap((s) => s.match(/\d+(?:[.,]\d+)*/g) || []))].sort().join(" ");
/** Why a rewording may not replace the live text, as far as a script can see. Empty = the comparison decides. */
export function polishErrors(f, before, after) {
  const e = shapeErrors(f, after);
  if (digits(before) !== digits(after)) e.push(`the figures changed: "${digits(before)}" became "${digits(after)}"`);
  if (Array.isArray(before) && f.shape === "rows" && (!Array.isArray(after) || after.length !== before.length)) e.push("a row was added or lost");
  if (canon(before) === canon(after)) e.push("nothing changed");
  return e;
}
export function takePolish(b, texts, comparisons) {
  const neu = new Map(texts.map((t) => [t.target + "|" + t.field, t.value])), cmp = new Map(comparisons.map((c) => [c.target + "|" + c.field, c]));
  for (const t of b.texts.filter((x) => x.outcome === "poor")) {
    const k = t.target + "|" + t.field, after = neu.get(k), c = cmp.get(k), f = fieldOf(t.kind, t.field);
    const why = after == null ? ["the writer left it as it is"] : polishErrors(f, t.before, after);
    if (after != null && !(c && c.same_facts === "yes" && c.reads === "well")) why.push(c ? `the Live editor turned it down: ${String(c.reason || "").slice(0, 200)}` : "the Live editor has not compared it");
    if (why.length) Object.assign(t, { outcome: "kept", why });
    else Object.assign(t, { outcome: "reworded", after });
  }
  b.step = "apply";
  return count(b);
}
export const count = (b) => b.texts.reduce((m, t) => ((m[t.outcome] = (m[t.outcome] || 0) + 1), m), { read: b.texts.length });

// ── writing ───────────────────────────────────────────────────────────────────────────────────────────────────
/** Only a reworded text is written, only over the exact text that was read. */
export function proofPlan(b, kind) {
  const rows = new Map();
  for (const t of b.texts.filter((x) => x.kind === kind && x.outcome === "reworded" && x.after != null)) {
    const tg = targetOf(b, t.target);
    if (!rows.has(t.target)) rows.set(t.target, { id: t.target, expect: { name: tg.name }, set: {} });
    rows.get(t.target).expect[t.field] = t.before; rows.get(t.target).set[t.field] = t.after;
  }
  return [...rows.values()];
}
export async function applyProof(b, { apply = false, print = console.log } = {}) {
  let ok = true;
  for (const [kind, table] of [["route", "routes"], ["area", "areas"]]) {
    const plan = proofPlan(b, kind);
    if (!plan.length) continue;
    const r = await runDataJob({ job: `${b.id}-${table}`, table, plan, apply, print: (l) => print("  " + l) });
    ok = ok && !r.refused.length && !r.failed.length;
  }
  return ok;
}
export function logProof(b, now = new Date()) {
  const rows = b.texts.filter((t) => t.outcome !== "unanswered").map((t) => ({ at: now.toISOString().slice(0, 10), batch: b.id, kind: t.kind, target: t.target, field: t.field, outcome: t.outcome, print: fingerprint(t.outcome === "reworded" ? t.after : t.before), ...(["conflict", "lifted"].includes(t.outcome) ? { why: t.reason } : {}) }));
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (rows.length) fs.appendFileSync(logFile(), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  return rows.length;
}
