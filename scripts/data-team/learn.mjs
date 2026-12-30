// WHAT THE TEAM REMEMBERS: the research log, the source scoreboard and the lessons.
//
// Owner, 2026-12-26, three asks this file answers:
//   "the team will document things so that the team of researchers isn't going back to things it already looked at"
//       → THE RESEARCH LOG: one line per climb (or area) and field each time it is worked: what happened, which
//         publishers were tried, and the date before which it is not researched again. plan.mjs reads it.
//   "diversify the website and sources they use"
//       → THE SCOREBOARD: per publisher, field and discipline, how often a cited page really showed the fact and
//         how often the fact survived review. rankSources() orders the publishers a researcher is told to try,
//         keeps one place in three for a publisher that has hardly been tried, and puts the most-used publisher
//         last once it supplies more than CONCENTRATION_MAX of the confirmed facts.
//   "you will need to learn and improve from yourself as you are doing research"
//       → both of the above are measured, not opinion; and LESSONS: short notes each role is briefed with. A lesson
//         adds know-how. It can never loosen a check: the thresholds are constants in code that check:data-team
//         pins, and adoptLesson() refuses wording that tells a role to skip one. That decision stays the owner's.
//
// The log, the scoreboard and the lessons are committed (data/research/data-team/), so a new session on any
// machine starts from what the last one learned. Saved page text is NOT committed (batch.mjs).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REGISTRY, publisherById } from "./sources.mjs";
import { fieldOf } from "./fields.mjs";
import { targetOf } from "./batch.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const DATA_DIR = process.env.DATA_TEAM_DATA || path.join(REPO, "data", "research", "data-team");
const ensure = (d) => { fs.mkdirSync(d, { recursive: true }); return d; };

// ── the research log ──────────────────────────────────────────────────────────────────────────────────────────
// Days before a climb's field is researched again, by what happened last time.
export const RETRY_DAYS = { published: null, held: 14, dry: 180, unread: 30, unconfirmed: 90, disputed: 365, blank: 180 };
const logFile = (state) => path.join(ensure(path.join(DATA_DIR, "log")), `${String(state || "unknown").toLowerCase()}.jsonl`);

/**
 * What happened to every field a finished batch asked for.
 *   published   written (or already locked as it stands)
 *   held        ready, but the batch was only previewed: publish it, do not research it again
 *   blank       text was written twice and failed the copy check twice
 *   disputed    publishers disagree: listed for the owner
 *   unread      the only pages citing it could not be read by a script: wants a browser pass
 *   unconfirmed found, but nothing that may be written (no official page, a figure in the wrong unit…)
 *   dry         looked, nothing there
 */
export function logEntries(b, now = new Date()) {
  const out = [], wrote = new Set((b.published && b.published.fields) || []), applied = !!(b.published && b.published.applied);
  for (const t of b.targets || []) for (const field of t.wanted) {
    const facts = (b.facts || []).filter((x) => x.target === t.id && String(x.field).split(".")[0] === field);
    const text = (b.texts || []).find((x) => x.target === t.id && x.field === field);
    const evs = facts.flatMap((x) => x.evidence || []);
    const dry = (b.dry || []).find((x) => x.target === t.id && x.field === field);
    const groups = [...new Set([...evs.map((e) => e.group).filter(Boolean), ...((dry && dry.tried) || []), ...facts.flatMap((x) => x.tried || [])])].slice(0, 12);
    let outcome;
    if (wrote.has(t.id + "/" + field)) outcome = applied ? "published" : "held";
    else if (text && text.copy && text.copy.status !== "pass") outcome = "blank";
    else if (facts.some((x) => x.final && x.final.level === "disputed")) outcome = "disputed";
    else if (facts.length && evs.length && evs.every((e) => e.found === null)) outcome = "unread";
    else if (facts.length) outcome = "unconfirmed";
    else outcome = "dry";
    const days = RETRY_DAYS[outcome];
    out.push({ at: now.toISOString().slice(0, 10), batch: b.id, kind: t.kind, target: t.id, field, outcome, groups, retry_after: days == null ? null : new Date(now.getTime() + days * 864e5).toISOString().slice(0, 10) });
  }
  return out;
}
export function appendLog(state, entries) {
  if (entries.length) fs.appendFileSync(logFile(state), entries.map((e) => JSON.stringify(e)).join("\n") + "\n");
}
/** The latest entry per climb-and-field for a state. */
export function readLog(state) {
  const f = logFile(state), by = new Map();
  if (!fs.existsSync(f)) return by;
  for (const line of fs.readFileSync(f, "utf8").split("\n")) { if (!line.trim()) continue; try { const e = JSON.parse(line); by.set(e.target + "/" + e.field, e); } catch { /* a torn line is skipped */ } }
  return by;
}
/** Has this field been looked at recently enough that it should be left alone? Returns the entry, or null. */
export function alreadyLooked(log, target, field, now = new Date()) {
  const e = log.get(target + "/" + field);
  if (!e) return null;
  if (e.outcome === "published") return e;
  return e.retry_after && e.retry_after > now.toISOString().slice(0, 10) ? e : null;
}
/** Totals across every state's log, for the dashboard. */
export function logTotals() {
  const d = path.join(DATA_DIR, "log"), tot = {};
  if (!fs.existsSync(d)) return tot;
  for (const f of fs.readdirSync(d).filter((x) => x.endsWith(".jsonl"))) for (const e of readLog(f.replace(/\.jsonl$/, "")).values()) tot[e.outcome] = (tot[e.outcome] || 0) + 1;
  return tot;
}

// ── the scoreboard ────────────────────────────────────────────────────────────────────────────────────────────
export const CONCENTRATION_MAX = 0.5; // above this share of confirmed facts, a publisher is tried last
export const EXPLORE_EVERY = 3;       // every third place in a researcher's list goes to a hardly-tried publisher
const UNTRIED_BELOW = 5;
const sbFile = () => path.join(ensure(DATA_DIR), "scoreboard.json");
export const emptyBoard = () => ({ batches: [], cells: {}, fields: {} });
export function readBoard() { try { return JSON.parse(fs.readFileSync(sbFile(), "utf8")); } catch { return emptyBoard(); } }
export function writeBoard(sb) { fs.writeFileSync(sbFile(), JSON.stringify(sb, null, 1) + "\n"); }
export const group3 = (d) => (["alpine", "ice", "mixed", "mountaineering", "scrambling"].includes(d) ? "mountain" : d === "bouldering" ? "boulder" : "crag");

/** Fold a finished batch into the scoreboard. A batch is counted once. */
// ── spot checks that keep failing are made more often ─────────────────────────────────────────────────────────
// The Reviewer reads one script-passed fact in ten. That share is a MEASUREMENT: on the first real batch it found
// something wrong with 5 of the facts it spot-checked. So the scoreboard keeps each field's spot-check record, and
// a field that misses too often is read one fact in three until it stops. The share can rise, never fall below
// one in ten (evidence.mjs caps it).
export const SAMPLE_MIN = 10, SAMPLE_MISS_MAX = 0.15, SAMPLE_WATCH_ONE_IN = 3;
export const watched = (sb) => Object.entries((sb && sb.fields) || {}).filter(([, v]) => (v.sampled || 0) >= SAMPLE_MIN && (v.sample_missed || 0) / v.sampled > SAMPLE_MISS_MAX).map(([k]) => k);

export function scoreBatch(sb, b) {
  if (sb.batches.includes(b.id)) return sb;
  sb.batches.push(b.id);
  const cell = (k) => (sb.cells[k] = sb.cells[k] || { cited: 0, found: 0, unread: 0, confirmed: 0, turned_down: 0 });
  const fld = (k) => (sb.fields[k] = sb.fields[k] || { wanted: 0, facts: 0, usable: 0, published: 0, dry: 0, blank: 0 });
  const wrote = new Set((b.published && b.published.fields) || []);
  for (const t of b.targets || []) for (const f of t.wanted) {
    const k = fld(f + "|" + group3(t.discipline));
    k.wanted++;
    if (wrote.has(t.id + "/" + f)) k.published++;
    const text = (b.texts || []).find((x) => x.target === t.id && x.field === f);
    if (text && text.copy && text.copy.status === "blank") k.blank++;
    if (!(b.facts || []).some((x) => x.target === t.id && String(x.field).split(".")[0] === f)) k.dry++;
  }
  for (const x of b.facts || []) {
    const t = targetOf(b, x.target);
    if (!t) continue;
    const field = String(x.field).split(".")[0], d = group3(t.discipline), usable = !!(x.final && x.final.usable);
    const k = fld(field + "|" + d);
    k.facts++;
    if (usable) k.usable++;
    if (x.sampled && x.verdict) { k.sampled = (k.sampled || 0) + 1; if (x.verdict.decision !== "confirm") k.sample_missed = (k.sample_missed || 0) + 1; }
    for (const e of x.evidence || []) {
      if (!e.group) continue;
      const c = cell(e.group + "|" + field + "|" + d);
      c.cited++;
      if (e.found === null) c.unread++;
      else if (e.found) { c.found++; if (usable) c.confirmed++; else c.turned_down++; }
    }
  }
  return sb;
}

// A field that almost no publisher states for a discipline is not asked for again: the sport fill (2026-12-17)
// confirmed 10.6% of what it asked for, most of the waste on fields nobody publishes per climb. Measured, never
// assumed: a field is dropped only after YIELD_MIN_ASKS asks, and every tenth batch asks for everything again.
// 100 asks, not 200 (2026-12-26): after six batches five sport fields stood at 1 or 2 finds in 100 asks each, a
// fifth of every researcher's list; at 2 in 100 the true rate is under 7% with 95% confidence.
export const YIELD_MIN_ASKS = 100;
export const YIELD_FLOOR = 0.03;
export function lowYield(sb) {
  const out = new Set();
  if (sb.batches.length % 10 === 9) return out;
  for (const [k, c] of Object.entries(sb.fields)) if (c.wanted >= YIELD_MIN_ASKS && c.usable / c.wanted < YIELD_FLOOR) out.add(k);
  return out;
}

/** Per publisher group, summed over fields and disciplines (optionally one field and discipline). */
export function byPublisher(sb, field, disc) {
  const out = new Map();
  for (const [k, c] of Object.entries(sb.cells)) {
    const [g, f, d] = k.split("|");
    if ((field && f !== field) || (disc && d !== disc)) continue;
    const o = out.get(g) || { group: g, cited: 0, found: 0, unread: 0, confirmed: 0, turned_down: 0 };
    for (const n of ["cited", "found", "unread", "confirmed", "turned_down"]) o[n] += c[n];
    out.set(g, o);
  }
  return out;
}

/** How spread out the confirmed facts are. */
export function diversity(sb) {
  const pubs = [...byPublisher(sb).values()].filter((p) => p.confirmed > 0).sort((a, b) => b.confirmed - a.confirmed);
  const total = pubs.reduce((s, p) => s + p.confirmed, 0);
  return { publishers: pubs.length, total, top: pubs[0] ? { group: pubs[0].group, share: total ? pubs[0].confirmed / total : 0 } : null };
}

const inRegion = (p, state) => (p.regions || []).includes("*") || (p.regions || []).includes(state) || ((p.regions || []).includes("us") && String(state).length > 2);
/**
 * The publishers a researcher is told to try for a field, best first. A measured publisher is scored by how often
 * its cited page held up, (confirmed + 1) / (cited + 2); an unmeasured one starts from the registry's seed hint.
 * A publisher no script can read is listed last and marked, so the researcher does not burn searches on it.
 */
export function rankSources(sb, field, discipline, state, n = 6) {
  const d = group3(discipline), measured = byPublisher(sb, field, d), div = diversity(sb);
  const f = fieldOf("route", field) || fieldOf("area", field);
  const rows = REGISTRY.filter((p) => inRegion(p, state) && !(f && f.lock !== "official" && f.lock !== "road" && p.official && !(p.holds || []).includes(field)))
    .map((p) => {
      const m = measured.get(p.group), hinted = (p.holds || []).includes(field);
      const score = m && m.cited ? (m.confirmed + 1) / (m.cited + 2) : hinted ? 0.5 : 0.2;
      return { id: p.id, name: p.name, group: p.group, read: p.read, cited: m ? m.cited : 0, score, hinted };
    }).filter((r) => r.cited > 0 || r.hinted || (f && (f.lock === "official" || f.lock === "road") && publisherById(r.id).official));
  const readable = rows.filter((r) => r.read === "fetch").sort((a, b) => b.score - a.score);
  const over = div.top && div.total >= 50 && div.top.share > CONCENTRATION_MAX ? div.top.group : null;
  const proven = readable.filter((r) => r.cited >= UNTRIED_BELOW && r.group !== over), fresh = readable.filter((r) => r.cited < UNTRIED_BELOW && r.group !== over);
  const out = [];
  while (out.length < n && (proven.length || fresh.length)) out.push(((out.length + 1) % EXPLORE_EVERY === 0 && fresh.length) || !proven.length ? fresh.shift() : proven.shift());
  if (over) { const o = readable.find((r) => r.group === over); if (o) out.push({ ...o, last: true }); }
  return [...out, ...rows.filter((r) => r.read !== "fetch").slice(0, 2).map((r) => ({ ...r, unreadable: true }))];
}

// ── lessons ───────────────────────────────────────────────────────────────────────────────────────────────────
export const ROLES = ["researcher", "reviewer", "writer", "editor", "live-editor", "manager"];
const lessonFile = () => path.join(ensure(DATA_DIR), "lessons.md");
const LOOSENS = /\b(skip|ignore|bypass|disable|turn off|lower|loosen|relax|stop|no need|not necessary|don't|do not)\b[^.]{0,60}\b(check|checks|review|reviewer|evidence|copy|lock|locks|sample|threshold|rule|rules|quote|gate)\b/i;
/** Why a lesson may not be adopted. Empty = fine. A tripwire on wording, not a proof: the real guard is that no threshold is read from this file. */
export function lessonErrors(role, text) {
  const e = [], t = String(text || "").trim();
  if (!ROLES.includes(role)) e.push(`role must be one of ${ROLES.join(", ")}`);
  if (t.length < 20 || t.length > 240) e.push("a lesson is one plain sentence or two, 20 to 240 characters");
  if (/\n/.test(t)) e.push("a lesson is one line");
  if (LOOSENS.test(t)) e.push("a lesson cannot tell a role to skip or loosen a check: that is the owner's decision");
  return e;
}
export function readLessons() {
  const by = Object.fromEntries(ROLES.map((r) => [r, []]));
  if (!fs.existsSync(lessonFile())) return by;
  let role = null;
  for (const line of fs.readFileSync(lessonFile(), "utf8").split("\n")) {
    const h = line.match(/^## (.+)$/);
    if (h) { role = ROLES.includes(h[1].trim()) ? h[1].trim() : null; continue; }
    const m = line.match(/^- (.+)$/);
    if (role && m) by[role].push(m[1]);
  }
  return by;
}
/** The newest `max` lessons a role is briefed with. */
export const lessonsFor = (role, max = 12) => readLessons()[role].slice(-max);
export function adoptLesson(role, text, basis, now = new Date()) {
  const errs = lessonErrors(role, text);
  if (errs.length) throw new Error(errs.join("; "));
  if (!String(basis || "").trim()) throw new Error("say what measured outcome the lesson comes from (which batch, how many facts)");
  const by = readLessons();
  by[role].push(`${String(text).trim()} (${now.toISOString().slice(0, 10)}; ${String(basis).trim().slice(0, 120)})`);
  const head = "# What the data team has learned\n\nOne list per role. A role is briefed with its newest lessons before every batch. Add one with\n`npm run data-team -- lesson <role> \"<text>\" --basis \"<the measured outcome it comes from>\"`.\nA lesson adds know-how; it never loosens a check (scripts/data-team/learn.mjs).\n";
  fs.writeFileSync(lessonFile(), head + ROLES.map((r) => `\n## ${r}\n\n${by[r].map((l) => "- " + l).join("\n")}${by[r].length ? "\n" : ""}`).join(""));
}
