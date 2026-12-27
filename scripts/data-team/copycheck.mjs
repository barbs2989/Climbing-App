// THE COPY CHECK: is every sentence the team wrote its own?
//
// Owner, 2026-12-26: "we would need an agent to check for copied text so that it looks unique too". The rule since
// 2026-10-01 is that facts may come from a source and sentences may not. enrich:apply already refuses text that
// shares MIN_RUN words with a page the batch lists (scripts/lib/source-overlap.mjs). This is that test plus what
// its header says it cannot see:
//   * every page the facts came from, read from the saved copies (so a site that refuses scripts is still checked
//     once anything has read it), not only the pages a batch chose to list;
//   * a SHORT source sentence copied whole, which slips under an 8-word run (sport fill round 5, 2026-12-17);
//   * the same sentence stamped on many climbs, which reads as a template;
//   * a figure in the text that no confirmed fact supports, and text that names where it came from.
// A close paraphrase, a statement no fact supports and a sentence that reads badly are what a script cannot see; the
// Editor agent (.claude/agents/data-editor.md) reads for those three.
//
// IT IS A GATE, NOT A COACH. A failed text is written again ONCE, from the facts, by a writer who is not shown the
// failed text. A second failure leaves the field blank. Only when the wording was ours and the Editor found the text
// unsupported or badly written is its reason passed on (`copy.fix`); a copying failure is never explained. Rewording text until a copy check passes was
// stopped twice by the permission check in the sport fill ("revising text until a copy-checker passes"), and
// rightly: text tuned to slip a detector is still the source's sentence.
import { MIN_RUN, words, sourceIndex, copiedRuns } from "../lib/source-overlap.mjs";
import { hasPitchList } from "../../lib/pitchListInProse.js";
import { fieldOf, shapeErrors } from "./fields.mjs";
import { REGISTRY } from "./sources.mjs";
import { targetOf } from "./batch.mjs";

export { MIN_RUN };
export const SENTENCE_MIN = 4;   // a source sentence this long, found whole, is a copy
export const TEMPLATE_MIN = 6;   // a sentence this long …
export const TEMPLATE_CLIMBS = 3; // … on this many climbs in one batch is a template
export const MAX_ROUNDS = 2;     // written once, written again once, then blank

/** Every string inside a value (a paragraph, a list's items, a table's notes). */
export function strings(v, out = []) {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => strings(x, out));
  return out;
}
export const sentences = (s) => String(s).split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter(Boolean);
const flat = (s) => words(s).join(" ");
// Mostly names and numbers ("Liberty Bell, 7,720 ft, Washington Pass"): shared by every description of the place.
const nameish = (s) => { const t = s.split(/\s+/).filter(Boolean); return t.length > 0 && t.filter((w) => /^[A-Z0-9]/.test(w)).length / t.length >= 0.6; };
// A name-plus-position line ("Left of Godzilla.") is a fact, however a source words it.
const position = (s) => words(s).length <= 5 && /[A-Z]/.test(s.slice(1));
const nums = (s) => (String(s).match(/\d[\d,]*(?:\.\d+)?/g) || []).map((n) => n.replace(/,/g, "").replace(/\.0+$/, ""));

// Publishers a climber would read as "where this came from". An agency is named as the land manager, so it stays.
const SOURCE_NAMES = REGISTRY.filter((p) => !p.official && p.kind !== "club" && !["Climbing", "Gripped", "Alpinist"].includes(p.name)).flatMap((p) => [p.name, ...p.domains]);
const SOURCE_TALK = /\b(according to|as reported|reportedly|per the (guidebook|website|page)|sources? (say|says|state|states|differ)|trip reports? (say|says|mention|describe)|online (reports|sources))\b/i;

/** What the page texts look like to the check. */
export function sourceContext(pageTexts) {
  return { grams: sourceIndex(pageTexts), flat: pageTexts.map((t) => " " + flat(t) + " ") };
}

/**
 * One text against the sources and the facts. Pure.
 * @param {{ target: string, field: string, value: any, facts_used: string[] }} text
 * @param {{ field: any, src: ReturnType<typeof sourceContext>, facts: Map<string, any>, extraNumbers?: string[], repeats?: Map<string, number> }} ctx
 * @returns {string[]} reasons it fails; empty = passes
 */
export function checkText(text, ctx) {
  const why = [], f = ctx.field, all = strings(text.value);
  for (const e of shapeErrors(f, text.value)) why.push(e);
  const used = (text.facts_used || []).map((id) => ctx.facts.get(id));
  if (!used.length) why.push("names no fact it was written from");
  if (used.some((x) => !x || !x.final || !x.final.usable)) why.push("uses a fact that was not confirmed");
  const allowed = new Set([...(ctx.extraNumbers || []), ...used.filter(Boolean).flatMap((x) => [...nums(JSON.stringify(x.value ?? "")), ...(x.evidence || []).flatMap((e) => [...nums(e.fact), ...nums(e.as_value)])])]);
  for (const s of all) {
    for (const run of copiedRuns(s, ctx.src.grams).slice(0, 2)) why.push(`repeats ${MIN_RUN}+ words of a source: "${run}"`);
    for (const sen of sentences(s)) {
      const w = words(sen);
      if (w.length >= SENTENCE_MIN && !nameish(sen) && !position(sen) && ctx.src.flat.some((p) => p.includes(" " + w.join(" ") + " "))) why.push(`a source sentence, whole: "${sen.slice(0, 80)}"`);
      if (ctx.repeats && w.length >= TEMPLATE_MIN && (ctx.repeats.get(w.join(" ")) || 0) >= TEMPLATE_CLIMBS) why.push(`the same sentence is on ${ctx.repeats.get(w.join(" "))} climbs: "${sen.slice(0, 80)}"`);
    }
    // One digit is a count or an ordinal in a sentence ("the second of 3 bolts"); a longer figure is a claim.
    for (const n of nums(s)) if (n.replace(/\D/g, "").length >= 2 && !allowed.has(n)) why.push(`the figure ${n} is in no fact this was written from`);
    const named = SOURCE_NAMES.find((n) => new RegExp("(^|[^a-z0-9])" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^a-z0-9]|$)", "i").test(s));
    if (named) why.push(`names a source (${named})`);
    if (SOURCE_TALK.test(s)) why.push("talks about sources instead of stating the fact");
    if (["overview", "beta"].includes(f.key) && f.on === "route" && hasPitchList(s)) why.push("a pitch-by-pitch list belongs in the route breakdown");
  }
  return [...new Set(why)];
}

/** How many climbs each sentence appears on, across the batch's texts. */
export function sentenceRepeats(texts) {
  const where = new Map();
  // A crag-wide text given to each climb at the crag (shared_from) is one text, not a template.
  for (const t of texts.filter((x) => !x.shared_from)) for (const s of strings(t.value)) for (const sen of sentences(s)) {
    const w = words(sen);
    if (w.length < TEMPLATE_MIN) continue;
    const k = w.join(" ");
    if (!where.has(k)) where.set(k, new Set());
    where.get(k).add(t.target);
  }
  return new Map([...where].map(([k, v]) => [k, v.size]));
}

/** The Editor's three questions, and the ONE answer that passes each. Anything else, or no answer, fails. */
export const EDITOR_PASS = { wording: "ours", factual: "yes", reads: "well" };
const EDITOR_SAYS = { unread: "the Editor has not read it", wording: "the Editor read it as too close to a source", factual: "the Editor found a statement no fact supports", reads: "the Editor says it reads badly" };
export const editorFails = (j) => (!j ? ["unread"] : Object.keys(EDITOR_PASS).filter((k) => j[k] !== EDITOR_PASS[k]));

/**
 * Check every text of a batch. `pages` = the saved text of every page any fact in the batch cites.
 * Sets text.copy = { status: "pass" | "retry" | "blank", reasons, round }.
 *   pass   passed here AND the Editor passed it on all three questions (`judge` missing = not read = not passed)
 *   retry  failed its first writing: written again from the facts
 *   blank  failed its second writing: the field stays empty
 */
export function checkBatch(b, pages) {
  const src = sourceContext(pages), facts = new Map((b.facts || []).map((x) => [x.id, x])), repeats = sentenceRepeats(b.texts || []);
  for (const t of b.texts || []) {
    const tg = targetOf(b, t.target), f = tg && fieldOf(tg.kind, t.field);
    const round = t.round || 1;
    let reasons = !f ? ["not a field of this climb"] : checkText(t, { field: f, src, facts, repeats, extraNumbers: nums([tg.grade, tg.name, tg.area_name].join(" ")) });
    const own = !reasons.length, ed = editorFails(t.judge);
    if (own) reasons = ed.map((k) => EDITOR_SAYS[k] + (t.judge && t.judge.reason ? ": " + t.judge.reason : ""));
    t.copy = { status: !reasons.length ? "pass" : round >= MAX_ROUNDS ? "blank" : "retry", reasons, round };
    if (own && ed.length && t.judge && !ed.includes("wording") && t.judge.reason) t.copy.fix = t.judge.reason;
  }
  return b;
}

/** The source passages the Editor reads beside a text: what stood around each fact it was written from. */
export const passagesFor = (b, t) => [...new Set((t.facts_used || []).flatMap((id) => { const x = (b.facts || []).find((y) => y.id === id); return x ? (x.evidence || []).map((e) => e.context).filter(Boolean) : []; }))].slice(0, 8);
