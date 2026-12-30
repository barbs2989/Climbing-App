// THE EVIDENCE CHECK: a script, not an agent, decides what each researched fact is worth.
//
// Why a script (owner, 2026-12-26: "find the most efficient way of researching and reviewing"). The old pipeline had
// a second agent re-open every cited page. Most of that work is mechanical: is the fact on the page, who published
// the page, do two publishers agree. Done here it costs no tokens, is the same every time, and closes the failure
// that sank the 2026-10-29 "other sources" research (answers from memory with citations nobody opened): a fact
// whose quoted words are not on the cited page is worth nothing, whatever the agent says.
//
// The Reviewer (an agent) is then given ONLY what a script cannot judge: a page no script could read, a safety
// field resting on one publisher, a value that looks impossible, and one usable fact in SAMPLE_ONE_IN as a
// standing measure of how often this script is wrong.
//
// Levels follow .claude/skills/route-research/SKILL.md and are re-validated by validateEntry() at publish:
//   two independent publishers agree            → locked (agree-2)
//   one official page, official/road fields     → locked (official-1, expires)
//   one publisher, a `single` field, others tried → locked-1src
//   anything else found on its page             → unconfirmed (may be written, never locked)
//   publishers disagree                         → disputed (never written; listed for the owner)
// The Reviewer can lower a level or reject a fact. Nothing can raise one.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { words, fetchSourceText } from "../lib/source-overlap.mjs";
import { fieldOf, needsWriter, shapeErrors } from "./fields.mjs";
import { lookup, REGISTRY } from "./sources.mjs";
import { dir, targetOf } from "./batch.mjs";

export const SAMPLE_ONE_IN = 10; // pinned by selftest: a lesson cannot lower the share of facts a person-grade check reads
export const WINDOW = 60;        // words kept each side of a located fact, shown to the copy judge
const MISS_RETRY_DAYS = 7;

// ── the page cache: each cited page is fetched once and every later stage reads the same copy ──────────────────
const sha1 = (s) => crypto.createHash("sha1").update(s).digest("hex");
export const pageFile = (url) => path.join(dir("pages"), sha1(url) + ".txt");
export async function pageText(url, { fetchText = fetchSourceText, now = Date.now() } = {}) {
  const f = pageFile(url), miss = f + ".miss";
  if (fs.existsSync(f)) return fs.readFileSync(f, "utf8");
  if (fs.existsSync(miss) && now - fs.statSync(miss).mtimeMs < MISS_RETRY_DAYS * 864e5) return null;
  const t = await fetchText(url);
  if (t) { fs.writeFileSync(f, t); fs.writeFileSync(f + ".json", JSON.stringify({ url, at: new Date(now).toISOString() })); return t; }
  fs.writeFileSync(miss, url);
  return null;
}

// ── is the fact on the page? ──────────────────────────────────────────────────────────────────────────────────
/**
 * exact: the quoted words are on the page. near: the fact's own tokens sit together in a passage that shares most
 * of the quote's words (an agent's page reader paraphrases, so an honest quote is often a word or two off).
 * @returns {{ found: "exact"|"near", context: string }|null}
 */
export function locate(page, quote, fact) {
  const pw = words(page), q = words(quote || "");
  const ctx = (at, len) => pw.slice(Math.max(0, at - WINDOW), at + len + WINDOW).join(" ");
  if (q.length >= 3) {
    const i = (" " + pw.join(" ") + " ").indexOf(" " + q.join(" ") + " ");
    if (i >= 0) { const at = i ? pw.join(" ").slice(0, i - 1).split(" ").length : 0; return { found: "exact", context: ctx(at, q.length) }; }
  }
  const ft = [...new Set(words(String(fact ?? "")))];
  const specific = ft.length >= 2 || (ft.length === 1 && /\d/.test(ft[0]) && ft[0].length >= 3);
  if (!specific) return null;
  const key = ft.slice().sort((a, b) => b.length - a.length)[0], qs = q.filter((w) => w.length > 3);
  for (let i = 0; i < pw.length; i++) {
    if (pw[i] !== key) continue;
    const win = new Set(pw.slice(Math.max(0, i - 40), i + 41));
    if (!ft.every((w) => win.has(w))) continue;
    if (qs.length && qs.filter((w) => win.has(w)).length / qs.length < 0.6) continue;
    return { found: "near", context: ctx(i, 1) };
  }
  return null;
}

// ── do two figures agree? (tolerances: route-research SKILL.md) ───────────────────────────────────────────────
const num = (v) => { if (typeof v === "number") return v; const m = String(v ?? "").replace(/,/g, "").match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null; };
const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function months(v) {
  if (Array.isArray(v)) return new Set(v.map(Number));
  const m = String(v || "").toLowerCase().match(/[a-z]{3}/g) || [], idx = m.map((x) => MON.indexOf(x)).filter((i) => i >= 0);
  if (idx.length === 1) return new Set([idx[0] + 1]);
  if (idx.length < 2) return new Set();
  const out = new Set();
  for (let i = idx[0]; ; i = (i + 1) % 12) { out.add(i + 1); if (i === idx[idx.length - 1]) break; }
  return out;
}
const flat = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9.+/-]+/g, "");
/** A slash grade agrees with either half (5.10b/c), a range with either end (WI2-3). */
function gradeForms(g) {
  const s = flat(g), m = s.match(/^(.*?)([a-d]|\d+)[/-]([a-d]|\d+)([+-]?)$/);
  return m ? [s, m[1] + m[2], m[1] + m[3]] : [s];
}
// First-ascent names agree when the same people are named: "Donn Heller" and "Don Heller" are one climber, and a
// year or "FFA:" beside a name is not a name. Different parties (the first ascent, the first FREE ascent) do not agree.
const NOT_A_NAME = new Set("fa ffa fwa first free winter ascent ascents unknown party et al with by in solo and the of jan feb mar apr may jun jul aug sep sept oct nov dec january february march april june july august september october november december".split(" "));
export function surnames(v) {
  const out = new Set();
  for (const piece of String(v ?? "").split(/[,.;:&/()]|\band\b/i)) {
    const w = (piece.match(/[A-Za-z\u00C0-\u024F'-]{2,}/g) || []).map((x) => x.toLowerCase()).filter((x) => !NOT_A_NAME.has(x));
    if (w.length) out.add(w[w.length - 1]);
  }
  return out;
}
/**
 * A figure written with its unit ("115 ft" for a field in metres) in the field's own unit, and a compass direction
 * in letters ("west" is W). A verify batch (2026-12-30) called 13 lengths disputed because one page's "115 ft" was
 * compared, bare, with the 35 m the same line gives. A figure with no unit is taken to be in the field's own.
 */
const COMPASS = { north: "n", south: "s", east: "e", west: "w" };
export function inFieldUnit(f, v) {
  if (typeof v !== "string") return v;
  if (f.key === "aspect") return v.toLowerCase().replace(/[ -]?facing\b/g, "").replace(/north|south|east|west/g, (w) => COMPASS[w]).replace(/\b([ns])[ -]([ew])\b/g, "$1$2").trim();
  if (f.key === "prot_rating") return v.replace(/PG[ -]?13/i, "PG-13");
  const m = v.replace(/(\d),(?=\d{3}\b)/g, "$1").match(/(-?\d+(?:\.\d+)?)\s*(feet|foot|ft|'|metres|meters|metre|meter|m)(?![a-z])/i);
  if (!m) return v;
  const feet = /^(f|')/i.test(m[2]), n = Number(m[1]);
  if (/_m$/.test(f.key)) return feet ? n * 0.3048 : n;
  if (/_ft$/.test(f.key)) return feet ? n : n / 0.3048;
  return v;
}
export function agree(f, a, b) {
  if (a == null || b == null) return false;
  a = inFieldUnit(f, a); b = inFieldUnit(f, b);
  switch (f.tol) {
    case "names": { const x = surnames(a), y = surnames(b); return x.size > 0 && x.size === y.size && [...x].every((n) => y.has(n)); }
    case "pct10": { const x = num(a), y = num(b); return x != null && y != null && Math.abs(x - y) <= Math.max(0.1 * Math.max(Math.abs(x), Math.abs(y)), f.key === "length_m" ? 15 : 0); }
    case "ft20": { const x = num(a), y = num(b); return x != null && y != null && Math.abs(x - y) <= 20; }
    case "window": { const x = months(a), y = months(b); return [...x].some((m) => y.has(m)); }
    default: return f.shape === "grade" ? gradeForms(a).some((g) => gradeForms(b).includes(g)) : f.shape === "int" || f.shape === "num" ? num(a) === num(b) : flat(a) === flat(b);
  }
}

/**
 * Pure: facts for the same climb and field whose values AGREE become one fact carrying every page cited, so two
 * publishers found by two researchers (or returned as two entries) can count as two. Facts that disagree stay
 * apart, and the evidence check marks them disputed. Text facts (several per field are normal) are left alone.
 */
export function mergeAgreeing(b, facts) {
  const out = [];
  for (const x of facts) {
    const t = targetOf(b, x.target), f = t && fieldOf(t.kind, x.field);
    const valued = f && !needsWriter(f) && f.shape !== "object";
    if (valued) for (const e of x.evidence) if (e.as_value == null) e.as_value = x.value;
    const same = out.find((y) => y.target === x.target && y.field === x.field && (valued ? agree(f, y.value, x.value) : JSON.stringify(y.value) === JSON.stringify(x.value)));
    if (!same) { out.push(x); continue; }
    for (const e of x.evidence) if (!same.evidence.some((y) => y.url === e.url)) same.evidence.push(e);
    same.tried = [...new Set([...(same.tried || []), ...(x.tried || [])])];
  }
  return out;
}

// Which publisher a researcher means by an entry in `tried`: a link, a domain, or a name ("theCrag (403)").
const squash = (s) => String(s).toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, "");
export function triedGroup(s) {
  const t = String(s || "").trim();
  if (/^https?:\/\//.test(t) || /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(t)) { const l = lookup(/^https?:/.test(t) ? t : "https://" + t); return l ? l.group : null; }
  const n = squash(t);
  if (n.length < 3) return null;
  const p = REGISTRY.find((x) => squash(x.name) === n || x.id === n || n.startsWith(squash(x.name)));
  return p ? p.group : n;
}

// ── does the quote SHOW the value? ────────────────────────────────────────────────────────────────────────────
// Finding a quote on its page proves the page says the quote. It does not prove the quote says the VALUE: that
// link was the researcher's word. The first real batch (2026-12-26) had six sport climbs about to get a "first
// free ascent" from a line that reads only "FA:", and a season of "Dec-Feb and Jun-Aug" read out of "a good
// place to climb in the winter or summer". So wherever a script CAN read the value in the quoted words, it does:
// a figure (in either unit, or spelled out), every surname, the word "free" for a free ascent. A quote that does
// not show the value counts for nothing toward a lock, and when no quote shows it the fact goes to the Reviewer.
const COUNT = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const SAYS = {
  ffa: [/\bffa\b|first free|free ascent|\bfreed\b|free climbed|went free/i, "the quote does not say it was the first FREE ascent"],
  fwa: [/\bfwa\b|winter/i, "the quote does not say it was a WINTER ascent"],
};
/** Why a script cannot see `value` in the words quoted, or null (it can, or this kind of value is not one a script reads). */
export function quoteDoubt(f, value, quotes) {
  const text = (Array.isArray(quotes) ? quotes : [quotes]).filter(Boolean).join(" \n ");
  const says = SAYS[f.key];
  if (says && !says[0].test(text)) return says[1];
  if (f.tol === "names") {
    // Split on anything that is not a letter: "J.Achey" names Achey.
    const have = new Set(text.toLowerCase().match(/[a-z\u00c0-\u024f'-]{2,}/g) || []), missing = [...surnames(value)].filter((n) => !have.has(n));
    return surnames(value).size && !missing.length ? null : `the quote does not name ${missing.join(", ") || "anyone"}`;
  }
  if (f.key === "season_months") {
    const m = [...months(value)].sort((a, b) => a - b);
    const gaps = m.filter((x, i) => ((m[(i + 1) % m.length] - x + 12) % 12 || 12) > 1).length;
    return m.length && gaps <= 1 ? null : "a season with a gap in it: read what the page means";
  }
  if (f.shape === "int" || f.shape === "num") {
    const v = num(value);
    if (v == null) return "not a figure";
    // Thousands commas go; a grade (5.10a) is not a figure and would read as "5.1".
    const flat_ = text.toLowerCase().replace(/(\d),(?=\d{3}\b)/g, "$1").replace(/\b5\.\d{1,2}[a-d]?[+-]?/g, " "), nums = (flat_.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    if (nums.some((n) => n === v || Math.round(n) === v)) return null;
    if (/_m$/.test(f.key) && nums.some((n) => Math.abs(n * 0.3048 - v) <= Math.max(1.5, 0.03 * v))) return null;
    if (/_ft$/.test(f.key) && nums.some((n) => Math.abs(n / 0.3048 - v) <= Math.max(5, 0.01 * v))) return null;
    if (/_min$/.test(f.key) && /hour|hr/.test(flat_) && nums.some((n) => n * 60 === v)) return null;
    if (Number.isInteger(v) && v >= 0 && v <= 20 && new RegExp(`\\b${COUNT[v]}\\b`).test(flat_)) return null;
    return `the quote does not show the figure ${v}`;
  }
  return null;
}

// ── what one fact is worth ────────────────────────────────────────────────────────────────────────────────────
const sampled = (id, batch, oneIn = SAMPLE_ONE_IN) => parseInt(sha1(batch + ":" + id).slice(0, 8), 16) % Math.min(SAMPLE_ONE_IN, Math.max(1, oneIn)) === 0;
const plusDays = (now, d) => new Date(now + d * 864e5).toISOString();

/**
 * Pure: the evidence items already carry found / group / official (set by checkBatch from the page and the
 * registry, never by an agent). Returns what to store on the fact.
 */
export function judgeFact(f, fact, { batch = "", now = Date.now(), route = false, oneIn = SAMPLE_ONE_IN } = {}) {
  const evs = fact.evidence || [], found = evs.filter((e) => e.found), unread = evs.filter((e) => e.found === null);
  const valued = !needsWriter(f) && f.shape !== "object";
  const out = (level, pre, why, extra = {}) => ({ level, method: extra.method || (new Set(found.map((e) => e.group)).size >= 2 ? "agree-2" : "single-source"), pre, needs_review: why || null, ...extra });
  if (valued) { const se = shapeErrors(f, fact.value); if (se.length) return out("unconfirmed", "no", null, { why: se[0] }); }
  // Mountain Project works its elevations out from its own map pins, and its pins are never evidence here.
  if (f.key === "elevation_ft" && evs.length && evs.every((e) => e.group === "mountainproject")) return out("unconfirmed", "no", null, { why: "an elevation only Mountain Project gives comes from its own pin" });
  if (!found.length) return unread.length ? out("unconfirmed", "needs", "no script could read the cited page") : out("unconfirmed", "no", null, { why: "the cited page does not show this fact" });
  const claimed = valued ? found.filter((e) => agree(f, e.as_value, fact.value)) : found;
  const against = valued ? found.filter((e) => e.as_value != null && !agree(f, e.as_value, fact.value)) : [];
  if (against.length) return out("disputed", "no", null, { why: "publishers disagree: " + against.map((e) => `${e.publisher} says ${e.as_value}`).join("; ") });
  if (!claimed.length) return out("unconfirmed", "no", null, { why: "no cited page gives the figure in this field's unit" });
  // Only a quote that SHOWS the value backs it. None does: the Reviewer reads the page, and nothing locks.
  const backing = valued ? claimed.filter((e) => !quoteDoubt(f, fact.value, e.quote)) : claimed;
  if (!backing.length) return out("unconfirmed", "needs", quoteDoubt(f, fact.value, claimed.map((e) => e.quote)) || quoteDoubt(f, fact.value, claimed[0].quote), { method: "single-source" });
  const groups = new Set(backing.map((e) => e.group).filter((g) => !(f.key === "elevation_ft" && g === "mountainproject"))).size, official = backing.some((e) => e.official);
  let r;
  if (f.lock === "official" || f.lock === "road") {
    r = official ? out("locked", "usable", null, { method: "official-1", expires_at: plusDays(now, f.lock === "road" ? 90 : 365) })
      : backing.some((e) => e.known === false) ? out("unconfirmed", "needs", "is this the land manager's own page? The team has not classified this site")
      : out("unconfirmed", "no", null, { why: "no official page states it" });
  } else if (f.lock === "never") {
    r = out("unconfirmed", f.safety && groups < 2 ? "needs" : "usable", f.safety && groups < 2 ? "safety field resting on one publisher" : null);
  } else if (groups >= 2) {
    r = out("locked", "usable", null, { method: "agree-2" });
  } else {
    const tried = new Set((fact.tried || []).map(triedGroup).filter((g) => g && !backing.some((e) => e.group === g))).size;
    // A `single` field is one the owner lets one publisher settle (an anchor from Mountain Project alone), so it
    // is not sent to the Reviewer for resting on one publisher. Every other safety field is.
    const toReviewer = f.safety && !f.single, why = toReviewer ? "safety field resting on one publisher" : null;
    r = f.single && tried >= 2 ? out("locked-1src", toReviewer ? "needs" : "usable", why, { method: "single-source" })
      : out("unconfirmed", toReviewer ? "needs" : "usable", why, { method: "single-source" });
  }
  // A quote can be word for word on a page that is about the climb next door. A script cannot read what a page is
  // about, but it can see that none of the pages so much as names this climb: then the Reviewer reads it.
  if (r.pre === "usable" && route && f.focus !== "official" && !found.some((e) => e.names !== false)) { r.pre = "needs"; r.needs_review = "no cited page names this climb"; }
  if (r.pre === "usable" && sampled(fact.id, batch, oneIn)) { r.needs_review = "sample"; r.sampled = true; }
  return r;
}

/**
 * Why an answer is not taken at all, or null. Asked when the answers are READ IN (`take research`), so the
 * research stamp covers exactly the facts that go on. Dropping one later, in the evidence step, changed what
 * that stamp had signed and the batch refused to move: the first real batch (2026-12-26) stopped on one answer
 * for a field that was already filled.
 */
export function refusal(b, fact) {
  const t = targetOf(b, fact.target), f = t && fieldOf(t.kind, fact.field);
  if (!t) return "not a climb or area in this batch";
  if (!f) return "not a field the team handles";
  if (f.write === "open-data") return "a position: placed by the open-data pass, not by web research";
  if (!t.wanted.includes(f.key)) return "this field was not asked for (it is filled, locked or not shown on this climb)";
  return null;
}

/** Fetch every cited page once, mark each evidence item, judge each fact. Mutates and returns the batch. */
export async function checkBatch(b, { fetchText, now = Date.now(), log = () => {}, oneIn = () => SAMPLE_ONE_IN } = {}) {
  b.rejected = b.rejected || [];
  const keep = [];
  for (const fact of b.facts || []) {
    const t = targetOf(b, fact.target), f = t && fieldOf(t.kind, fact.field);
    const drop = (why) => b.rejected.push({ id: fact.id, target: fact.target, field: fact.field, why });
    if (!t) { drop("not a climb or area in this batch"); continue; }
    if (!f) { drop("not a field the team handles"); continue; }
    if (f.write === "open-data") { drop("a position: placed by the open-data pass, not by web research"); continue; }
    if (!t.wanted.includes(f.key)) { drop("this field was not asked for (it is filled, locked or not shown on this climb)"); continue; }
    for (const e of fact.evidence || []) {
      const src = lookup(e.url);
      if (!src) { e.found = false; continue; }
      Object.assign(e, { publisher: src.id, group: src.group, official: src.official, known: src.known });
      const page = await pageText(e.url, { fetchText, now });
      if (page == null) { e.found = null; log(`unread ${e.url}`); continue; }
      const hit = locate(page, e.quote, e.fact ?? fact.value);
      e.found = hit ? hit.found : false;
      if (hit) e.context = hit.context;
      if (t.kind === "route") { const pw = new Set(words(page)), nw = words(t.name).filter((w) => w.length > 1); e.names = nw.length > 0 && nw.every((w) => pw.has(w)); }
    }
    Object.assign(fact, judgeFact(f, fact, { batch: b.id, now, route: t.kind === "route", oneIn: oneIn(t, f) }));
    keep.push(fact);
  }
  b.facts = keep;
  // Publishers that disagree are found ACROSS facts too: a researcher returns each side as its own fact.
  const sides = new Map();
  for (const x of keep) {
    const t = targetOf(b, x.target), f = fieldOf(t.kind, x.field);
    if (needsWriter(f) || f.shape === "object" || !(x.evidence || []).some((e) => e.found)) continue;
    const k = x.target + "|" + x.field;
    if (!sides.has(k)) sides.set(k, []);
    sides.get(k).push(x);
  }
  for (const list of sides.values()) {
    if (list.length < 2) continue;
    const said = list.map((x) => `${[...new Set(x.evidence.filter((e) => e.found).map((e) => e.publisher))].join(" and ")} say ${JSON.stringify(x.value)}`).join("; ");
    for (const x of list) Object.assign(x, { level: "disputed", pre: "no", needs_review: null, sampled: undefined, why: "publishers disagree: " + said });
  }
  return b;
}

/**
 * Fold the Reviewer's verdicts in, by fixed rules. A missing verdict leaves a fact that NEEDED one unusable
 * (unverified is not confirmed); a sampled fact with no verdict stays as the script judged it.
 * verdicts: [{ id, decision: "confirm"|"downgrade"|"reject", page_shows?: boolean, reason?: string }]
 */
/**
 * ONE QUESTION, ONE ANSWER. The same value for the same field at the same crag, resting on the same quotes, is
 * one question for the Reviewer however many climbs carry it (a land manager, a permit, the rock). The first
 * copy that needs a reviewer stands for the rest, and its verdict is the verdict on every copy. The first real
 * batch (2026-12-26) asked for the same rock type nine times and would have sampled one permit sentence twenty.
 */
const reviewKey = (b, x) => { const t = targetOf(b, x.target) || {}; return [t.kind === "area" ? t.id : t.area_id, x.field, JSON.stringify(x.value), (x.evidence || []).map((e) => e.url + "#" + e.quote).sort().join("|")].join("\u0001"); };
// The same without the crag: the same words from the same page, used for a neighbouring crag.
const claimKey = (x) => [x.field, JSON.stringify(x.value), (x.evidence || []).map((e) => e.url + "#" + e.quote).sort().join("|")].join("\u0001");
export function reviewReps(b) {
  const first = new Map(), members = new Map(), rep = new Map();
  for (const x of b.facts || []) { const k = reviewKey(b, x); members.set(k, [...(members.get(k) || []), x]); if (x.needs_review && !first.has(k)) first.set(k, x); }
  for (const x of b.facts || []) { const k = reviewKey(b, x); rep.set(x.id, { rep: first.get(k) || null, members: members.get(k) }); }
  return rep;
}

export function applyVerdicts(b, verdicts) {
  const by = new Map((verdicts || []).map((v) => [v.id, v])), reps = reviewReps(b);
  // A DOUBT TRAVELS, A YES DOES NOT. A confirm may rest on the page naming that crag, so it stays at the crag. A
  // doubt covers every crag resting on the same words: on 2026-12-30 a "no entrance fee" the Reviewer had lowered
  // at one Indian Creek wall (the page goes on to list paid permits) was about to be written at the next one.
  const doubts = new Map();
  for (const x of b.facts || []) { const v = by.get(x.id); if (v && (v.decision === "reject" || v.decision === "downgrade") && !doubts.has(claimKey(x))) doubts.set(claimKey(x), v); }
  for (const fact of b.facts || []) {
    const t = targetOf(b, fact.target), f = t && fieldOf(t.kind, fact.field), rep = (reps.get(fact.id) || {}).rep;
    const v = by.get(fact.id) || (rep && by.get(rep.id)) || doubts.get(claimKey(fact)) || null;
    fact.verdict = v && ["confirm", "downgrade", "reject"].includes(v.decision) ? { decision: v.decision, page_shows: !!v.page_shows, reason: String(v.reason || "").slice(0, 300) } : null;
    let usable = fact.pre === "usable", level = fact.level;
    if (fact.pre === "no") usable = false;
    else if (fact.needs_review || v) {
      const d = fact.verdict && fact.verdict.decision;
      if (d === "reject") usable = false;
      // NOTHING A REVIEWER DOUBTED IS WRITTEN (owner, 2026-12-26: "correct and accurate data"). A lowered fact used
      // to be written when it was not a safety field; the first real batch would have filed a rock type the
      // reviewer had found contradicted on the same site. Lowered and turned down differ only in the log.
      else if (d === "downgrade") { level = level === "disputed" ? level : "unconfirmed"; usable = false; }
      else if (d === "confirm") {
        // A page only the Reviewer read can support writing a fact, never locking one: no script saw it.
        if (!(fact.evidence || []).some((e) => e.found)) { usable = fact.verdict.page_shows; level = "unconfirmed"; } else usable = true;
      } else usable = fact.pre === "usable" && (!fact.needs_review || !!fact.sampled);
    }
    fact.final = { usable, level: usable ? level : level === "disputed" ? "disputed" : "unconfirmed", method: fact.method, expires_at: fact.expires_at || null };
  }
  return b;
}

/** The facts the Reviewer is asked about, with what it needs and nothing else. */
export const reviewList = (b, reps = reviewReps(b)) => (b.facts || []).filter((x) => x.needs_review && reps.get(x.id).rep === x).map((x) => {
  const t = targetOf(b, x.target), all = reps.get(x.id).members.map((m) => (targetOf(b, m.target) || {}).name).filter(Boolean);
  return { id: x.id, climb: [all.length > 1 ? `${all.length} climbs (${all.slice(0, 12).join("; ")})` : t.name, t.area_name, t.region, String(t.state || "").split("_").map((w) => (w.length <= 2 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1))).join(" ")].filter(Boolean).join(", "), field: x.field, value: x.value, why: x.needs_review,
    evidence: (x.evidence || []).map((e) => ({ url: e.url, quote: e.quote, fact: e.fact, script_read: e.found === null ? "could not read" : e.found ? "found" : "not found" })) };
});
