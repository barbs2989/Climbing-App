// The rows census-finder-filters.mjs found a grade range or a type chip reading wrongly, repaired one at a time.
//   node scripts/oneoff/fix-finder-grade-rows.mjs plan <snapshot dir> plan.json     (no database)
//   node scripts/oneoff/fix-finder-grade-rows.mjs apply plan.json [--limit N]       (service key, 1 write a second)
// Each plan row names what the row must STILL hold (grade text, scale, type) and what to set; apply re-reads the live
// row first and skips it when anything it relies on has changed, then re-reads after the write. Nothing here changes
// a grade a climber sees: only which scale it is filed on, the number parsed from the same text, or (for the 55
// "walk-up" rows, a type no chip carries) the type, to mountaineering, which is what the catalog calls a walk-up.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib";
import { gradeNumFrom, classNumFrom } from "../../lib/grade.js";
const [mode, a1, a2] = process.argv.slice(2); const sleep = ms => new Promise(r => setTimeout(r, ms));
const HAS_V = /\bV\s*(\d|B\b|-?\s*easy|\?)/i, HAS_YDS = /\b5\.\d/;
function planRow(r) {
  const g = typeof r.grade === "string" ? r.grade.trim() : "", d = r.discipline, gs = r.grade_system, gn = r.grade_num == null ? null : Number(r.grade_num);
  const same = (x, y) => x != null && y != null && Math.abs(x - y) < 0.001;
  if (d === "walk-up") return { why: "walk-up is mountaineering", set: { discipline: "mountaineering" } };
  if (!g) return null;
  if (d === "bouldering") {
    if (HAS_YDS.test(g) && !HAS_V.test(g) && gs !== "yds") { const n = gradeNumFrom(g, "yds"); return n == null ? null : { why: "boulder graded in 5.x alone", set: { grade_system: "yds", grade_num: n } }; }
    if (HAS_V.test(g) && !/\?/.test(g)) { const n = gradeNumFrom(g, "v"); if (n != null && (gs !== "v" && !HAS_YDS.test(g) || (gs === "v" && gn == null))) return { why: "V grade with no number or a mislabelled scale", set: { grade_system: "v", grade_num: n } }; }
    return null;
  }
  if (["sport", "trad", "toprope"].includes(d) && /^5\.\d+[a-d]?([+-]|\/[a-d])?(\s+(R|X|PG|PG13|PG-13))?$/i.test(g)) {
    const n = gradeNumFrom(g, "yds"); if (n != null && (gs !== "yds" || !same(gn, n))) return { why: "5.x number or scale does not match the grade text", set: { grade_system: "yds", grade_num: n } };
  }
  if (d === "aid" && gs === "yds" && HAS_YDS.test(g) && /\b[AC]\d/.test(g)) { const n = gradeNumFrom(g, "aid"); if (n != null && same(gn, n)) return { why: "aid number filed on the 5.x scale", set: { grade_system: "aid" } }; }
  if (["scrambling", "mountaineering"].includes(d) && gs !== "class" && !HAS_YDS.test(g)) { const n = classNumFrom(g); if (n != null && /^(class\s*\d(\s*[-–]\s*\d)?|\d(st|nd|rd|th)(\s+class)?)$/i.test(g)) return { why: "Class grade filed on another scale", set: { grade_system: "class", grade_num: n } }; }
  if (d === "mixed" && r.mixed_grade_num == null && gs !== "m") { const n = gradeNumFrom(g, "m"); if (n != null && /\bM\d/.test(g)) return { why: "M grade in the text, no M number", set: { mixed_grade_num: n } }; }
  return null;
}
if (mode === "plan") {
  const plan = []; const by = {};
  for (const f of fs.readdirSync(a1).filter(f => f.endsWith(".json.gz"))) for (const r of JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(a1, f)))).routes || []) {
    const p = planRow(r); if (!p) continue;
    plan.push({ id: r.id, name: r.name, expect: { grade: r.grade ?? null, grade_system: r.grade_system ?? null, discipline: r.discipline ?? null, grade_num: r.grade_num ?? null }, ...p }); by[p.why] = (by[p.why] || 0) + 1;
  }
  fs.writeFileSync(a2, JSON.stringify(plan, null, 1)); console.log(plan.length + " rows planned", by);
} else if (mode === "apply") {
  const { SUPABASE_URL, requireServiceKey, headers, patchRow } = await import("../lib/supabase-env.mjs");
  const key = requireServiceKey(), plan = JSON.parse(fs.readFileSync(a1, "utf8")), li = process.argv.indexOf("--limit"), limit = li > 0 ? Number(process.argv[li + 1]) : Infinity;
  const doneFile = a1.replace(/\.json$/, "") + ".done.json", done = fs.existsSync(doneFile) ? JSON.parse(fs.readFileSync(doneFile, "utf8")) : {};
  const cols = "id,grade,grade_system,discipline,grade_num,mixed_grade_num,rock_grade_num";
  const read = async id => { const t0 = Date.now(); const r = await fetch(`${SUPABASE_URL}/rest/v1/routes?id=eq.${encodeURIComponent(id)}&select=${cols}`, { headers: headers(key) }); if (!r.ok) throw new Error("read " + id + " " + r.status + " " + (await r.text()).slice(0, 120)); const ms = Date.now() - t0; if (ms > 10000) throw new Error("SLOW read " + ms + " ms: stopping"); return (await r.json())[0]; };
  let wrote = 0, skipped = 0, n = 0;
  for (const p of plan) {
    if (done[p.id] || n >= limit) continue; n++;
    let row; try { row = await read(p.id); } catch (e) { console.log(String(e.message)); if (/SLOW/.test(e.message)) break; await sleep(60000); try { row = await read(p.id); } catch (e2) { console.log("still failing, stopping: " + e2.message); break; } }
    if (!row) { done[p.id] = "gone"; skipped++; continue; }
    const drift = ["grade", "grade_system", "discipline"].filter(k => (row[k] ?? null) !== (p.expect[k] ?? null));
    if (drift.length) { done[p.id] = "changed: " + drift.join(","); skipped++; console.log("skip " + p.id + " (" + done[p.id] + ")"); continue; }
    let after; try { after = await patchRow("routes", p.id, p.set); } catch (e) { console.log("write failed, backing off 60 s: " + e.message); await sleep(60000); try { after = await patchRow("routes", p.id, p.set); } catch (e2) { console.log("still failing, stopping: " + e2.message); break; } }
    const bad = Object.keys(p.set).filter(k => String(after[k]) !== String(p.set[k]) && Number(after[k]) !== Number(p.set[k]));
    done[p.id] = bad.length ? "MISMATCH " + bad.join(",") : "ok"; if (bad.length) console.log("MISMATCH " + p.id, bad, after); else wrote++;
    if (wrote % 25 === 0) { fs.writeFileSync(doneFile, JSON.stringify(done)); console.log(new Date().toISOString().slice(11, 19) + " wrote " + wrote + ", skipped " + skipped); }
    await sleep(1000);
  }
  fs.writeFileSync(doneFile, JSON.stringify(done));
  const v = Object.values(done); console.log(`done: ${v.filter(x => x === "ok").length} ok, ${v.filter(x => x !== "ok").length} not written, ${plan.length - v.length} left`);
} else { console.log("plan <snapshot dir> <plan.json> | apply <plan.json> [--limit N]"); process.exit(1); }
