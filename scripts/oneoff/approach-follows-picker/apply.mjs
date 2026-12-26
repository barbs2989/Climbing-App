// Every way in gets its START, so the picker (HOW YOU GET THERE) can offer it honestly.
// Owner note 2026-12-25: "We need to have all the how you get there options to match the approaches ...
// Do online research to fill in the missing data". The page now draws only the picked way in
// (lib/approaches.js approachOptions), so each card must say where it starts:
//   same       leaves from the row's stored trailhead            -> sameStart:true
//   trailhead  its own trailhead, two agreeing sources            -> trip.approachLogistics (name + pin)
//   via        reached by climbing another catalog route first    -> viaRouteId
//   main       the way in the row itself describes                -> storedRow:true when the page would pick another
// plus, where the row's own way in had no card (link-up cards only) a main card is added, and where one
// paragraph narrated two ways in the second gets its own card and leaves the paragraph.
// Research verdicts, with their sources: audits/approach-follows-picker/batch-NN.json (never shown in the app).
//
//   node scripts/oneoff/approach-follows-picker/apply.mjs --batch 02 [--apply]
import fs from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { runDataJob } from "../../lib/data-job.mjs";
import { requireServiceKey, selectAllIn } from "../../lib/supabase-env.mjs";
import { approachOptions, isSwitchableVariant } from "../../../lib/approaches.js";

const arg = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const B = arg("--batch");
if (!B) { console.error("--batch NN"); process.exit(1); }
const verdicts = JSON.parse(fs.readFileSync(new URL(`../../../audits/approach-follows-picker/batch-${B}.json`, import.meta.url), "utf8"));
const ids = verdicts.map((v) => v.id);
const live = new Map((await selectAllIn("routes", "id,name,area_id,lat,lng,approach,approach_variants,approach_logistics", "id", ids, { key: requireServiceKey(), pageSize: 100 })).map((r) => [r.id, r]));
const viaIds = [...new Set(verdicts.flatMap((v) => [...(v.ways || []), ...(v.newCards || [])].map((w) => w.viaRouteId).filter(Boolean)))];
const viaLive = new Set(viaIds.length ? (await selectAllIn("routes", "id", "id", viaIds, { key: requireServiceKey(), pageSize: 100 })).map((r) => r.id) : []);

const km = (a, b, c, d) => { const R = 6371, r = Math.PI / 180, x = (d - b) * r * Math.cos(((a + c) / 2) * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * R; };
const badText = (s) => { const t = String(s || ""); if (/https?:|www\./i.test(t)) return "a link"; if (/\p{Extended_Pictographic}/u.test(t)) return "an emoji"; if (/\b[A-Z]{5,}\b/.test(t.replace(/\b(?:NFR|USFS|SR|US|FR|PCT|NPS|BLM|AMR|WI|AI|II|III|IV|VI|VII|NCNP)\b/g, ""))) return "ALL CAPS"; if (/\b(?:according to|mountain project|summitpost|guidebook|wta|peakbagger|trip reports? say|sources?)\b/i.test(t)) return "names a source"; return null; };
const sentences = (s) => String(s || "").replace(/\s+/g, " ").split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);

const plan = [], skipped = [], notes = [];
for (const v of verdicts) {
  const row = live.get(v.id);
  const skip = (why) => skipped.push(`${v.id}: ${why}`);
  if (!row) { skip("no such route now"); continue; }
  if (v.single) continue;
  const cards = (Array.isArray(row.approach_variants) ? row.approach_variants : []).map((c) => (c ? { ...c } : c));
  const al = row.approach_logistics || {};
  let bad = null, mainIdx = -1;
  const place = (card, w, label) => {
    if (isSwitchableVariant(card)) return;                       // already has a start of its own
    if (w.confidence === "low") { notes.push(`${v.id} ${label}: low confidence, left unplaced`); return; }
    if (w.kind === "same") card.sameStart = true;
    else if (w.kind === "via") {
      if (!w.viaRouteId || w.viaRouteId === v.id || !viaLive.has(w.viaRouteId)) { bad = `${label}: via route ${w.viaRouteId} is not a live route`; return; }
      card.viaRouteId = w.viaRouteId;
    } else if (w.kind === "trailhead") {
      const t = w.trailhead || {};
      if (!t.name || !isFinite(t.lat) || !isFinite(t.lng)) { bad = `${label}: trailhead without a name or pin`; return; }
      if ((w.sources || []).length < 2) { notes.push(`${v.id} ${label}: one source only, left unplaced`); return; }
      const far = row.lat != null && row.lng != null ? km(row.lat, row.lng, t.lat, t.lng) : 0;
      if (far > 80) { bad = `${label}: trailhead is ${Math.round(far)} km from the climb`; return; }
      if (al.trailheadLat != null && km(al.trailheadLat, al.trailheadLng, t.lat, t.lng) < 0.3) { card.sameStart = true; notes.push(`${v.id} ${label}: its trailhead is the stored one, marked sameStart`); return; }
      const tl = { trailhead: String(t.name).trim(), trailheadLat: +(+t.lat).toFixed(5), trailheadLng: +(+t.lng).toFixed(5) };
      if (isFinite(t.elevFt) && t.elevFt > 0) tl.trailheadElevFt = Math.round(t.elevFt);
      card.trip = { approachLogistics: tl };
    } else if (w.kind !== "unplaced") { bad = `${label}: unknown kind ${w.kind}`; return; }
    if (w.kind === "trailhead" || w.kind === "via") {
      if (w.distMi != null && card.distMi == null && isFinite(w.distMi)) card.distMi = +w.distMi;
      if (w.gainFt != null && card.gainFt == null && isFinite(w.gainFt)) card.gainFt = Math.round(w.gainFt);
      if (w.hours && !card.hours) card.hours = String(w.hours);
    }
  };
  for (const w of v.ways || []) {
    const card = cards[w.index];
    if (!card) { bad = `no card ${w.index}`; break; }
    if (w.name && card.name !== w.name) { bad = `card ${w.index} is now "${card.name}"`; break; }
    if (w.kind === "main") { mainIdx = w.index; continue; }
    place(card, w, `card ${w.index}`);
  }
  for (const n of v.cardNotesNew || []) {
    const card = cards[n.index];
    if (!card) { bad = `no card ${n.index} for new notes`; break; }
    const old = String(card.notes || "").replace(/\s+/g, " ");
    if (!sentences(n.notes).every((s) => old.includes(s))) { bad = `card ${n.index}: the trimmed notes hold a sentence the card did not`; break; }
    card.notes = n.notes;
  }
  const set = {};
  if (v.approachNew != null && !bad) {
    const old = String(row.approach || "").replace(/\s+/g, " ");
    if (!sentences(v.approachNew).every((s) => old.includes(s))) bad = "the trimmed paragraph holds a sentence the row did not";
    else if (String(v.approachNew).trim().length < 40) bad = "the trimmed paragraph is nearly empty";
    else set.approach = String(v.approachNew).trim();
  }
  const added = [];
  for (const [i, n] of (v.newCards || []).entries()) {
    const card = { name: String(n.name || "").trim(), notes: String(n.notes || "").trim() };
    if (!card.name || !card.notes) { bad = `new card ${i + 1} has no name or notes`; break; }
    if (n.whyThisWay) card.whyThisWay = String(n.whyThisWay).trim();
    for (const s of [card.name, card.notes, card.whyThisWay]) { const b = badText(s); if (b) bad = `new card ${i + 1} holds ${b}`; }
    place(card, n, `new card ${i + 1}`);
    added.push(card);
  }
  if (bad) { skip(bad); continue; }
  // A second run of a batch must change nothing: a card already on the row under the same name is replaced in place.
  let out = cards.slice();
  for (const card of added) { const at = out.findIndex((c) => c && c.name === card.name); if (at >= 0) out[at] = { ...out[at], ...card }; else out.push(card); }
  if (v.mainCard) {
    const name = String(v.mainCard.name || "").trim(), b = badText(name);
    if (!name || b) { skip(`main card name ${b ? "holds " + b : "is empty"}`); continue; }
    if (!row.approach && !al.trailhead) { skip("a main card was proposed but the row has no way in of its own"); continue; }
    const m = { name, storedRow: true };
    if (!out.some((c) => c && c.primary === true)) m.primary = true;
    // The verdicts address cards by position, and adding the main card moves them: a row that already holds it was done.
    if (cards.some((c) => c && c.name === name && c.storedRow === true)) { skip("already applied (the main card is on the row); a second run would misplace the verdicts"); continue; }
    out = [m, ...out]; mainIdx = 0;
  } else if (mainIdx >= 0) {
    if (added.length && !out.some((c) => c && c.primary === true)) out[mainIdx].primary = true; // the text itself calls the others alternates
    const st = approachOptions({ approachVariants: out }).find((o) => o.stored);
    if (!isSwitchableVariant(out[mainIdx]) && (!st || st.index !== mainIdx)) { out.forEach((c) => { if (c) delete c.storedRow; }); out[mainIdx].storedRow = true; }
  }
  if (!isDeepStrictEqual(out, row.approach_variants)) set.approach_variants = out;
  if (!Object.keys(set).length) continue;
  const left = approachOptions({ approachVariants: out }).filter((o) => o.described && !o.sameStart).length;
  if (left) notes.push(`${v.id}: ${left} way(s) in still without a start on file`);
  plan.push({ id: v.id, expect: { name: row.name, area_id: row.area_id, approach_variants: row.approach_variants, approach: row.approach }, set });
}
skipped.forEach((s) => console.log("  skipped  " + s));
notes.forEach((s) => console.log("  note     " + s));
console.log(`batch ${B}: ${verdicts.length} verdict(s), ${verdicts.filter((v) => v.single).length} one way in, ${plan.length} to write, ${skipped.length} skipped`);
if (plan.length) await runDataJob({ job: `approach-follows-picker-${B}`, plan });
