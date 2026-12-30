#!/usr/bin/env node
// THE DATA TEAM'S COMMANDS: every step of a batch that is a script. `npm run data-team -- <command>`.
//
//   next      [--line fill|verify] [--routes 20] [--focus crag|mountain]  plan the next batch from the queue
//   plan      --area <id>[,<id>] [--line fill|verify] [--routes 20] [--disciplines trad,sport]
//   brief     <batch> research|review|rewrite     write the agents' run file; prints its path (or "nothing to do")
//   take      <batch> research|review|rewrite --journal <file or folder>   read the agents' answers into the batch
//   evidence  <batch>                              open every cited page and judge every fact (no agent)
//   publish   <batch> [--apply]                    preview what would be written; --apply writes it
//   record    <batch>                              research log, source scoreboard, activity
//   status    [<batch>]                            where each batch is
//   lesson    <role> "<text>" --basis "<what measured outcome it comes from>"
//   next --line proofread [--area <id> --state <state>]   text already live, for the Live editor; then `advance`
//   audit     [--name audit:xyz]                   run the next live-data rules audit in rotation
//   sync                                           send activity rows the dashboard has not received
//
// Commands that touch the database (next, plan, publish, audit, sync) wait for a place at the database gate
// (~/dev/db-throttle). A session that already holds one passes --slot <its name>.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { NPM, NPM_PRE } from "../lib/npx.mjs";
import { fileURLToPath } from "node:url";
import { loadBatch, saveBatch, stamp, stampErrors, nextStage, dir, targetOf } from "./batch.mjs";
import { fieldOf, needsWriter } from "./fields.mjs";
import { planBatch, nextArea, markArea, cameUpDry } from "./plan.mjs";
import { checkBatch as checkEvidence, applyVerdicts, reviewList, reviewReps, pageFile, mergeAgreeing, refusal } from "./evidence.mjs";
import { checkBatch as checkCopy, passagesFor, MAX_ROUNDS, EDITOR_PASS } from "./copycheck.mjs";
import { logEntries, appendLog, readBoard, writeBoard, scoreBatch, diversity, byPublisher, logTotals, readLessons, adoptLesson, lessonsFor, watched, group3, SAMPLE_WATCH_ONE_IN } from "./learn.mjs";
import { publishBatch } from "./publish.mjs";
import { planProof, readBriefs, polishBriefs, proofTag, takeRead, takePolish, applyProof, logProof, count as proofCount } from "./proofread.mjs";
import { logActivity, syncActivity, stageRow } from "./activity.mjs";
import { publisherById, REGISTRY } from "./sources.mjs";
import { withLock } from "./lock.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const argv = process.argv.slice(2), cmd = argv[0];
const opt = (name, def = null) => { const i = argv.indexOf(name); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : def; };
const has = (name) => argv.includes(name);
const out = (s) => console.log(s);

// ── the database gate ─────────────────────────────────────────────────────────────────────────────────────────
const SLOT = path.join(os.homedir(), "dev", "db-throttle", "dbslot.mjs");
// The team's own lock first, so a second data session waits here and not in a place at the gate it cannot use yet.
const withSlot = (fn) => withLock("database", () => atGate(fn));
async function atGate(fn) {
  const held = opt("--slot"), id = held || "data-team-" + process.pid, gate = fs.existsSync(SLOT) && !held;
  if (gate) {
    console.error("waiting for a place at the database gate…");
    const r = spawnSync(process.execPath, [SLOT, "acquire", id], { stdio: ["ignore", "ignore", "inherit"], timeout: 6 * 3600e3 });
    if (r.status !== 0) throw new Error("the database gate did not grant a place (exit " + r.status + ")");
  } else if (fs.existsSync(SLOT) && spawnSync(process.execPath, [SLOT, "check"], { stdio: "ignore" }).status !== 0) throw new Error("the database is answering slowly: stop, release the place, wait ten minutes");
  try { return await fn(); } finally { if (gate) spawnSync(process.execPath, [SLOT, "release", id], { stdio: "ignore" }); }
}

// ── briefs: what each agent is told ───────────────────────────────────────────────────────────────────────────
const CHUNK = 10;          // climbs one researcher takes: one crag's pages answer many climbs
const WRITE_CHUNK = 10;    // climbs one writer takes: one crag's worth, so a batch of two crags is two writers
const REWRITE_TEXTS = 40;  // texts one writer takes on the second writing, whatever climbs they belong to
const REVIEW_CHUNK = 36;   // most facts one reviewer reads; the loads are evened out, so 68 is 34 and 34, not 30, 30 and 8
const tagOf = (b, stage) => `${b.id}:${stage}:${(b.stages.plan || {}).sha || ""}`.slice(0, 60);
const MOUNTAIN = ["alpine", "ice", "mixed", "mountaineering", "scrambling"];
const chunks = (list, n) => { const o = []; for (let i = 0; i < list.length; i += n) o.push(list.slice(i, i + n)); return o; };
const holds = (kind, keys) => [...new Set(keys)].map((k) => { const f = fieldOf(kind, k); return `  ${k} [${f.shape}${f.keys ? ": " + f.keys.join(", ") : ""}]: ${f.holds}`; }).join("\n");
const lessonBlock = (b, role) => { const l = (b.hints && b.hints.lessons && b.hints.lessons[role]) || []; return l.length ? `\nLearned on earlier batches:\n${l.map((x) => "  - " + x).join("\n")}\n` : ""; };
const title = (s) => String(s || "").split("_").map((w) => (w.length <= 2 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1))).join(" ");
const place = (t, region) => [t.area_name, region || t.region, title(t.state)].filter(Boolean).join(", ");

// One researcher's climbs at a crag: CHUNK of them, or up to twice that when they have little left to ask
// (under THIN_ASKS in all), so a return visit to a crag is one researcher's work, not two.
const THIN_ASKS = 80;
function loads(list, asks) {
  const out = [];
  let cur = [], n = 0;
  for (const t of list) {
    if (cur.length >= CHUNK * 2 || (cur.length >= CHUNK && n >= THIN_ASKS)) { out.push(cur); cur = []; n = 0; }
    cur.push(t); n += asks(t);
  }
  if (cur.length) out.push(cur);
  return out;
}

function researchBriefs(b) {
  const role = b.line === "verify" ? "data-auditor-facts" : "data-researcher", briefs = [];
  const routes = b.targets.filter((t) => t.kind === "route"), areas = b.targets.filter((t) => t.kind === "area");
  const split = (t) => ({ own: t.wanted.filter((k) => fieldOf(t.kind, k).focus !== "official"), official: t.wanted.filter((k) => fieldOf(t.kind, k).focus === "official") });
  const hint = (keys) => { const s = (b.hints && b.hints.sources) || {}; const lines = [...new Set(keys)].filter((k) => (s[k] || []).length).map((k) => `  ${k}: ${s[k].join("; ")}`); return lines.length ? `\nPublishers to try, best first (work down the list; do not stop at the first). A site that is not listed is welcome and counts as its own publisher:\n${lines.join("\n")}\n` : ""; };
  const byArea = new Map();
  for (const t of routes) { if (!byArea.has(t.area_id)) byArea.set(t.area_id, []); byArea.get(t.area_id).push(t); }
  const regionOf = (areaId) => (areas.find((a) => a.id === areaId) || {}).area_name || null; // a crag's name alone ("Creek Side") finds nothing
  // ONE RESEARCHER TAKES SEVERAL SMALL PLACES. On a mountain batch each climb sits on its own peak, and a brief
  // per peak gave 20 climbs 19 researchers (dt-2026-12-27-fill-007). A place with under SMALL climbs in the batch
  // shares a researcher with its neighbours, up to BUNDLE climbs; a crag with a full load keeps its own.
  const SMALL = 4, BUNDLE = 6, units = [];
  for (const [areaId, list] of byArea) loads(list.filter((t) => split(t).own.length), (t) => split(t).own.length).forEach((part, i) => units.push({ areaId, part, i }));
  const bundles = [];
  let open = null;
  for (const u of units) {
    if (u.part.length >= SMALL) { bundles.push([u]); continue; }
    if (!open || open.reduce((n, x) => n + x.part.length, 0) + u.part.length > BUNDLE) bundles.push(open = []);
    open.push(u);
  }
  for (const bundle of bundles) {
    {
      const part = bundle.flatMap((u) => u.part), many = bundle.length > 1, areaId = bundle[0].areaId, i = bundle[0].i;
      const withAreas = bundle.filter((u) => u.i === 0).map((u) => areas.find((a) => a.id === u.areaId)).filter((a) => a && split(a).own.length);
      const focus = part.some((t) => MOUNTAIN.includes(t.discipline)) ? "mountain" : "crag";
      const keys = part.flatMap((t) => split(t).own);
      const main = (t) => split(t).own.filter((k) => !fieldOf("route", k).rare), rare = [...new Set(keys.filter((k) => fieldOf("route", k).rare))];
      const common = main(part[0]).filter((k) => part.every((t) => main(t).includes(k)));
      briefs.push({ key: `${areaId}#${i + 1}${many ? "+" + (bundle.length - 1) : ""}`, role, focus, prompt: [
        `Batch ${b.id}. ${b.line === "verify" ? "Re-check of live pages: you are NOT told what the app holds. Report what the publishers say." : "Research for blank fields."} Focus: ${focus}.`,
        `Return "tag": "${tagOf(b, "research")}".`,
        many ? `\nPlaces (each climb below names its own): ${bundle.map((u) => place(u.part[0], regionOf(u.areaId))).join("; ")}` : `\nPlace: ${place(part[0], regionOf(areaId))}`,
        `\nEvery climb below wants: ${common.join(", ") || "(see each climb)"}`,
        `\nClimbs (id | name | ${many ? "place | " : ""}discipline | grade | also wants):\n${part.map((t) => `  ${t.id} | ${t.name} | ${many ? (t.area_name || "?") + " | " : ""}${t.discipline} | ${t.grade || "?"}${t.pitches ? " | " + t.pitches + "p" : ""} | ${main(t).filter((k) => !common.includes(k)).join(", ") || "-"}`).join("\n")}`,
        rare.length ? `\nTake these too, for any climb above, ONLY when a page you already have open states them. Never search for them and never list them as dry: ${rare.join(", ")}` : "",
        withAreas.length ? `\nThe area${withAreas.length > 1 ? "s themselves" : " itself"} (facts stored once and shown on every climb there):\n${withAreas.map((a) => `  ${a.id} | ${a.name} | ${split(a).own.join(", ")}`).join("\n")}\n\nWhat each AREA field holds:\n${holds("area", withAreas.flatMap((a) => split(a).own))}` : "",
        `\nWhat each climb field holds:\n${holds("route", keys)}`,
        hint([...keys, ...withAreas.flatMap((a) => split(a).own)]),
        lessonBlock(b, "researcher"),
      ].filter(Boolean).join("\n") });
    }
  }
  // Official facts (land manager, permit, road, emergency) hold for a whole crag or peak: asked once per area.
  const groups = [];
  for (const [areaId, list] of byArea) {
    const keys = [...new Set(list.flatMap((t) => split(t).official))], area = areas.find((a) => a.id === areaId), akeys = area ? split(area).official : [];
    if (keys.length || akeys.length) groups.push({ areaId, name: [list[0].area_name, regionOf(areaId) || list[0].region].filter(Boolean).join(", "), state: list[0].state, discipline: list[0].discipline, keys, akeys, n: list.length });
  }
  chunks(groups, 6).forEach((part, i) => briefs.push({ key: `official#${i + 1}`, role, focus: "official", prompt: [
    `Batch ${b.id}. ${b.line === "verify" ? "Re-check of live pages: you are NOT told what the app holds." : "Research for blank fields."} Focus: official. Only the land manager's or agency's own page counts for these fields.`,
    `Return "tag": "${tagOf(b, "research")}".`,
    `\nPlaces. Answer ONCE per place: use the target given. If a fact differs between climbs at a place, say so in "fact" and give the climb's own id as the target.`,
    part.map((g) => `  target @${g.areaId} | ${g.name}, ${title(g.state)} | ${g.discipline} | ${g.n} climbs | ${g.keys.join(", ")}${g.akeys.length ? `\n  target ${g.areaId} (the area itself) | ${g.akeys.join(", ")}` : ""}`).join("\n"),
    `\nWhat each field holds:\n${holds("route", part.flatMap((g) => g.keys))}${part.some((g) => g.akeys.length) ? "\n" + holds("area", part.flatMap((g) => g.akeys)) : ""}`,
    hint(part.flatMap((g) => [...g.keys, ...g.akeys])),
    lessonBlock(b, "researcher"),
  ].filter(Boolean).join("\n") }));
  return briefs;
}

/** The facts a writer may use, as the script sees them before the Reviewer answers (the workflow drops what the Reviewer turns down). */
// The researcher's own restatement of each page (evidence.fact) is NOT passed on: it follows the source's sentence,
// and the first test batch's texts failed their copy check by following it in turn.
const factLine = (x) => ({ id: x.id, field: x.field, value: x.value });
function writeBriefs(b, onlyRetry) {
  const briefs = [];
  if (b.line === "verify") return briefs; // a re-check writes nothing, so nothing is written or copy-checked
  // A text whose facts hold for the whole crag (a permit) is written ONCE, for the first climb there, and `take`
  // gives the same text to the others. Twenty writers' worth of one sentence would also read as a template.
  const sharedOnly = (t, k) => { const fs_ = (b.facts || []).filter((x) => x.target === t.id && String(x.field).split(".")[0] === k && x.pre !== "no"); return fs_.length > 0 && fs_.every((x) => x.share); };
  const firstInArea = (t, k) => b.targets.find((o) => o.kind === "route" && o.area_id === t.area_id && o.wanted.includes(k) && sharedOnly(o, k)) === t;
  const want = (t) => t.wanted.filter((k) => needsWriter(fieldOf(t.kind, k)) && fieldOf(t.kind, k).write !== "owner" && (!onlyRetry || (b.texts || []).some((x) => x.target === t.id && x.field === k && x.copy && x.copy.status === "retry")) && !(t.kind === "route" && sharedOnly(t, k) && !firstInArea(t, k)));
  const withFacts = b.targets.map((t) => {
    const keys = want(t).filter((k) => (b.facts || []).some((x) => x.target === t.id && String(x.field).split(".")[0] === k && x.pre !== "no"));
    return keys.length ? { t, keys } : null;
  }).filter(Boolean);
  const reps = reviewReps(b);
  // THE SECOND WRITING IS SMALL, SO IT IS ONE LOAD. Starting an agent costs about 40,000 tokens before it reads
  // a word: the first real batch spent 288,000 on 27 rewritten texts, because they were spread over the same
  // three groups of climbs as the first writing and each writer was handed every fact for its climbs again.
  const groups = [];
  if (onlyRetry) { let cur = [], n = 0; for (const w of withFacts) { if (cur.length && n + w.keys.length > REWRITE_TEXTS) { groups.push(cur); cur = []; n = 0; } cur.push(w); n += w.keys.length; } if (cur.length) groups.push(cur); }
  else groups.push(...chunks(withFacts, WRITE_CHUNK));
  groups.forEach((part, i) => {
    const facts = part.flatMap(({ t, keys }) => (b.facts || []).filter((x) => x.target === t.id && x.pre !== "no" && (!onlyRetry || keys.includes(String(x.field).split(".")[0]))));
    const passages = [], pid = new Map();
    const texts = part.flatMap(({ t, keys }) => keys.map((k) => ({ target: t.id, field: k })));
    for (const x of facts) for (const e of x.evidence || []) if (e.context && !pid.has(e.context)) { pid.set(e.context, passages.length + 1); passages.push(e.context); }
    const about = `\nClimbs and areas:\n${part.map(({ t }) => `  ${t.id} | ${t.name} | ${t.kind === "area" ? "area" : t.discipline + " | " + (t.grade || "?")} | ${place(t)}`).join("\n")}\n\nWhat each field holds:\n${[holds("route", part.filter((p) => p.t.kind === "route").flatMap((p) => p.keys)), holds("area", part.filter((p) => p.t.kind === "area").flatMap((p) => p.keys))].filter(Boolean).join("\n")}`;
    // What the Editor found wrong with the first writing, for the texts whose wording was already ours.
    const fixes = onlyRetry ? texts.map((x) => ({ ...x, fix: (((b.texts || []).find((o) => o.target === x.target && o.field === x.field) || {}).copy || {}).fix })).filter((x) => x.fix) : [];
    briefs.push({ key: `write#${i + 1}`,
      facts: facts.map((x) => ({ ...factLine(x), target: x.target, pre: x.pre, ...(onlyRetry && x.final ? { final: !!x.final.usable } : {}), rep: ((reps.get(x.id) || {}).rep || {}).id, needs: !!x.needs_review && !x.sampled, safety: !!(fieldOf(targetOf(b, x.target).kind, x.field) || {}).safety, found: (x.evidence || []).some((e) => e.found), passages: [...new Set((x.evidence || []).map((e) => pid.get(e.context)).filter(Boolean))] })),
      passages, texts,
      head: [`Batch ${b.id}. Write the fields listed, from the facts given and nothing else.`, `Return "tag": "${tagOf(b, onlyRetry ? "rewrite" : "write")}".`,
        `\nClimbs and areas:\n${part.map(({ t, keys }) => `  ${t.id} | ${t.name} | ${t.kind === "area" ? "area" : t.discipline + " | " + (t.grade || "?")} | ${place(t)} | write: ${keys.join(", ")}`).join("\n")}`,
        `\nWhat each field holds:\n${holds("route", part.filter((p) => p.t.kind === "route").flatMap((p) => p.keys))}${part.some((p) => p.t.kind === "area") ? "\n" + holds("area", part.filter((p) => p.t.kind === "area").flatMap((p) => p.keys)) : ""}`,
        fixes.length ? `\nAn earlier writing of these was turned down. Do not repeat the fault:\n${fixes.map((x) => `  ${x.target} / ${x.field}: ${x.fix}`).join("\n")}` : "",
        lessonBlock(b, "writer")].filter(Boolean).join("\n"),
      judgeHead: [`Batch ${b.id}. Judge each text on its wording, its facts and how it reads.`, `Return "tag": "${tagOf(b, onlyRetry ? "rejudge" : "judge")}".`, about, lessonBlock(b, "editor")].filter(Boolean).join("\n") });
  });
  return briefs;
}

/** The workflow with this round's data in it. */
function runFile(b, run, stage) {
  if (has("--inline-roles") || b.inline_roles) {
    // For a session that started before the role files existed. The roles' tool limits are not in force.
    run.inline = {};
    for (const f of fs.readdirSync(path.join(ROOT, ".claude", "agents")).filter((x) => /^data-.*\.md$/.test(x))) {
      const text = fs.readFileSync(path.join(ROOT, ".claude", "agents", f), "utf8"), fm = (text.match(/^---\n([\s\S]*?)\n---\n/) || ["", ""]);
      const tools = ((fm[1].match(/^tools:\s*(.+)$/m) || [])[1] || "").split(",").map((t) => t.trim()).filter((t) => t && t !== "Glob");
      // Said in words because nothing enforces it here: the wiring test's researcher fetched pages with curl.
      const limit = tools.length ? `TOOLS: in this run you hold more tools than your role allows. Use ONLY ${tools.join(" and ")}. Never use any other tool: no shell command, no curl, no reading or writing a file.` : "TOOLS: use no tool at all in this run except the one that returns your answer.";
      run.inline[f.replace(/\.md$/, "")] = { limit, text: text.slice(fm[0].length).trim(), model: ((fm[1].match(/^model:\s*(\S+)/m) || [])[1]) || "sonnet", effort: ((fm[1].match(/^effort:\s*(\S+)/m) || [])[1]) || "medium" };
    }
    b.inline_roles = true;
    saveBatch(b);
  }
  const template = fs.readFileSync(path.join(ROOT, ".claude", "workflows", "data-team.js"), "utf8"), mark = "const RUN = args // RUN";
  if (!template.includes(mark)) throw new Error("the workflow file lost its RUN line");
  const file = path.join(dir("runs"), `${b.id}-${stage}.js`);
  fs.writeFileSync(file, template.replace(mark, "const RUN = " + JSON.stringify(run)));
  return file;
}

function brief(b, stage) {
  const run = { batch: b.id, stage, tags: {} };
  if (stage === "research") {
    const errs = stampErrors(b, "plan");
    if (errs.length) throw new Error(errs.join("; "));
    run.research = researchBriefs(b);
    run.tags.research = tagOf(b, "research");
    if (!run.research.length) return null;
  } else if (stage === "review") {
    const errs = stampErrors(b, "evidence");
    if (errs.length) throw new Error(errs.join("; "));
    const items = reviewList(b).sort((x, y) => String((x.evidence[0] || {}).url).localeCompare(String((y.evidence[0] || {}).url)));
    run.review = chunks(items, Math.ceil(items.length / Math.max(1, Math.ceil(items.length / REVIEW_CHUNK))) || 1).map((part, i) => ({ key: `review#${i + 1}`, prompt: [`Batch ${b.id}. Read each fact against the page it cites and answer for every id.`, `Return "tag": "${tagOf(b, "review")}".`, lessonBlock(b, "reviewer"), "\nFacts:\n" + JSON.stringify(part, null, 1)].filter(Boolean).join("\n") }));
    run.write = writeBriefs(b, false);
    run.tags = { review: tagOf(b, "review"), write: tagOf(b, "write"), judge: tagOf(b, "judge") };
    if (!run.review.length && !run.write.length) return null;
  } else if (stage === "rewrite") {
    run.write = writeBriefs(b, true);
    run.review = [];
    run.tags = { write: tagOf(b, "rewrite"), judge: tagOf(b, "rejudge") };
    if (!run.write.length) return null;
  } else throw new Error("brief: stage is research, review or rewrite");
  const file = runFile(b, run, stage);
  return { file, agents: (run.research || []).length + (run.review || []).length + (run.write || []).length * 2 };
}

// ── take: read the agents' answers out of the run's journal ───────────────────────────────────────────────────
/** Every object anywhere in a JSON value (or in a string holding JSON) whose `tag` is the one asked for. */
function tagged(v, tag, found = [], depth = 0) {
  if (depth > 12 || v == null) return found;
  if (typeof v === "string") { if (v.includes(tag) && /^\s*[[{]/.test(v)) { try { tagged(JSON.parse(v), tag, found, depth + 1); } catch { /* not JSON */ } } return found; }
  if (Array.isArray(v)) { v.forEach((x) => tagged(x, tag, found, depth + 1)); return found; }
  if (typeof v === "object") { if (v.tag === tag) { found.push(v); return found; } Object.values(v).forEach((x) => tagged(x, tag, found, depth + 1)); }
  return found;
}
function readAnswers(src, tag) {
  const scan = (files) => { const found = []; for (const f of files) for (const line of fs.readFileSync(f, "utf8").split("\n")) { if (!line.includes(tag)) continue; try { tagged(JSON.parse(line), tag, found); } catch { /* a torn line */ } } return [...new Map(found.map((o) => [JSON.stringify(o), o])).values()]; };
  if (!fs.statSync(src).isDirectory()) return scan([src]);
  // The run's journal holds each agent's FINAL answer. An agent's own log also holds answers it had to correct,
  // so it is read only when the journal has nothing.
  const journal = path.join(src, "journal.jsonl"), fromJournal = fs.existsSync(journal) ? scan([journal]) : [];
  return fromJournal.length ? fromJournal : scan(fs.readdirSync(src).filter((f) => /\.jsonl?$/.test(f)).map((f) => path.join(src, f)));
}

function takeResearch(b, answers) {
  const facts = [], dry = [], bad = [];
  let shared = 0;
  const expand = (target, field) => {
    if (!String(target).startsWith("@")) return [target];
    return b.targets.filter((t) => t.kind === "route" && t.area_id === target.slice(1) && t.wanted.includes(String(field).split(".")[0])).map((t) => t.id);
  };
  for (const a of answers) {
    for (const x of a.facts || []) {
      const evidence = (x.evidence || []).filter((e) => e && /^https?:\/\//.test(e.url || "") && typeof e.quote === "string").map((e) => ({ url: e.url, quote: e.quote.slice(0, 400), fact: e.fact == null ? null : String(e.fact).slice(0, 300), as_value: e.as_value ?? null }));
      const ids = x && x.target && x.field ? expand(x.target, x.field) : [];
      if (!ids.length || !evidence.length || x.value == null) { bad.push(x); continue; }
      // One answer for a whole crag (target @area) becomes a fact on each climb there. `share` says they are one fact.
      const share = String(x.target).startsWith("@") ? `${x.target}#${++shared}` : undefined;
      for (const id of ids) facts.push({ target: id, field: String(x.field), value: x.value, evidence: evidence.map((e) => ({ ...e })), tried: (x.tried || []).map(String).slice(0, 12), ...(share ? { share } : {}) });
    }
    for (const d of a.dry || []) for (const id of d && d.target && d.field ? expand(d.target, d.field) : []) dry.push({ target: id, field: String(d.field), tried: (d.tried || []).map(String).slice(0, 12) });
  }
  b.rejected = [];
  const taken = facts.filter((x) => { const why = refusal(b, x); if (why) b.rejected.push({ target: x.target, field: x.field, why }); return !why; });
  b.facts = mergeAgreeing(b, taken).map((x, i) => ({ id: "f" + (i + 1), ...x }));
  b.dry = dry;
  b.texts = [];
  stamp(b, "research", { answers: answers.length, malformed: bad.length });
  return { facts: b.facts.length, dry: dry.length, malformed: bad.length, refused: b.rejected.length };
}

function citedPages(b) {
  const urls = [...new Set((b.facts || []).flatMap((x) => (x.evidence || []).map((e) => e.url)))];
  return urls.map((u) => pageFile(u)).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, "utf8"));
}
function takeTexts(b, src, round) {
  const texts = b.line === "verify" ? [] : readAnswers(src, tagOf(b, round === 1 ? "write" : "rewrite")).flatMap((a) => a.texts || []);
  const judged = new Map(readAnswers(src, tagOf(b, round === 1 ? "judge" : "rejudge")).flatMap((a) => a.judgements || []).map((j) => [j.target + "|" + j.field, j]));
  const fresh = texts.filter((t) => t && targetOf(b, t.target) && t.field && t.value != null).map((t) => ({ target: t.target, field: String(t.field), value: t.value, facts_used: (t.facts_used || []).map(String), round,
    judge: judged.has(t.target + "|" + t.field) ? (({ wording, factual, reads, reason }) => ({ wording, factual, reads, reason: String(reason || "").slice(0, 240) }))(judged.get(t.target + "|" + t.field)) : null }));
  // Give a crag-wide text to every other climb at the crag that holds the same shared facts.
  for (const t of [...fresh]) {
    const used = t.facts_used.map((id) => b.facts.find((x) => x.id === id)), tg = targetOf(b, t.target);
    if (!used.length || tg.kind !== "route" || used.some((x) => !x || !x.share)) continue;
    for (const sib of b.targets) {
      if (sib.kind !== "route" || sib.id === tg.id || sib.area_id !== tg.area_id || !sib.wanted.includes(t.field) || fresh.some((x) => x.target === sib.id && x.field === t.field)) continue;
      const mine = used.map((x) => b.facts.find((y) => y.target === sib.id && y.share === x.share));
      if (mine.every(Boolean)) fresh.push({ ...t, target: sib.id, facts_used: mine.map((x) => x.id), shared_from: tg.id });
    }
  }
  if (round === 1) b.texts = fresh;
  else {
    // A second writing replaces the failed first one. A retry the writer did not answer stays failed: blank.
    b.texts = (b.texts || []).map((old) => { if (!(old.copy && old.copy.status === "retry")) return old; const neu = fresh.find((x) => x.target === old.target && x.field === old.field); return neu || { ...old, round: MAX_ROUNDS, judge: null }; });
  }
  stamp(b, "write", { round });
  checkCopy(b, citedPages(b));
  const n = (s) => b.texts.filter((t) => t.copy.status === s).length;
  const retry = n("retry");
  if (!retry) stamp(b, "copycheck", { round });
  const no = (k) => b.texts.filter((t) => t.round === round && t.judge && t.judge[k] !== EDITOR_PASS[k]).length;
  return { texts: b.texts.length, passed: n("pass"), retry, blank: n("blank"), editor: { close: no("wording"), unsupported: no("factual"), "reads badly": no("reads") } };
}

// ── commands ──────────────────────────────────────────────────────────────────────────────────────────────────
// Only audits that read the whole live table with no arguments. audit:copied-prose is not one: bare, it prints its
// usage and stops, and `-- --live` fetches every cited page again, so it is run by hand, never holding a database slot.
const AUDITS = ["audit:rappel-one-rope", "audit:itinerary-shape", "audit:misplaced-prose", "audit:mountaineering-rule", "audit:rappel-claims", "audit:prose-length", "audit:shouted-prose", "audit:approach-scope", "audit:gear-fit", "audit:hazard-redundancy", "audit:expiring-closures"];

// TWO BATCHES MAY OVERLAP (one researching while the other is reviewed), so a plan must not hand out a climb that
// a batch still in flight is working: its fields are not in the research log until that batch is recorded. A batch
// recorded in ANOTHER checkout counts as in flight until its records reach this one (its id is on the scoreboard).
function inFlight() {
  const busy = { climbs: new Set(), areas: new Set() }, here = new Set(readBoard().batches), cutoff = Date.now() - 3 * 86400000;
  for (const f of fs.readdirSync(dir("batches")).filter((x) => x.endsWith(".json"))) {
    const o = loadBatch(f.replace(/\.json$/, ""));
    if ((o.recorded && (o.line === "proofread" || here.has(o.id))) || !(new Date(o.created).getTime() > cutoff)) continue;
    for (const t of o.targets) busy.climbs.add(t.id);
    for (const id of o.areas || []) busy.areas.add(id);
  }
  return busy;
}

// ONE COMMAND PER HAND-OFF. `advance <batch> [--journal <dir>]` works out where the batch stands from its stamps
// and does everything a script can do until the next round of agents (or the owner's eyes) is needed.
function advance(b, journal) {
  const self = fileURLToPath(import.meta.url), inline = b.inline_roles || has("--inline-roles") ? ["--inline-roles"] : [];
  const run = (...a) => { const r = spawnSync(process.execPath, [self, ...a], { stdio: "inherit" }); if (r.status !== 0) throw new Error(`advance stopped at: ${a.join(" ")}`); };
  const st = () => loadBatch(b.id).stages || {}, retry = () => (loadBatch(b.id).texts || []).some((t) => t.copy && t.copy.status === "retry");
  const need = (what) => { if (!journal) throw new Error(`advance: the ${what} round has not been read in; pass --journal <its transcript folder>`); };
  if (!st().research && !journal) { run("brief", b.id, "research", ...inline); return out("hand-off: start the research round (the run file above), then advance again with --journal"); }
  if (!st().evidence) { if (!st().research) run("take", b.id, "research", "--journal", journal); run("evidence", b.id); run("brief", b.id, "review", ...inline); return out("hand-off: start the review round (the run file above), then advance again with --journal"); }
  if (!st().review) { need("review"); run("take", b.id, "review", "--journal", journal); }
  else if (retry() && journal) run("take", b.id, "rewrite", "--journal", journal);
  if (retry()) { run("brief", b.id, "rewrite", ...inline); return out("hand-off: start the second writing (the run file above), then advance again with --journal"); }
  const pub = () => loadBatch(b.id).published;
  if (!pub() || !pub().ok) { run("publish", b.id); return out("hand-off: read the preview above; if it is clean, advance again to apply and record"); }
  if (!pub().applied) run("publish", b.id, "--apply");
  if (!loadBatch(b.id).recorded) run("record", b.id);
  out("done: the batch is live and recorded");
}

// The Live editor's line has its own short path: read → reword what reads badly → preview → apply. Nothing here
// goes through the fill line's stamps, because nothing here is a new fact.
async function advanceProof(b, journal) {
  const say = (c) => Object.entries(c).map(([k, v]) => `${v} ${k}`).join(", ");
  const answers = (step, key) => { if (!journal) throw new Error(`advance: pass --journal with the ${step} round's transcript folder`); const a = readAnswers(journal, proofTag(b, step)); return a.flatMap((x) => x[key] || []); };
  const start = (run, n) => { const f = runFile(b, { batch: b.id, stage: "proofread", tags: {}, ...run }, b.step); saveBatch(b); out(`run file: ${f}\nagents: ${n}\nhand-off: start the run file above, then advance again with --journal`); };
  if (b.step === "read" && !journal) { const proof = readBriefs(b); return start({ proof }, proof.length); }
  if (b.step === "read") {
    const js = answers("read", "judgements");
    if (!js.length) throw new Error("no live editor's answer for this batch is in that journal");
    out(`read: ${say(takeRead(b, js))}`);
    if (b.step === "polish") { const polish = polishBriefs(b); return start({ polish }, polish.length * 2); }
  } else if (b.step === "polish") {
    if (!journal) { const polish = polishBriefs(b); return start({ polish }, polish.length * 2); }
    out(`reworded: ${say(takePolish(b, answers("polish", "texts"), answers("compare", "comparisons")))}`);
  }
  const listed = b.texts.filter((t) => ["conflict", "lifted"].includes(t.outcome));
  if (b.step === "done") return out("done: this batch is already applied and recorded");
  const apply = !!b.previewed && !journal;
  if (!apply) listed.forEach((t) => out(`  ${t.outcome === "lifted" ? "reads as lifted" : "contradicts    "}  ${t.target}.${t.field}: ${t.reason}`));
  await withSlot(async () => {
    const ok = await applyProof(b, { apply, print: out });
    if (!ok) { process.exitCode = 1; saveBatch(b); return out("NOT clean: nothing more is written until the lines above are settled"); }
    const c = proofCount(b);
    if (!apply) { b.previewed = new Date().toISOString(); saveBatch(b); return out(`preview clean: ${c.reworded || 0} text(s) would be reworded, ${listed.length} listed for a re-check or the owner. Read it, then advance again to apply.`); }
    b.step = "done"; b.recorded = new Date().toISOString();
    const n = withLock("files", () => logProof(b));
    saveBatch(b);
    const names = new Map(b.targets.map((t) => [t.id, t.name]));
    await logActivity({ ...stageRow(b, "proofread", listed.length ? "parked" : "ok", c), detail: { parked: listed.slice(0, 20).map((t) => ({ name: names.get(t.target) || t.target, field: t.field, why: String(t.reason).slice(0, 200) })) } });
    out(`done: ${c.reworded || 0} text(s) reworded and re-read; ${n} recorded as read`);
  });
}

async function main() {
  if (cmd === "plan" || cmd === "next") {
    const line = opt("--line", "fill"), routes = Number(opt("--routes", 20));
    if (!["fill", "verify", "proofread"].includes(line)) throw new Error("--line is fill, verify or proofread");
    await withSlot(async () => {
      let areas = opt("--area") ? opt("--area").split(",") : null, state = opt("--state"), entry = null, disciplines = opt("--disciplines") ? opt("--disciplines").split(",") : null;
      for (let tries = 0; tries < 5; tries++) {
        if (cmd === "next") {
          entry = nextArea({ line, focus: opt("--focus"), state: opt("--state"), busy: inFlight().areas });
          if (!entry) return out("the queue is empty for this line: every listed area has been worked. Run npm run audit:coverage to refresh it.");
          areas = [entry.id]; state = entry.state;
          if (entry.focus === "mountain") disciplines = MOUNTAIN;
        }
        if (line === "proofread" && (!areas || !state)) throw new Error("plan --line proofread needs --area and --state");
        const { batch, summary } = line === "proofread" ? await planProof({ areas, state, routes }) : await planBatch({ line, areas, routes, state, disciplines, busy: inFlight().climbs });
        if (!batch) { out(summary); if (cmd === "next") { markArea(entry, line, "nothing open"); continue; } return; }
        saveBatch(batch);
        if (cmd === "next") markArea(entry, line, batch.id);
        if (line === "proofread") { out(summary); return out(`next: npm run data-team -- advance ${batch.id}`); }
        await logActivity(stageRow(batch, "plan", "ok", { climbs: batch.targets.filter((t) => t.kind === "route").length, areas: batch.targets.filter((t) => t.kind === "area").length, fields: batch.targets.reduce((s, t) => s + t.wanted.length, 0), skipped_looked: batch.skipped_already_looked || 0 }, batch.targets[0].area_name || batch.targets[0].name));
        out(summary);
        return out(`next: npm run data-team -- brief ${batch.id} research`);
      }
    });
    return;
  }
  if (cmd === "status") {
    const files = argv[1] ? [argv[1]] : fs.readdirSync(dir("batches")).filter((f) => f.endsWith(".json")).sort().slice(-15).map((f) => f.replace(/\.json$/, ""));
    for (const id of files) { const b = loadBatch(id); out(`${b.id}  ${b.line}  ${b.state || ""}  ${b.targets.length} targets, ${(b.facts || []).length} facts, ${(b.texts || []).length} texts  →  ${b.published && b.published.applied ? "published" : b.published ? "previewed" : "waiting for " + (b.line === "proofread" ? b.step : nextStage(b))}`); }
    if (!files.length) out("no batches yet: npm run data-team -- next");
    return;
  }
  if (cmd === "lesson") { withLock("files", () => adoptLesson(argv[1], argv[2], opt("--basis"))); await logActivity({ kind: "lesson", at: new Date().toISOString(), status: "ok", counts: {}, stage: argv[1], note: String(argv[2]).slice(0, 600) }, { online: false }); return out(`lesson kept for the ${argv[1]} (${lessonsFor(argv[1]).length} in its briefing)`); }
  if (cmd === "sync") return withSlot(async () => { const r = await syncActivity(); out(`${r.sent} sent, ${r.waiting} waiting${r.why ? " (" + r.why + ")" : ""}`); });
  if (cmd === "audit") {
    const state = path.join(dir("state"), "audit-rotation.json"), rot = fs.existsSync(state) ? JSON.parse(fs.readFileSync(state, "utf8")) : { i: 0, last: {} };
    const name = opt("--name") || AUDITS[rot.i % AUDITS.length];
    if (!AUDITS.includes(name)) throw new Error(`${name} is not in the rotation (${AUDITS.join(", ")})`);
    return withSlot(async () => {
      const r = spawnSync(NPM, [...NPM_PRE, "run", "--silent", name], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 30 * 60e3 });
      const text = (r.stdout || "") + (r.stderr || ""), tail = text.trim().split("\n").slice(-6).join("\n"), file = path.join(dir("runs"), `audit-${name.replace(/[^a-z0-9]+/gi, "-")}-${new Date().toISOString().slice(0, 10)}.txt`);
      fs.writeFileSync(file, text);
      if (/^usage:/im.test(text) && r.status !== 0) throw new Error(`${name} printed its usage and read nothing: it needs arguments, so it does not belong in the rotation`);
      const was = rot.last[name];
      rot.last[name] = { at: new Date().toISOString(), exit: r.status, lines: text.split("\n").length };
      if (!opt("--name")) rot.i++;
      fs.writeFileSync(state, JSON.stringify(rot, null, 1));
      await logActivity({ kind: "stage", at: new Date().toISOString(), batch: null, line: "audit", stage: name, status: r.status === 0 ? "ok" : "parked", state: null, discipline: null, counts: { exit: r.status ?? -1, lines: rot.last[name].lines, lines_before: was ? was.lines : 0 }, note: tail.slice(0, 600) });
      out(`${name}: exit ${r.status}${was ? ` (last time exit ${was.exit}, ${was.lines} lines; now ${rot.last[name].lines})` : " (first run in the rotation)"}\nfull output: ${file}\n${tail}`);
    });
  }

  const b = loadBatch(argv[1] || "");
  if (cmd === "advance") return b.line === "proofread" ? advanceProof(b, opt("--journal")) : advance(b, opt("--journal"));
  if (b.line === "proofread") throw new Error("a proofread batch moves with `advance` only");
  // hold <batch> <target id | @area id> <field or object.part> --why "<reason>": keep a doubted fact out of the write.
  if (cmd === "hold") {
    const who = argv[2] || "", field = argv[3] || "", why = opt("--why");
    if (!who || !field || !why || why.length < 12) throw new Error('hold <batch> <target | @area> <field> --why "<the reason, in a sentence>"');
    const ids = who.startsWith("@") ? b.targets.filter((t) => t.kind === "route" && t.area_id === who.slice(1)).map((t) => t.id) : [who];
    if (!ids.length || ids.some((id) => !targetOf(b, id))) throw new Error("hold: no such target in this batch");
    b.holds = (b.holds || []).filter((h) => !(ids.includes(h.target) && h.field === field)).concat(ids.map((target) => ({ target, field, why })));
    if (b.published) delete b.published; // a preview made before the hold no longer describes the batch
    saveBatch(b);
    return out(`held ${field} on ${ids.length} target(s); run the publish preview again`);
  }
  if (cmd === "brief") {
    const r = brief(b, argv[2]);
    if (!r) {
      if (argv[2] === "review") { applyVerdicts(b, []); stamp(b, "review", { verdicts: 0 }); b.texts = []; stamp(b, "write", { round: 1 }); checkCopy(b, []); stamp(b, "copycheck", { round: 1 }); saveBatch(b); return out(`nothing for an agent to read or write: next is  npm run data-team -- publish ${b.id}`); }
      return out("nothing to do for this stage");
    }
    return out(`run file: ${r.file}\nagents: ${r.agents}\nthen: npm run data-team -- take ${b.id} ${argv[2]} --journal <the run's transcript folder>`);
  }
  if (cmd === "take") {
    const src = opt("--journal") || opt("--result");
    if (!src || !fs.existsSync(src)) throw new Error("take: name the run's journal with --journal <file or folder>");
    if (argv[2] === "research") {
      const answers = readAnswers(src, tagOf(b, "research"));
      if (!answers.length) throw new Error("no researcher's answer for this batch is in that journal");
      const r = takeResearch(b, answers);
      saveBatch(b);
      await logActivity(stageRow(b, "research", "ok", r), { online: false });
      return out(`${r.facts} facts, ${r.dry} fields reported dry, ${r.malformed} malformed answers dropped, ${r.refused} refused as not asked for (${answers.length} researchers answered)\nnext: npm run data-team -- evidence ${b.id}`);
    }
    if (argv[2] === "review") {
      const errs = stampErrors(b, "evidence");
      if (errs.length) throw new Error(errs.join("; "));
      const verdicts = readAnswers(src, tagOf(b, "review")).flatMap((a) => a.verdicts || []), asked = reviewList(b).length;
      applyVerdicts(b, verdicts);
      stamp(b, "review", { verdicts: verdicts.length, asked });
      const rv = { asked, answered: verdicts.length, confirmed: b.facts.filter((x) => x.verdict && x.verdict.decision === "confirm").length, turned_down: b.facts.filter((x) => x.verdict && x.verdict.decision === "reject").length, usable: b.facts.filter((x) => x.final.usable).length };
      const r = takeTexts(b, src, 1);
      saveBatch(b);
      await logActivity(stageRow(b, "review", "ok", rv), { online: false });
      await logActivity(stageRow(b, "copycheck", "ok", r), { online: false });
      out(`review: ${rv.answered} of ${rv.asked} read, ${rv.confirmed} confirmed, ${rv.turned_down} turned down; ${rv.usable} facts usable`);
      out(`texts: ${r.texts} written, ${r.passed} passed, ${r.retry} to write again, ${r.blank} left blank | the Editor turned down: ${Object.entries(r.editor).map(([k, n]) => n + " " + k).join(", ")}`);
      return out(r.retry ? `next: npm run data-team -- brief ${b.id} rewrite` : `next: npm run data-team -- publish ${b.id}`);
    }
    if (argv[2] === "rewrite") {
      const r = takeTexts(b, src, MAX_ROUNDS);
      if (r.retry) throw new Error("a text is still waiting for a rewrite after the last round");
      saveBatch(b);
      await logActivity(stageRow(b, "copycheck", "ok", r, "second writing"), { online: false });
      out(`texts: ${r.passed} passed, ${r.blank} left blank after a second writing`);
      return out(`next: npm run data-team -- publish ${b.id}`);
    }
    throw new Error("take: stage is research, review or rewrite");
  }
  if (cmd === "evidence") {
    const errs = stampErrors(b, "research");
    if (errs.length) throw new Error(errs.join("; "));
    const hot = new Set(watched(readBoard()));
    await checkEvidence(b, { log: (l) => console.error("  " + l), oneIn: (t, f) => (hot.has(f.key + "|" + group3(t.discipline)) ? SAMPLE_WATCH_ONE_IN : undefined) });
    if (hot.size) out(`spot checks raised to one in ${SAMPLE_WATCH_ONE_IN} for: ${[...hot].join(", ")}`);
    stamp(b, "evidence");
    saveBatch(b);
    const evs = b.facts.flatMap((x) => x.evidence || []), c = { facts: b.facts.length, pages_cited: evs.length, found: evs.filter((e) => e.found).length, unread: evs.filter((e) => e.found === null).length, not_on_page: evs.filter((e) => e.found === false).length,
      usable: b.facts.filter((x) => x.pre === "usable").length, for_reviewer: b.facts.filter((x) => x.needs_review).length, disputed: b.facts.filter((x) => x.level === "disputed").length, dropped: (b.rejected || []).length };
    await logActivity(stageRow(b, "evidence", "ok", c), { online: false });
    out(`${c.facts} facts: ${c.usable} usable as they stand, ${c.for_reviewer} for the Reviewer, ${c.disputed} disputed, ${c.dropped} dropped`);
    out(`${c.pages_cited} citations: ${c.found} found on the page, ${c.not_on_page} not on the page, ${c.unread} pages no script could read`);
    return out(`next: npm run data-team -- brief ${b.id} review`);
  }
  if (cmd === "publish") {
    const apply = has("--apply");
    return withSlot(async () => {
      const { ok } = await publishBatch(b, { apply, print: out });
      saveBatch(b);
      const names = new Map(b.targets.map((t) => [t.id, t.name]));
      await logActivity({ ...stageRow(b, "publish", !ok ? "failed" : apply ? "ok" : "preview", b.published.counts), detail: { parked: b.published.parked.slice(0, 20).map((p) => ({ name: names.get(p.target) || p.target, field: p.field, why: String(p.why).slice(0, 200) })) } });
      out(`next: npm run data-team -- record ${b.id}`);
      if (!ok) process.exitCode = 1;
    });
  }
  if (cmd === "record") {
    if (!b.published) throw new Error("record: publish (or preview) the batch first");
    const entries = logEntries(b);
    const sb = withLock("files", () => { appendLog(b.state, entries); const s = scoreBatch(readBoard(), b); writeBoard(s); return s; });
    const div = diversity(sb), pubs = [...byPublisher(sb).values()].sort((x, y) => y.confirmed - x.confirmed).slice(0, 12).map((p) => ({ name: (REGISTRY.find((r) => r.group === p.group) || publisherById(p.group) || { name: p.group }).name, cited: p.cited, found: p.found, confirmed: p.confirmed, unread: p.unread }));
    const lessons = readLessons(), tot = logTotals();
    await logActivity({ kind: "scoreboard", at: new Date().toISOString(), batch: b.id, line: b.line, stage: "record", status: "ok", state: b.state || null, discipline: null,
      counts: { publishers: div.publishers, confirmed: div.total, top_share: div.top ? Math.round(div.top.share * 100) : 0, ...Object.fromEntries(Object.entries(tot).map(([k, v]) => ["log_" + k, v])) },
      detail: { publishers: pubs, lessons: Object.entries(lessons).flatMap(([role, l]) => l.slice(-3).map((text) => ({ role, text }))).slice(-9) }, note: null }, { online: false });
    b.recorded = new Date().toISOString(); saveBatch(b);
    if (cameUpDry(b)) for (const id of b.areas) { markArea({ id }, b.line, "nothing open"); out(`${id} came up dry: it rests for 90 days`); }
    const by = entries.reduce((m, e) => ((m[e.outcome] = (m[e.outcome] || 0) + 1), m), {});
    out(`research log: ${entries.length} fields recorded (${Object.entries(by).map(([k, v]) => `${v} ${k}`).join(", ")})`);
    return out(`sources: ${div.publishers} publishers have supplied confirmed facts${div.top ? `; the most used supplies ${Math.round(div.top.share * 100)}%` : ""}`);
  }
  throw new Error(`unknown command: ${cmd || "(none)"}. See the top of scripts/data-team/cli.mjs.`);
}

main().catch((e) => { console.error("data-team: " + e.message); process.exit(1); });
