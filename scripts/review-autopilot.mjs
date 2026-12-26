#!/usr/bin/env node
// THE REVIEW AUTOPILOT (owner 2026-11-25): the AI checks what climbers send, researches it online, and
// DECIDES the ones two independent sources settle. Everything else stays on the Review desk
// (review.html) marked "Needs you", with the reason.
//
//   node scripts/review-autopilot.mjs                 # research what is due, then act on the verdicts
//   node scripts/review-autopilot.mjs --limit 10      # at most 10 items researched this run (default 15)
//   node scripts/review-autopilot.mjs --deep-limit 3  # at most 3 one-source items given deeper research (default 5)
//   node scripts/review-autopilot.mjs --no-deep       # skip the deeper phase this run
//   node scripts/review-autopilot.mjs --no-safety     # skip the suggestions on safety reports this run
//   node scripts/review-autopilot.mjs --no-research   # only act on verdicts already stored
//   node scripts/review-autopilot.mjs --no-apply      # only research (store verdicts, act on nothing)
//   node scripts/review-autopilot.mjs --dry           # research nothing, write nothing: print what it WOULD do
//   node scripts/review-autopilot.mjs --only <id,id> # just these items (a test, or one the owner wants now)
//   node scripts/review-autopilot.mjs --selftest      # prove decide() on built-in cases (no network)
//
// Runs on a schedule from launchd (scripts/review-autopilot.plist; install steps in its header).
//
// HOW IT ACTS. It signs in as the AI reviewer account (REVIEW_BOT_EMAIL / REVIEW_BOT_PASSWORD in
// .env.local, made once by scripts/review-bot-setup.mjs) and calls the SAME functions the owner's
// desk buttons call — approve_field_contribution, reject_field_contribution (never a strike),
// resolve_route_flag, approve_new_route / approve_new_area, reject_new_route (never a strike). So every
// decision is a moderation_actions row by that account: on the desk's History, with Take back.
//
// HOW IT RESEARCHES. Each due item goes to `claude -p` twice (a researcher, then a skeptic who re-opens
// every cited page), with ONLY WebSearch and WebFetch allowed and a JSON schema for the answer. The
// climber's text is data in the prompt; the model can return a verdict and nothing else, and what
// happens next is decided here by fixed rules (scripts/lib/review-ai.mjs decide()), not by the model.
//
// ONE SOURCE GOES TO A SECOND PHASE (owner 2026-12-26). An item whose check found one source is neither acted on
// nor handed to the owner. Phase 2 takes those (oldest check first), asks a stronger model to find a second
// independent source in a wider list of places (deepPrompt), and has the skeptic re-open what it cites. Two
// sources now: it is decided like any other. Still one: the first verdict is kept, stamped "deep", and only then
// marked Needs you, with "even after a deeper search". A deep pass that returned nothing is tried again next run.
//
// SAFETY REPORTS GET A SUGGESTION, NEVER A DECISION (owner 2026-12-26; scripts/lib/safety-ai.mjs, table 0693). Each
// open report about a climber or what they posted is read ONCE by the model with NO tools at all (no web, no
// files): the reason, the reporter's note and the server's copy of the reported text, no names, no images. It
// answers with a summary, the rule it thinks applies and what it would do; that is stored for the desk's Safety
// section to show beside the report. Nothing in this script acts on a report. A report that may be about a child
// or sexual content is never sent (neverSend), and the desk says that one is the owner's alone.
//
// DATABASE MANNERS (owner's throttle rule). It takes a slot from ~/dev/db-throttle/dbslot.mjs when that
// tool exists, reads by status filters and id lists only, and spaces its writes a second apart.

import fs from "fs";
import os from "os";
import path from "path";
import { spawn, spawnSync } from "child_process";
import { fileURLToPath } from "url";
import { SUPABASE_URL, anonKey, requireServiceKey, headers, loadEnv } from "./lib/supabase-env.mjs";
import { decide, checkVerdict, researchPrompt, skepticPrompt, deepPrompt, isDeep, VERDICT_SCHEMA, isProposal } from "./lib/review-ai.mjs";
import { gradeNumFor } from "../lib/grade.js";
import { safetyPrompt, checkSuggestion, neverSend, reportHash, SUGGESTION_SCHEMA } from "./lib/safety-ai.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const args = process.argv.slice(2);
const has = (k) => args.includes(k);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const LIMIT = Number(opt("--limit", 15));
const DRY = has("--dry");
const MODEL = opt("--model", "sonnet");
const DEEP_MODEL = opt("--deep-model", "opus"), DEEP_LIMIT = Number(opt("--deep-limit", 5));
const SAFETY_LIMIT = Number(opt("--safety-limit", 10));
// --only id,id: research and decide just these items (a test, or one item the owner wants checked now).
const ONLY = opt("--only", "") ? new Set(opt("--only", "").split(",").map((x) => x.trim()).filter(Boolean)) : null;
const log = (...a) => console.log(new Date().toISOString().slice(0, 19).replace("T", " "), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (has("--selftest")) { await selftest(); process.exit(0); }

const KEY = requireServiceKey();
const ENV = loadEnv();
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "review-autopilot-"));

// ── the database slot ──
const SLOT = path.join(os.homedir(), "dev/db-throttle/dbslot.mjs");
const slotId = opt("--slot", "review-autopilot"); // a session that already holds a slot passes its own id
async function acquireSlot() {
  if (!fs.existsSync(SLOT)) return;
  log("waiting for a database slot…");
  await new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [SLOT, "acquire", slotId], { stdio: ["ignore", "pipe", "inherit"] });
    p.stdout.on("data", (d) => { if (/GRANTED/.test(String(d))) resolve(); });
    p.on("exit", (code) => code === 0 ? resolve() : reject(new Error("dbslot acquire exited " + code)));
  });
  log("database slot granted.");
}
function releaseSlot() { if (fs.existsSync(SLOT) && !has("--slot")) spawnSync(process.execPath, [SLOT, "release", slotId], { stdio: "ignore" }); }
function slotHealthy() { return !fs.existsSync(SLOT) || spawnSync(process.execPath, [SLOT, "check"], { stdio: "ignore" }).status === 0; }

// ── REST helpers ──
async function rest(method, p, body, key = KEY, extra = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${p}`, {
    method, headers: headers(key, { "Content-Type": "application/json", ...extra }),
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${p.split("?")[0]} -> ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}
function exportQueue(all) {
  const out = path.join(TMP, all ? "all.json" : "due.json");
  const r = spawnSync(process.execPath, [path.join(HERE, "review-queue-export.mjs"), "--out", out, "--limit", String(all ? 1000 : LIMIT), ...(all ? ["--all"] : [])], { cwd: ROOT, encoding: "utf8" });
  if (r.status !== 0) throw new Error("review-queue-export failed: " + (r.stderr || r.stdout));
  log(r.stdout.trim());
  return JSON.parse(fs.readFileSync(out, "utf8"));
}

// ── research ──
// web: true = the research tools (WebSearch, WebFetch) and nothing else; false = no tool at all (a safety report is
// judged on its own words, and a private message must not become a search query).
function askClaude(prompt, model = MODEL, { schema = VERDICT_SCHEMA, web = true } = {}) {
  return new Promise((resolve) => {
    const p = spawn("claude", ["-p", "--model", model, "--output-format", "json", "--json-schema", JSON.stringify(schema),
      ...(web ? ["--allowed-tools", "WebSearch,WebFetch"] : []), "--disallowed-tools", "Bash,Edit,Write,NotebookEdit,Agent,Task,Read,Glob,Grep" + (web ? "" : ",WebSearch,WebFetch"),
      "--permission-mode", "dontAsk", "--strict-mcp-config"], { cwd: TMP, stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    const timer = setTimeout(() => p.kill("SIGTERM"), (model === MODEL ? 15 : 25) * 60 * 1000);
    p.stdout.on("data", (d) => { out += d; });
    p.stderr.on("data", (d) => { err += d; });
    p.on("exit", () => {
      clearTimeout(timer);
      try { const j = JSON.parse(out); resolve(j.structured_output || (j.result ? JSON.parse(j.result) : null)); }
      catch { log("  claude returned no verdict:", (err || out).slice(0, 200)); resolve(null); }
    });
    p.stdin.end(prompt);
  });
}
async function research(items) {
  const verdicts = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const it = items[next++];
      const label = `${(it.route && it.route.name) || (it.area && it.area.name) || it.item_id} · ${it.field_label || it.field}`;
      log("research:", label);
      const draft = await askClaude(researchPrompt(it));
      if (!draft) continue;
      const final = await askClaude(skepticPrompt(it, draft));
      if (!final) continue;
      const v = {
        item_kind: it.item_kind, item_id: it.item_id, item_hash: it.item_hash,
        route_id: it.route_id || null, area_id: it.area_id || null, field: it.field || null,
        current_value: it.current_value ?? null, suggested_value: it.suggested_value ?? null,
        ai_value: final.ai_value ?? (final.verdict === "agree" && it.item_kind === "contribution" && !isProposal(it) ? it.suggested_value : null),
        verdict: final.verdict, confidence: final.confidence, sources: final.sources || [],
        reasoning: final.reasoning, model: "claude " + MODEL + " (review-autopilot)",
      };
      const bad = checkVerdict(v);
      if (bad.length) { // fails the ledger: store it as an honest "unsure" so the owner sees it, never as a confident verdict
        log("  verdict failed the ledger (" + bad.join("; ") + "); stored as unsure.");
        Object.assign(v, { verdict: "unsure", confidence: "none", ai_value: null, reasoning: String(v.reasoning || "The AI's answer did not meet the source rules.").slice(0, 1100) });
      }
      log(`  → ${v.verdict} (${v.confidence})`);
      verdicts.push(v);
    }
  };
  await Promise.all([worker(), worker()]); // two at a time
  return verdicts;
}
// ── safety reports: a suggestion beside each, for the owner to read ──
async function safetySuggestions() {
  let open, have;
  try {
    open = await rest("GET", "user_reports?select=id,reported_id,reason,detail,status,created_at,target_kind,snapshot&status=in.(open,reviewing)&order=created_at.asc&limit=300");
    have = await rest("GET", "safety_ai_suggestions?select=report_id,report_hash&limit=1000");
  } catch (e) {
    // 0693 not applied yet, or the read failed: say so and leave the reports as they are (the owner reads them unaided)
    log("safety suggestions: skipped —", String(e.message || e).slice(0, 160)); return;
  }
  const hashBy = Object.fromEntries(have.map((s) => [s.report_id, s.report_hash]));
  const due = open.filter((r) => hashBy[r.id] !== reportHash(r));
  const kept = due.filter(neverSend), ask = due.filter((r) => !neverSend(r)).slice(0, SAFETY_LIMIT);
  if (kept.length) log(`safety suggestions: ${kept.length} report(s) not sent to the AI (they may concern a child or sexual content); they are the owner's alone.`);
  if (!ask.length) { log("safety suggestions: nothing due."); return; }
  // how many reports there are about each reported account, and where that account stands
  const ids = [...new Set(ask.map((r) => r.reported_id).filter((x) => /^[0-9a-f-]{36}$/i.test(String(x || ""))))];
  const about = {}, standing = {};
  if (ids.length) {
    (await rest("GET", `user_reports?select=reported_id&reported_id=in.(${ids.join(",")})&limit=5000`)).forEach((x) => { about[x.reported_id] = (about[x.reported_id] || 0) + 1; });
    (await rest("GET", `account_standing?select=user_id,status&user_id=in.(${ids.join(",")})`)).forEach((x) => { standing[x.user_id] = x.status; });
  }
  let wrote = 0;
  for (const r of ask) {
    if (!slotHealthy()) { log("database slot check failed; the rest of the safety reports wait for the next run."); break; }
    const s = await askClaude(safetyPrompt(r, { reportsAbout: about[r.reported_id] || 1, standing: standing[r.reported_id] && standing[r.reported_id] !== "active" ? standing[r.reported_id] : null }), MODEL, { schema: SUGGESTION_SCHEMA, web: false });
    const bad = checkSuggestion(s);
    if (bad.length) { log("  safety suggestion not usable (" + bad.join("; ") + "); tried again next run."); continue; }
    await rest("POST", "safety_ai_suggestions?on_conflict=report_id", [{ report_id: r.id, report_hash: reportHash(r), summary: s.summary.trim(), rule: s.rule, content_action: s.content_action, account_action: s.account_action,
      urgent: s.urgent, reasoning: s.reasoning.trim(), model: "claude " + MODEL + " (review-autopilot, no tools)", checked_at: new Date().toISOString() }], KEY, { Prefer: "resolution=merge-duplicates,return=minimal" });
    wrote++;
    log(`safety suggestion: ${r.target_kind || "account"} · ${s.rule}${s.urgent ? " · URGENT" : ""} → content ${s.content_action}, account ${s.account_action}`);
    await sleep(1000);
  }
  log(`safety suggestions: wrote ${wrote} of ${ask.length} due.`);
}

// ── phase 2: deeper research on what phase 1 found one source for ──
const labelOf = (it) => `${(it.route && it.route.name) || (it.suggested_value && it.suggested_value.name) || (it.area && it.area.name) || it.item_id} · ${it.field_label || it.field}`;
async function deepCandidates() {
  const q = exportQueue(true);
  const items = (q.items || []).filter((it) => !ONLY || ONLY.has(it.item_id));
  const ids = items.map((it) => it.item_id), rows = [];
  for (let i = 0; i < ids.length; i += 100) {
    rows.push(...await rest("GET", `review_ai_verdicts?select=item_kind,item_id,item_hash,route_id,area_id,field,current_value,suggested_value,ai_value,verdict,confidence,sources,reasoning,model,checked_at&confidence=eq.1-source&item_id=in.(${ids.slice(i, i + 100).join(",")})`));
  }
  const vBy = Object.fromEntries(rows.map((r) => [r.item_kind + ":" + r.item_id, r]));
  return items.map((it) => ({ it, prior: vBy[it.item_kind + ":" + it.item_id] }))
    .filter((c) => c.prior && c.prior.item_hash === c.it.item_hash && !isDeep(c.prior))
    .sort((a, b) => String(a.prior.checked_at).localeCompare(String(b.prior.checked_at)));
}
async function deepResearch(cands) {
  const verdicts = [];
  let next = 0;
  const worker = async () => {
    while (next < cands.length) {
      const { it, prior } = cands[next++];
      log("deeper research:", labelOf(it));
      const draft = await askClaude(deepPrompt(it, prior), DEEP_MODEL);
      if (!draft) continue; // no answer: it stays one-source and un-stamped, so the next run tries again
      const final = await askClaude(skepticPrompt(it, draft));
      if (!final) continue;
      const stamp = "claude " + DEEP_MODEL + " (review-autopilot, deep)";
      const base = { item_kind: it.item_kind, item_id: it.item_id, item_hash: it.item_hash, route_id: it.route_id || null, area_id: it.area_id || null, field: it.field || null,
        current_value: it.current_value ?? null, suggested_value: it.suggested_value ?? null };
      let v = { ...base, ai_value: final.ai_value ?? (final.verdict === "agree" && it.item_kind === "contribution" && !isProposal(it) ? it.suggested_value : null),
        verdict: final.verdict, confidence: final.confidence, sources: final.sources || [], reasoning: final.reasoning, model: stamp };
      if (v.confidence !== "2-source" || checkVerdict(v).length) {
        // No second source survived. The FIRST verdict is kept as it was (its one source is not thrown away for a
        // weaker answer), stamped so it is not tried again.
        v = { ...base, ai_value: prior.ai_value ?? null, verdict: prior.verdict, confidence: "1-source", sources: prior.sources || [], reasoning: prior.reasoning, model: stamp };
        log("  → still one source");
      } else log(`  → ${v.verdict} (2-source)`);
      if (checkVerdict(v).length) { log("  could not be stored (" + checkVerdict(v).join("; ") + "); tried again next run."); continue; }
      verdicts.push(v);
    }
  };
  await Promise.all([worker(), worker()]); // two at a time
  return verdicts;
}
function storeVerdicts(verdicts) {
  if (!verdicts.length) return;
  const f = path.join(TMP, "verdicts.json");
  fs.writeFileSync(f, JSON.stringify(verdicts));
  const r = spawnSync(process.execPath, [path.join(HERE, "review-verdicts-write.mjs"), f], { cwd: ROOT, encoding: "utf8" });
  log((r.stdout || r.stderr).trim());
  if (r.status !== 0) throw new Error("review-verdicts-write failed");
}

// ── acting as the AI reviewer account ──
async function botSession() {
  const email = ENV.REVIEW_BOT_EMAIL, password = ENV.REVIEW_BOT_PASSWORD;
  if (!email || !password) throw new Error("REVIEW_BOT_EMAIL / REVIEW_BOT_PASSWORD are not set in .env.local — run node scripts/review-bot-setup.mjs once");
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST", headers: { apikey: anonKey(), "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }), signal: AbortSignal.timeout(30000),
  });
  const j = await res.json();
  if (!res.ok || !j.access_token) throw new Error("AI reviewer sign-in failed: " + JSON.stringify(j).slice(0, 200));
  return { token: j.access_token, uid: j.user.id };
}
async function asBot(bot, method, p, body, extra) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${p}`, {
    method, headers: { apikey: anonKey(), Authorization: "Bearer " + bot.token, "Content-Type": "application/json", ...(extra || {}) },
    body: JSON.stringify(body), signal: AbortSignal.timeout(30000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${p.split("?")[0]} -> ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}
const rpc = (bot, fn, body) => asBot(bot, "POST", "rpc/" + fn, body);

async function duplicatesFor(it) {
  const v = it.suggested_value || {};
  const name = String(v.name || "").trim();
  if (name.length < 2) return 0;
  if (it.field === "new_route") return (await rest("POST", "rpc/catalog_find_route", { p_name: name, p_area_id: it.area_id })).length;
  const state = it.area && it.area.path ? String(it.area.path).split(".")[1] || null : (it.area && it.area.state) || null;
  return (await rest("POST", "rpc/catalog_find_area", { p_name: name, p_state: state, p_lat: v.lat ?? null, p_lng: v.lng ?? null })).length;
}

async function perform(bot, it, d) {
  const also = it.also_ids || [];
  switch (d.action) {
    case "approve": return rpc(bot, "approve_field_contribution", { p_id: it.item_id, p_value: null, p_also: also });
    case "approve_ai_value": return rpc(bot, "approve_field_contribution", { p_id: it.item_id, p_value: d.value, p_also: also });
    case "turn_down": return rpc(bot, "reject_field_contribution", { p_id: it.item_id, p_reason: d.reason.slice(0, 900), p_also: also, p_strike: false });
    case "dismiss_flag": return rpc(bot, "resolve_route_flag", { p_id: it.item_id, p_status: "dismissed", p_note: d.reason.slice(0, 900) });
    case "fix_flag": {
      const rows = await asBot(bot, "POST", "contributions", { route_id: it.route_id, kind: "field", field: it.field, value: d.value, contributor: bot.uid,
        reason: "Corrected by the AI reviewer from a climber's flag, with two published sources." }, { Prefer: "return=representation" });
      const c = Array.isArray(rows) ? rows[0] : rows;
      if (!c || !c.id) throw new Error("the correcting edit was not saved");
      try { await rpc(bot, "approve_field_contribution", { p_id: c.id, p_value: null, p_also: [] }); }
      catch (e) { await rest("DELETE", `contributions?id=eq.${c.id}&status=eq.pending`, undefined, KEY, { Prefer: "return=minimal" }).catch(() => {}); throw e; }
      return rpc(bot, "resolve_route_flag", { p_id: it.item_id, p_status: "fixed", p_note: "Thanks — we checked it against published sources and corrected it." });
    }
    case "approve_proposal": {
      if (it.field === "new_area") return rpc(bot, "approve_new_area", { p_contribution_id: it.item_id });
      const v = it.suggested_value || {};
      const g = gradeNumFor(v.grade, v.discipline);
      return rpc(bot, "approve_new_route", { p_contribution_id: it.item_id, p_grade_num: Number.isFinite(g) ? g : null });
    }
    case "reject_proposal": return rpc(bot, "reject_new_route", { p_contribution_id: it.item_id, p_note: d.reason.slice(0, 900), p_strike: false });
    default: return null;
  }
}

async function apply() {
  const q = exportQueue(true);
  const items = (q.items || []).filter((it) => !ONLY || ONLY.has(it.item_id));
  if (!items.length) { log("apply: nothing waiting."); return { acted: 0, owner: 0 }; }
  // The stored verdicts for these items, with the columns decide() needs.
  const ids = items.map((it) => it.item_id);
  const rows = [];
  for (let i = 0; i < ids.length; i += 100) {
    rows.push(...await rest("GET", `review_ai_verdicts?select=item_kind,item_id,item_hash,verdict,confidence,ai_value,reasoning,model,auto_action,auto_hash&item_id=in.(${ids.slice(i, i + 100).join(",")})`));
  }
  const vBy = Object.fromEntries(rows.map((r) => [r.item_kind + ":" + r.item_id, r]));
  // Without the AI reviewer account (scripts/review-bot-setup.mjs not run yet) it still marks what needs the
  // owner, and logs what it WOULD have decided, recording nothing for those so they are decided once it exists.
  const haveBot = !!(ENV.REVIEW_BOT_EMAIL && ENV.REVIEW_BOT_PASSWORD);
  if (!haveBot && !DRY) log("no AI reviewer account yet (run node scripts/review-bot-setup.mjs): marking what needs the owner, acting on nothing.");
  const bot = DRY || !haveBot ? null : await botSession();
  let acted = 0, owner = 0, failed = 0;
  for (const it of items) {
    const v = vBy[it.item_kind + ":" + it.item_id] || null;
    if (!v) continue; // not researched yet: the next run's research picks it up; nothing to record
    if (v.item_hash !== it.item_hash) continue; // changed since it was researched: the next research run refreshes it; record nothing
    // already decided for this exact content. Except: handed to the owner on ONE source before the deeper phase
    // existed (or before it reached this item) — that is taken back out of Needs you until the deeper phase has run.
    const early = v.auto_action === "needs_owner" && v.confidence === "1-source" && !isDeep(v);
    if (early) {
      log(`${"deeper".padEnd(16)} ${labelOf(it)} — was marked Needs you on one source; back in line for deeper research.`);
      if (!DRY) { await rest("PATCH", `review_ai_verdicts?item_kind=eq.${it.item_kind}&item_id=eq.${it.item_id}`, { auto_action: null, auto_note: null, auto_at: null, auto_hash: null }, KEY, { Prefer: "return=minimal" }); await sleep(1000); }
      continue;
    }
    if (v.auto_action && v.auto_hash === it.item_hash) continue;
    if (!DRY && !slotHealthy()) { log("database slot check failed; stopping this run (the rest is decided next run)."); break; }
    const gradeOk = (g) => Number.isFinite(gradeNumFor(g, (it.route && it.route.discipline) || null));
    const d = decide(it, v, { gradeOk, ...(isProposal(it) && v.verdict === "agree" ? { duplicates: await duplicatesFor(it) } : {}) });
    const label = `${(it.route && it.route.name) || (it.suggested_value && it.suggested_value.name) || (it.area && it.area.name) || it.item_id} · ${it.field_label || it.field}`;
    log(`${d.action.padEnd(16)} ${label} — ${d.note}`);
    if (DRY || d.action === "deeper") continue; // one source so far: nothing is recorded, the deeper phase takes it
    let action = d.action, note = d.note;
    if (d.action !== "needs_owner" && !bot) { log("  (not acted: no AI reviewer account)"); continue; }
    if (d.action !== "needs_owner") {
      try { await perform(bot, it, d); acted++; }
      catch (e) {
        failed++;
        const m = String(e.message || e);
        // A timeout, a 5xx, a rate limit or an expired session is retried next run, unrecorded.
        if (!/-> 4\d\d/.test(m) || /-> (401|408|429)/.test(m)) { log("  failed (will retry next run):", m.slice(0, 200)); await sleep(1000); continue; }
        action = "needs_owner"; note = "The AI tried to act and the database refused: " + m.slice(0, 300); log("  refused:", note);
      }
    } else owner++;
    await rest("PATCH", `review_ai_verdicts?item_kind=eq.${it.item_kind}&item_id=eq.${it.item_id}`,
      { auto_action: action, auto_note: note.slice(0, 600), auto_at: new Date().toISOString(), auto_hash: it.item_hash }, KEY, { Prefer: "return=minimal" });
    await sleep(1000);
  }
  log(`apply: acted on ${acted}, left ${owner} for the owner, ${failed} refused by the database.`);
  return { acted, owner, failed };
}

async function main() {
  await acquireSlot();
  try {
    // Safety first: those reports have a 24-hour clock, and a suggestion costs one short call each.
    if (!has("--no-safety") && !DRY && !ONLY) await safetySuggestions();
    if (!has("--no-research") && !DRY) {
      const q = exportQueue(!!ONLY);
      const due = (q.items || []).filter((it) => !ONLY || ONLY.has(it.item_id));
      if (due.length) storeVerdicts(await research(due));
      else log("research: nothing due.");
      if (!has("--no-deep")) {
        const cands = await deepCandidates();
        if (cands.length) { log(`deeper research: ${cands.length} one-source item(s) waiting; taking ${Math.min(cands.length, DEEP_LIMIT)} this run.`); storeVerdicts(await deepResearch(cands.slice(0, DEEP_LIMIT))); }
        else log("deeper research: nothing waiting.");
      }
    }
    if (!has("--no-apply")) await apply();
  } finally { releaseSlot(); fs.rmSync(TMP, { recursive: true, force: true }); }
}

async function selftest() {
  const base = { item_kind: "contribution", item_id: "x", item_hash: "h", field: "grade", field_label: "Grade", current_value: "5.8", suggested_value: "5.9", also_ids: [] };
  const v = (o) => ({ item_hash: "h", verdict: "agree", confidence: "2-source", ai_value: null, reasoning: "Two guidebooks say 5.9.", ...o });
  const cases = [
    ["no verdict", base, null, "needs_owner"],
    ["stale verdict", base, v({ item_hash: "old" }), "needs_owner"],
    ["unsure", base, v({ verdict: "unsure", confidence: "none" }), "needs_owner"],
    ["1-source agree: deeper research first, not the owner", base, v({ confidence: "1-source" }), "deeper"],
    ["1-source disagree: deeper research first, never a turn-down", base, v({ confidence: "1-source", verdict: "disagree" }), "deeper"],
    ["1-source flag: deeper research first", { ...base, item_kind: "flag", suggested_value: null }, v({ confidence: "1-source", verdict: "disagree" }), "deeper"],
    ["1-source proposal: deeper research first", { ...base, field: "new_route", suggested_value: { name: "X" } }, v({ confidence: "1-source" }), "deeper"],
    ["still 1-source after the deeper phase", base, v({ confidence: "1-source", model: "claude opus (review-autopilot, deep)" }), "needs_owner"],
    ["2-source found by the deeper phase", base, v({ model: "claude opus (review-autopilot, deep)" }), "approve"],
    ["nothing found at all is not sent deeper", base, v({ verdict: "unsure", confidence: "none" }), "needs_owner"],
    ["2-source agree", base, v({}), "approve"],
    ["agree, AI value = climber's (case/space)", { ...base, suggested_value: "Mount  Baker" }, v({ ai_value: "mount baker" }), "approve"],
    ["agree, AI refines", base, v({ ai_value: "5.9+" }), "approve_ai_value"],
    ["agree, AI value wrong shape", base, v({ ai_value: [1] }), "needs_owner"],
    ["removes something", { ...base, removes_something: true }, v({}), "needs_owner"],
    ["locked detail, sources agree with the climber", { ...base, challenges_lock: true }, v({}), "needs_owner"],
    ["locked detail, AI refines", { ...base, challenges_lock: true }, v({ ai_value: "5.9+" }), "needs_owner"],
    ["locked detail, page right", { ...base, challenges_lock: true }, v({ verdict: "disagree", ai_value: "5.8" }), "turn_down"],
    ["locked detail, page right, no value", { ...base, challenges_lock: true }, v({ verdict: "disagree" }), "turn_down"],
    ["locked detail, a third value", { ...base, challenges_lock: true }, v({ verdict: "disagree", ai_value: "5.10a" }), "needs_owner"],
    ["locked detail, partly", { ...base, challenges_lock: true }, v({ verdict: "partly", ai_value: "5.9" }), "needs_owner"],
    ["disagree, page right", base, v({ verdict: "disagree", ai_value: "5.8" }), "turn_down"],
    ["disagree, no value", base, v({ verdict: "disagree" }), "turn_down"],
    ["disagree, page also wrong", base, v({ verdict: "disagree", ai_value: "5.10a" }), "approve_ai_value"],
    ["partly, no value", base, v({ verdict: "partly" }), "needs_owner"],
    ["partly with value", base, v({ verdict: "partly", ai_value: "5.9" }), "approve"],
    ["flag, page right", { ...base, item_kind: "flag", suggested_value: null }, v({ verdict: "disagree" }), "dismiss_flag"],
    ["flag, fix", { ...base, item_kind: "flag", suggested_value: null }, v({ ai_value: "5.10a" }), "fix_flag"],
    ["flag, AI = page", { ...base, item_kind: "flag", suggested_value: null }, v({ ai_value: "5.8" }), "dismiss_flag"],
    ["flag, no value", { ...base, item_kind: "flag", suggested_value: null }, v({}), "needs_owner"],
    ["flag, whole route", { ...base, item_kind: "flag", field: null }, v({ ai_value: "x" }), "needs_owner"],
    ["proposal agree, no dupes", { ...base, field: "new_route", suggested_value: { name: "X" } }, v({}), "approve_proposal", { duplicates: 0 }],
    ["proposal agree, dupes", { ...base, field: "new_route", suggested_value: { name: "X" } }, v({}), "needs_owner", { duplicates: 2 }],
    ["proposal disagree (never auto-rejected)", { ...base, field: "new_area", suggested_value: { name: "X" } }, v({ verdict: "disagree" }), "needs_owner"],
    ["AI value carries a link", { ...base, field: "descent" , current_value: "Walk off.", suggested_value: "Rap the route." }, v({ ai_value: "See www.example.com" }), "needs_owner"],
    ["AI grade that is not a grade", base, v({ ai_value: "hard" }), "needs_owner", { gradeOk: (g) => /^5\./.test(g) }],
    ["flag pin off the map", { ...base, item_kind: "flag", field: "parking_pin", current_value: { lat: 47.5, lng: -120.7 }, suggested_value: null }, v({ ai_value: { lat: 147.5, lng: -120.7 } }), "needs_owner"],
    ["proposal partly", { ...base, field: "new_route", suggested_value: { name: "X" } }, v({ verdict: "partly", ai_value: { grade: "5.7" } }), "needs_owner"],
  ];
  let bad = 0;
  for (const [name, it, ver, want, extra] of cases) {
    const got = decide(it, ver, extra).action;
    if (got !== want) { bad++; console.log(`✗ ${name}: got ${got}, want ${want}`); } else console.log(`✓ ${name}`);
  }
  const ledger = [
    [{ item_kind: "flag", item_id: "00000000-0000-0000-0000-000000000000", item_hash: "h", verdict: "agree", confidence: "2-source", sources: [{ url: "https://a.com/x", quote: "abc" }, { url: "https://a.com/y", quote: "abc" }], reasoning: "r" }, false],
    [{ item_kind: "flag", item_id: "00000000-0000-0000-0000-000000000000", item_hash: "h", verdict: "agree", confidence: "2-source", sources: [{ url: "https://www.fs.usda.gov/x", quote: "abc" }], reasoning: "r" }, true],
    [{ item_kind: "flag", item_id: "00000000-0000-0000-0000-000000000000", item_hash: "h", verdict: "agree", confidence: "2-source", sources: [{ url: "https://a.com/x", quote: "abc" }, { url: "https://b.org/y", quote: "abc" }], reasoning: "r" }, true],
  ];
  // safety reports: what is never sent, what a usable suggestion is, and that no name or image reaches the prompt
  const rep0 = { id: "r", reported_id: "0a1b2c3d-1111-4222-8333-444455556666", reported_name: "PROBE-NAME", reason: "Harassment", detail: "keeps messaging me", target_kind: "message", snapshot: "you are useless, quit climbing", snapshot_media: ["https://x.example/secret.jpg"] };
  const good = { summary: "One climber sent another an insulting message.", rule: "harassment_hate_or_private_info", content_action: "remove", account_action: "suspend", urgent: false, reasoning: "A direct insult; first report." };
  const pr = safetyPrompt(rep0, { reportsAbout: 2 });
  const safety = [
    ["an ordinary report is sent", !neverSend(rep0)],
    ["a report naming a minor is never sent", neverSend({ ...rep0, detail: "she says she is underage" })],
    ["a report with sexual content is never sent", neverSend({ ...rep0, snapshot: "send nudes" })],
    ["a reason about a child is never sent", neverSend({ ...rep0, reason: "A child at risk" })],
    ["an age under 18 is never sent, however it is written", ["She told me she is 15", "he's 16 and", "a 14-year-old", "I'm 17", "aged 13", "my daughter uses this app", "9 yo"].every((d) => neverSend({ ...rep0, detail: d }))],
    ["a grade, a length or a time is not an age", ["the route is 5.10 and he lied", "the rap is 15 m", "it is 12 pitches", "he was 15 minutes late", "meet is 7 am", "the fee is 10$", "I'm 34 and he is 41"].every((d) => !neverSend({ ...rep0, detail: d }))],
    ["the prompt carries the reported text and the reason", pr.includes("you are useless") && pr.includes("Harassment")],
    ["the prompt carries no name, id or image address", !pr.includes("PROBE-NAME") && !pr.includes(rep0.reported_id) && !pr.includes("secret.jpg")],
    ["the prompt leaves the child-safety rule out (those reports never reach it)", !/NCMEC|minor/i.test(pr)],
    ["a complete suggestion is usable", !checkSuggestion(good).length],
    ["an action outside the list is refused", checkSuggestion({ ...good, account_action: "delete" }).length > 0],
    ["a suggestion with no reasoning is refused", checkSuggestion({ ...good, reasoning: "" }).length > 0],
    ["no answer is refused", checkSuggestion(null).length > 0],
    ["the fingerprint follows the text", reportHash(rep0) !== reportHash({ ...rep0, snapshot: "edited" }) && reportHash(rep0) === reportHash({ ...rep0, reported_name: "x" })],
  ];
  safety.forEach(([name, ok]) => { if (!ok) { bad++; console.log(`✗ safety: ${name}`); } else console.log(`✓ safety: ${name}`); });
  ledger.forEach(([v2, ok], i) => { const pass = !checkVerdict(v2).length; if (pass !== ok) { bad++; console.log(`✗ ledger #${i}`); } else console.log(`✓ ledger #${i}`); });
  console.log(bad ? `review-autopilot selftest: ${bad} FAILED` : `review-autopilot selftest: all ${cases.length + ledger.length + safety.length} passed`);
  if (bad) process.exit(1);
}

if (!has("--selftest")) {
  main().catch((e) => { log("review-autopilot failed:", e.message || e); releaseSlot(); process.exit(1); });
}
