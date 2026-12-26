#!/usr/bin/env node
// When the pitch lists left the descriptions (#4807), 683 routes already had a route breakdown, so only the
// description was trimmed. This writes back what that removed text said that the pitch rows did not: a sentence
// appended to the pitch's notes, a grade or a length filled where the row had none. Nothing a row already holds
// is changed. It also takes the pitch list out of the 20 `beta` texts that still carried one.
//
// Input: audits/pitch-details-into-rows/ (in/ = removed text + rows as read, out/ = what each reader found missing,
// BRIEF.md = their instructions). A reader's addition is used only when every word of it is in the removed text,
// in order, and it says something no field of the live row says. Dry run by default; --apply writes (runDataJob:
// undo file in records/undo/, every row re-read and compared).
import fs from "node:fs";
import { runDataJob } from "../lib/data-job.mjs";
import { requireServiceKey, selectAllIn } from "../lib/supabase-env.mjs";

const dir = "audits/pitch-details-into-rows/";
const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const ins = new Map(), outs = new Map();
for (const f of fs.readdirSync(dir + "in")) for (const x of readJson(dir + "in/" + f)) ins.set(x.id, x);
for (const f of fs.readdirSync(dir + "out")) for (const x of readJson(dir + "out/" + f)) outs.set(x.id, x);
const betaOut = fs.existsSync(dir + "out-beta.json") ? readJson(dir + "out-beta.json") : [];
for (const x of betaOut) outs.set(x.id, x);

// The text and the table count pitches differently on these, so a detail could land on the wrong row: left alone.
const SKIP = new Set(["wa_rikki_tikki_tavi"]); // three more were skipped on the first run; research found their tables right (flags/), so their details go in too
// The text described a pitch the table has no row for. Its facts go on the nearest row, in our words.
const BY_HAND = {
  co_right_of_passage: { pitch: "1", text: "Before it, a bonus pitch (5.easy) reaches the ledge from the Abyss Trail." },
  nh_the_superior_races: { pitch: "2", text: "A third pitch (5.6, 80 ft) goes 20 ft right, then a blocky finish; reportedly dirty and harder." },
  wy_grand_teton_wish_you_were_here: { pitch: "3", text: "Beyond, the Gold Stair leads into the Upper Exum." },
};

const words = (s) => String(s || "").toLowerCase().split(/\s+/).map((w) => w.replace(/^[^a-z0-9#~+.]+|[^a-z0-9+]+$/g, "")).filter(Boolean);
const isSubsequence = (text, source) => { const a = words(text), b = words(source); let j = 0; for (const w of b) if (j < a.length && w === a[j]) j++; return j === a.length; };
const STOP = new Set("the a an and or to of in on at by for with from then up is are it its this that into onto over past as be can you your which where pitch about feet foot ft m more less just very also here there one two".split(" "));
const stem = (w) => w.replace(/(ing|ed|es|s|ly)$/, "");
const rowSays = (row) => { const parts = []; for (const [k, v] of Object.entries(row)) { if (v == null || v === false) continue; parts.push(k === "crux" ? "crux" : String(v)); if (k === "bolts") parts.push("bolts bolt"); if (k === "lengthM" && +v) { const ft = v * 3.28084; parts.push(String(Math.round(ft)), String(Math.round(ft / 5) * 5), String(Math.round(ft / 10) * 10)); } } return new Set(words(parts.join(" ")).flatMap((w) => [w, stem(w), ...w.split(/[\/\-]/)])); };
const novel = (text, row) => { const have = rowSays(row); return words(text).filter((w) => w.length > 2 && !STOP.has(w) && !have.has(w) && !have.has(stem(w)) && !w.split(/[\/\-]/).every((x) => !x || have.has(x))); };
const sentence = (t) => { let s = String(t).trim(); s = s[0].toUpperCase() + s.slice(1); return /[.!?)]$/.test(s) ? s : s + "."; };
const join = (notes, t) => { const n = String(notes || "").trim(); return n ? (/[.!?)]$/.test(n) ? n : n + ".") + " " + sentence(t) : sentence(t); };

const ids = [...outs.keys()];
const live = new Map((await selectAllIn("routes", "id,area_id,beta,pitch_detail", "id", ids, { key: requireServiceKey(), pageSize: 200 })).map((r) => [r.id, r]));
const plan = [], log = { notes: 0, grades: 0, lengths: 0, beta: 0, dropped: [] };
for (const id of ids) {
  const o = outs.get(id), src = ins.get(id), r = live.get(id);
  if (!r || !src) { log.dropped.push(`${id}: no live row or no input`); continue; }
  const set = {}, expect = { area_id: r.area_id };
  if (Array.isArray(r.pitch_detail) && r.pitch_detail.length && !SKIP.has(id)) {
    const rows = r.pitch_detail.map((p) => ({ ...p }));
    const rowOf = (n) => rows.find((p) => String(p.pitch) === String(n));
    let changed = false;
    const adds = [...(o.add || [])];
    for (const a of adds) {
      const row = rowOf(a.pitch);
      if (!row || !a.text || !String(a.text).trim()) { log.dropped.push(`${id} p${a.pitch}: no such row`); continue; }
      if (!isSubsequence(a.text, src.removed)) { log.dropped.push(`${id} p${a.pitch}: words not in the removed text: ${a.text}`); continue; }
      if (!novel(a.text, row).length) continue;
      row.notes = join(row.notes, a.text); changed = true; log.notes++;
    }
    if (BY_HAND[id]) { const row = rowOf(BY_HAND[id].pitch); if (row && !String(row.notes || "").includes(BY_HAND[id].text)) { row.notes = join(row.notes, BY_HAND[id].text); changed = true; log.notes++; } }
    for (const g of o.grade || []) {
      const row = rowOf(g.pitch);
      if (!row || row.grade || !g.grade || /\?/.test(g.grade) || id === "co_englishman_s_home") continue;
      if (!src.removed.toLowerCase().includes(String(g.grade).toLowerCase())) { log.dropped.push(`${id} p${g.pitch}: grade ${g.grade} not in the removed text`); continue; }
      row.grade = String(g.grade); changed = true; log.grades++;
    }
    for (const l of o.length || []) {
      const row = rowOf(l.pitch), n = l.ft != null ? +l.ft : +l.m;
      if (!row || row.lengthM != null || !(n > 0)) continue;
      if (!new RegExp(`(^|[^0-9])${n}([^0-9]|$)`).test(src.removed)) { log.dropped.push(`${id} p${l.pitch}: length ${n} not in the removed text`); continue; }
      row.lengthM = l.ft != null ? Math.round(n / 3.28084) : n; changed = true; log.lengths++;
    }
    if (changed) { set.pitch_detail = rows; expect.pitch_detail = r.pitch_detail; }
  }
  if ("keep" in o && !SKIP.has(id)) {
    if ((r.beta ?? "") === (o.keep || "").trim()) log.betaDone = (log.betaDone || 0) + 1; // already trimmed on the live row
    else if (r.beta !== src.removed) log.dropped.push(`${id}: beta changed since it was read`);
    else if (!isSubsequence(o.keep, r.beta)) log.dropped.push(`${id}: kept beta has words the beta does not`);
    else if (!Array.isArray(r.pitch_detail) || !r.pitch_detail.length) log.dropped.push(`${id}: no breakdown, beta left`);
    else { set.beta = o.keep && o.keep.trim() ? o.keep.trim() : null; expect.beta = r.beta; log.beta++; }
  }
  if (Object.keys(set).length) plan.push({ id, expect, set });
}
console.log(`${plan.length} routes: ${log.notes} notes added, ${log.grades} grades and ${log.lengths} lengths filled, ${log.beta} beta texts trimmed (${log.betaDone || 0} already were)`);
for (const d of log.dropped) console.log("  dropped  " + d);
if (plan.length && !fs.existsSync(dir + "plan.json")) fs.writeFileSync(dir + "plan.json", JSON.stringify(plan.map((p) => ({ id: p.id, set: p.set })), null, 1)); // the first run's plan is the record
if (plan.length) await runDataJob({ job: "pitch-details-into-rows", plan });
