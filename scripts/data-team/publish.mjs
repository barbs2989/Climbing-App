// THE PUBLISHER: the only step that writes to the database, and it is a script following fixed rules.
//
// It writes nothing of its own. Every column goes through the repo's two guarded writers:
//   enrich:apply (scripts/enrich-approach-rappel-bivy.mjs)  area asserted, lock refusal, copy check against the
//                                                           saved pages, one row at a time, re-read and compared
//   runDataJob   (scripts/lib/data-job.mjs)                 `expect` proves the row, undo file, re-read and compared
// and it previews unless told --apply.
//
// Rules it holds (v1):
//   * A batch missing a stage stamp, or changed after a stage checked it, is refused (batch.mjs).
//   * FILL ONLY BLANKS. A value already on a page is never changed by the team. runDataJob's `expect` carries the
//     blank the planner saw, so a value a climber added since then stops the write.
//   * On the verify line nothing is written to a page: a live value two publishers confirm is LOCKED as it stands
//     (a ledger-only entry), and one they contradict is listed for the owner.
//   * A fact is recorded in the ledger at the level the evidence check gave it, and only if validateEntry() (the
//     rule enrich:apply enforces) accepts it; otherwise it is recorded as unconfirmed or not at all.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runDataJob } from "../lib/data-job.mjs";
import { validateEntry, NEVER_LOCK } from "../lib/research-ledger.mjs";
import { fieldOf, needsWriter, shapeErrors, numberPitches } from "./fields.mjs";
import { agree, pageFile, quoteDoubt } from "./evidence.mjs";
import { stampErrors, stamp, dir } from "./batch.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ENRICH = path.join(ROOT, "scripts", "enrich-approach-rappel-bivy.mjs");
const clip = (s, n = 24) => String(s).split(/\s+/).slice(0, n).join(" ");
/** Object parts that hold a remark, not a value: two confirmed ones are both true, so both are kept. */
const ADDS_UP = new Set(["closures", "driveNote", "notes"]);
const show = (v) => { const s = typeof v === "string" ? v : JSON.stringify(v); return s.length > 80 ? s.slice(0, 77) + "..." : s; };

/** The ledger entry for one published field, or null when there is nothing the ledger will accept. */
export function ledgerEntry(f, value, facts, now = new Date()) {
  if (f.on !== "route" || !facts.length) return null;
  const seen = new Set(), evidence = [];
  for (const e of facts.flatMap((x) => x.evidence || [])) {
    if (!e.found || seen.has(e.url)) continue;
    seen.add(e.url);
    evidence.push({ url: e.url, fact: clip(e.fact ?? e.as_value ?? show(value)), retrieved_at: now.toISOString().slice(0, 10), ...(e.official ? { official: true } : {}) });
  }
  if (!evidence.length) return null;
  // TEXT NEVER LOCKS HERE. Two pages can each hold a fact's quote without saying the same thing, and a script cannot
  // compare two sentences the way it compares two figures. A written field is recorded with its pages and stays open.
  const levels = facts.map((x) => x.final.level), lockable = f.lock !== "never" && !NEVER_LOCK.has(f.key) && !needsWriter(f);
  let level = !lockable ? "unconfirmed" : levels.every((l) => l === "locked") ? "locked" : facts.length === 1 && levels[0] === "locked-1src" ? "locked-1src" : "unconfirmed";
  const entry = { field: f.key, value, method: level === "locked-1src" ? "single-source" : facts[0].final.method || "single-source", level, evidence };
  const exp = facts.map((x) => x.final.expires_at).filter(Boolean).sort()[0];
  if (exp && level === "locked") entry.expires_at = exp;
  if (validateEntry(entry, now).length) { level = "unconfirmed"; Object.assign(entry, { level, method: "single-source" }); delete entry.expires_at; }
  return validateEntry(entry, now).length ? null : entry;
}

/**
 * Pure: turn a checked batch into what would be written.
 * @returns {{ enrich: Record<string, any>, ledgerOnly: Record<string, any>, routeJob: any[], areaJob: any[], fields: string[], parked: {target:string, field:string, why:string}[], counts: Record<string, number> }}
 */
export function buildPublish(b, { now = new Date() } = {}) {
  const out = { enrich: {}, ledgerOnly: {}, routeJob: [], areaJob: [], fields: [], parked: [], held: [], counts: { written: 0, locked: 0, confirmed_live: 0, blank: 0, needs_you: 0, held: 0 } };
  const usable = (b.facts || []).filter((x) => x.final && x.final.usable), byId = new Map((b.facts || []).map((x) => [x.id, x]));
  const job = (list, id, expect, set) => { let r = list.find((x) => x.id === id); if (!r) list.push(r = { id, expect: {}, set: {} }); Object.assign(r.expect, expect); Object.assign(r.set, set); };
  const enrichOf = (bag, t) => (bag[t.id] = bag[t.id] || { area: t.area_id, review: { sources: [], source_texts: {}, confidence: "data team " + b.id } });
  const cite = (e, facts) => { for (const ev of facts.flatMap((x) => x.evidence || [])) if (ev.found && !e.review.sources.includes(ev.url)) { e.review.sources.push(ev.url); if (fs.existsSync(pageFile(ev.url))) e.review.source_texts[ev.url] = pageFile(ev.url); } };
  for (const t of b.targets || []) for (const key of t.wanted) {
    // THE MANAGER'S HOLD (cli `hold`): a fact, or one part of an object, kept out of the write and listed for the owner.
    const holds = (b.holds || []).filter((h) => h.target === t.id && String(h.field).split(".")[0] === key);
    const f = fieldOf(t.kind, key), mine = usable.filter((x) => x.target === t.id && String(x.field).split(".")[0] === key && !holds.some((h) => h.field === key || h.field === x.field));
    const park = (why) => { out.parked.push({ target: t.id, field: key, why }); out.counts.needs_you++; };
    for (const h of holds) out.parked.push({ target: t.id, field: h.field, why: "held back: " + h.why });
    if (holds.length) out.counts.needs_you++;
    if (holds.length && !mine.length) continue;
    const disputed = (b.facts || []).find((x) => x.target === t.id && String(x.field).split(".")[0] === key && x.level === "disputed");
    if (disputed) { park(disputed.why || "publishers disagree"); continue; }
    if (b.line === "verify") {
      if (!mine.length) continue;
      const stored = (t.stored || {})[key], x = mine[0];
      // A stored first-ascent line often carries the free ascent after it ("A. Climber, 1975. FFA: B. Other"):
      // only the part before that is the first ascent, and only that is compared.
      const held = key === "fa" && typeof stored === "string" ? stored.split(/[\s.,;(]*\bF[FW]A\b/i)[0] : stored;
      if (needsWriter(f) || f.shape === "object") continue; // prose is not compared by a script
      // A count below the field's own floor (0 pitches, the catalog's default on 185,000 climbs) is nothing recorded,
      // not a figure a publisher can disagree with.
      if (f.shape === "int" && f.min >= 1 && typeof stored === "number" && stored < f.min) continue;
      // A name the page holds with more after it (a date, "lot on Gorge Road") is the same name, not a difference.
      const flat = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const within = (key === "fa" || key === "parking_name") && typeof held === "string" && typeof x.value === "string" && flat(x.value).length >= 8 && flat(held).startsWith(flat(x.value));
      if (!within && !agree(f, x.value, held)) { park(`the page holds ${show(stored)}; ${new Set((x.evidence || []).filter((e) => e.found).map((e) => e.group)).size} publisher(s) say ${show(x.value)}`); continue; }
      out.counts.confirmed_live++;
      const le = t.kind === "route" && ledgerEntry(f, stored, [x], now);
      if (le && le.level !== "unconfirmed") { const e = enrichOf(out.ledgerOnly, t); (e.ledger = e.ledger || []).push(le); out.counts.locked++; out.fields.push(t.id + "/" + key); }
      continue;
    }
    let value, behind = mine;
    if (needsWriter(f)) {
      const text = (b.texts || []).find((x) => x.target === t.id && x.field === key);
      if (!text) continue;
      if (!text.copy || text.copy.status !== "pass") { out.counts.blank++; continue; }
      value = text.value; behind = (text.facts_used || []).map((id) => byId.get(id)).filter((x) => x && x.final && x.final.usable);
      // EVERY WORD MUST BE OUR OWN, AND THAT MUST BE CHECKABLE. A text whose facts all rest on pages no script could
      // read was never compared with its source: the editor had no passage and enrich:apply had no URL
      // (dt-2026-12-27-fill-007, two climbs). It is held back, not written on trust.
      if (!behind.some((x) => (x.evidence || []).some((e) => e.found))) { out.held.push({ target: t.id, field: key, why: "its source pages could not be read by a script, so the text was never compared with them" }); out.counts.held++; continue; }
      // A SCRAMBLE IS NEVER ROPED, and a Class 1-3 route carries no rope (the mountaineering rule). A gear line that
      // tells a scrambler to bring one is held back, whatever a source says.
      if ((t.discipline === "scrambling" || /^class\s*[1-3]\b/i.test(String(t.grade || ""))) && ["what_to_bring", "detailed_rack", "pro_tips", "rope_note"].includes(key) && /\b(rope|rappel|belay|harness)/i.test(JSON.stringify(value))) { out.held.push({ target: t.id, field: key, why: "it tells a scrambler to bring a rope; a scramble is never roped" }); out.counts.held++; continue; }
    } else if (f.shape === "object") {
      value = {};
      // TWO CONFIRMED FACTS FOR ONE PART. The last one used to win unseen: "closed to the public during the releases"
      // was replaced by "releases are court-mandated", and 20 pages would have lost the closure (dt-2026-12-30-fill-008).
      // Free-text notes add up, so they are joined; any other part with two values is left out and listed.
      const parts = {};
      for (const x of mine) { const k = String(x.field).split(".")[1]; if (k && f.keys.includes(k) && !(parts[k] = parts[k] || []).some((v) => JSON.stringify(v) === JSON.stringify(x.value))) parts[k].push(x.value); }
      for (const [k, vals] of Object.entries(parts)) {
        if (vals.length === 1) value[k] = vals[0];
        else if (ADDS_UP.has(k)) value[k] = vals.join("; ");
        else { out.parked.push({ target: t.id, field: `${key}.${k}`, why: `${vals.length} different values were confirmed: ${vals.map(show).join(" / ")}` }); out.counts.needs_you++; }
      }
      if (!Object.keys(value).length) continue;
    } else {
      const vals = [...new Map(mine.map((x) => [JSON.stringify(x.value), x])).values()];
      if (!vals.length) continue;
      if (vals.length > 1) { park(`${vals.length} different values were confirmed: ${vals.map((x) => show(x.value)).join(" / ")}`); continue; }
      value = vals[0].value;
      // THE LAST LOOK. A batch checked under yesterday's rules is held to today's: a value no quote shows is not
      // written unless a reviewer read the page and confirmed it. Holding back is always allowed; this never adds.
      const x = vals[0], doubt = quoteDoubt(f, x.value, (x.evidence || []).filter((e) => e.found).map((e) => e.quote));
      if (doubt && !(x.verdict && x.verdict.decision === "confirm")) { out.held.push({ target: t.id, field: key, why: doubt }); out.counts.held++; continue; }
      // Two publishers lock a value only when each one's quote shows it.
      const shownBy = new Set((x.evidence || []).filter((e) => e.found && !quoteDoubt(f, x.value, e.quote)).map((e) => e.group)).size;
      if (x.final.method === "agree-2" && shownBy < 2) behind = [{ ...x, final: { ...x.final, level: "unconfirmed", method: "single-source" } }];
    }
    if (key === "pitch_detail") value = numberPitches(value);
    // A LINE OF NAMES CANNOT BE REWORDED. enrich:apply refuses any string that shares eight words in a row with its
    // source, and four climbers' names are eight words: it refused a whole batch for one first-ascent line
    // (dt-2026-12-27-fill-002). Such a line is parked for the owner here, so the rest of the batch still goes.
    if (["fa", "ffa", "fwa"].includes(key) && typeof value === "string" && value.toLowerCase().replace(/[^a-z0-9.+'/]+/g, " ").trim().split(" ").length >= 8) { park("a line of eight or more name words is refused by the copied-text rule; it needs the owner to enter it"); continue; }
    const se = shapeErrors(f, value);
    if (se.length) { park(se[0]); continue; }
    const le = ledgerEntry(f, value, behind, now), was = (t.was || {})[key] ?? null;
    if (f.write === "enrich" || f.write === "enrich-key") {
      const e = enrichOf(out.enrich, t);
      if (f.write === "enrich") (e.set = e.set || {})[key] = value; else e[key] = value;
      if (le) (e.ledger = e.ledger || []).push(le);
      cite(e, behind);
    } else if (f.write === "job") {
      job(out.routeJob, t.id, { name: t.name, area_id: t.area_id, [key]: was }, { [key]: value });
      if (le) { const e = enrichOf(out.ledgerOnly, t); (e.ledger = e.ledger || []).push(le); }
    } else if (f.write === "area") {
      job(out.areaJob, t.id, { name: t.name, [key]: was }, { [key]: value });
    } else { park("a classification: the team reports it and the owner decides"); continue; }
    out.fields.push(t.id + "/" + key);
    out.counts.written++;
    if (le && le.level !== "unconfirmed") out.counts.locked++;
  }
  return out;
}

const runEnrich = (file, apply, print) => {
  const r = spawnSync(process.execPath, [ENRICH, "--from", file, ...(apply ? ["--pace", "1000"] : ["--dry"])], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const outText = (r.stdout || "") + (r.stderr || "");
  outText.split("\n").filter((l) => /REFUSING|refus|warn |skip |error|FAILED|mismatch/i.test(l)).slice(0, 40).forEach((l) => print("  " + l.trim()));
  return { code: r.status, tail: outText.split("\n").slice(-12).join("\n") };
};

/** Everything a batch is about to write, each value beside the words it rests on: what the last reader reads. */
export function readingSheet(b, fields) {
  const facts = new Map((b.facts || []).map((f) => [f.id, f])), names = new Map((b.targets || []).map((t) => [t.id, `${t.name} [${t.kind}${t.grade ? ", " + t.grade : ""}] ${t.area_name || ""}`.trim()]));
  const quotes = (f) => (f.evidence || []).filter((e) => e.found !== false).map((e) => `      "${String(e.quote || "").trim()}"  ${e.publisher || e.url}${e.found ? "" : " (page not read by a script)"}`);
  const out = [];
  let last = null;
  for (const key of [...fields].sort()) {
    const [target, field] = key.split("/"), text = (b.texts || []).find((t) => t.target === target && t.field === field);
    const under = text ? (text.facts_used || []).map((id) => facts.get(id)).filter(Boolean) : (b.facts || []).filter((f) => f.target === target && String(f.field).split(/[/.]/)[0] === field && f.final && f.final.usable);
    if (target !== last) { out.push("", `${names.get(target) || target}  (${target})`); last = target; }
    out.push(`  ${field}: ${text ? text.value : under.map((f) => JSON.stringify(f.value)).join(" + ") || "(see the batch file)"}`, ...under.flatMap(quotes));
  }
  return out.join("\n").trim() + "\n";
}

/**
 * Preview (default) or apply a batch. The caller holds the database slot.
 * @returns the plan, with `results` and whether everything was written
 */
export async function publishBatch(b, { apply = false, print = console.log, now = new Date() } = {}) {
  const errs = stampErrors(b, "copycheck");
  if (errs.length) throw new Error(`this batch may not be published:\n  ${errs.join("\n  ")}`);
  const plan = buildPublish(b, { now }), runs = dir("runs"), results = {};
  print(`${b.id}: ${plan.counts.written} field(s) to write, ${plan.counts.locked} to lock, ${plan.counts.confirmed_live} live value(s) confirmed, ${plan.counts.blank} left blank by the copy check, ${plan.counts.needs_you} for the owner${apply ? "" : "  [PREVIEW: nothing is written]"}`);
  plan.parked.forEach((p) => print(`  needs you  ${p.target}.${p.field}: ${p.why}`));
  if (plan.held.length) print(`  ${plan.held.length} value(s) held back at the last look (each line says why)`);
  plan.held.forEach((p) => print(`  held back  ${p.target}.${p.field}: ${p.why}`));
  if (!apply && plan.fields.length) {
    const sheet = path.join(runs, b.id + "-read.txt");
    fs.writeFileSync(sheet, readingSheet(b, plan.fields));
    print(`  READ BEFORE APPLYING: ${sheet}  (every value to be written, beside its quotes)`);
  }
  let ok = true;
  if (plan.routeJob.length) { results.routes = await runDataJob({ job: b.id + "-routes", plan: plan.routeJob, apply, print: (l) => print("  " + l) }); ok = ok && !results.routes.refused.length && !results.routes.failed.length; }
  if (plan.areaJob.length) { results.areas = await runDataJob({ job: b.id + "-areas", table: "areas", plan: plan.areaJob, apply, print: (l) => print("  " + l) }); ok = ok && !results.areas.refused.length && !results.areas.failed.length; }
  if (Object.keys(plan.enrich).length) {
    const file = path.join(runs, b.id + "-enrich.json");
    fs.writeFileSync(file, JSON.stringify(plan.enrich, null, 1));
    print(`  enrich:apply ${apply ? "" : "--dry "}on ${Object.keys(plan.enrich).length} climb(s): ${path.basename(file)}`);
    results.enrich = runEnrich(file, apply, print);
    ok = ok && results.enrich.code === 0;
  }
  const locks = Object.keys(plan.ledgerOnly).length;
  if (locks) {
    const file = path.join(runs, b.id + "-locks.json");
    fs.writeFileSync(file, JSON.stringify(plan.ledgerOnly, null, 1));
    // A lock on a column runDataJob has not written yet cannot be checked against the row, so a fill batch's
    // locks are previewed only once the columns are in. A verify batch's locks describe live values: preview them.
    if (apply ? ok : b.line === "verify") { print(`  locks ${apply ? "" : "--dry "}on ${locks} climb(s): ${path.basename(file)}`); results.locks = runEnrich(file, apply, print); ok = ok && results.locks.code === 0; }
    else print(`  ${locks} climb(s) have values to lock once their columns are written (${apply ? "skipped: a write above failed" : "preview"})`);
  }
  b.published = { at: now.toISOString(), applied: apply && ok, preview: !apply, ok, fields: plan.fields, parked: plan.parked, counts: plan.counts,
    undo: [results.routes, results.areas].filter(Boolean).map((r) => r.undoFile).filter(Boolean), tails: Object.fromEntries(Object.entries(results).filter(([, v]) => v && v.tail).map(([k, v]) => [k, v.tail])) };
  stamp(b, "publish");
  print(ok ? (apply ? "written and re-read." : "preview clean: every write would be accepted.") : "NOT clean: see the lines above. " + (apply ? "What was written is in the undo file(s)." : "Nothing was written."));
  return { plan, results, ok };
}
