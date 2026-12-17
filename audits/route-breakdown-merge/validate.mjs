// Mechanical checks on one merge batch: node validate.mjs b01   (reads in/b01.json + out/b01.json)
// Exit 1 and a list of findings when the output breaks a rule of BRIEF.md a machine can test.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const DIR = path.dirname(fileURLToPath(import.meta.url));
const NUM = /^p?\s*\d+\s*(?:[-–]\s*p?\s*\d+)?$|^pitch(?:es)?\s*\d+/i;
const BAD = /\b(according to|reportedly|summitpost|mountain project|mountainproject|peakbagger|wta\b|washington trails|cascadeclimbers|beckey|nelson|potterfield|guidebook|trip report|https?:|www\.)/i;
const CARRY = ["lengthM", "bolts", "anchor", "belay"];
const words = s => new Set(String(s || "").toLowerCase().match(/[a-z0-9][a-z0-9'.,°-]*/g) || []);
const nums = s => (String(s || "").match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => x.replace(/,/g, ""));

export function validate(inp, out) {
  const f = [];
  const byId = new Map((Array.isArray(out) ? out : []).map(o => [o && o.id, o]));
  for (const r of inp) {
    const o = byId.get(r.id);
    const say = m => f.push(`${r.id}: ${m}`);
    if (!o || !Array.isArray(o.merged) || !o.merged.length) { say("no merged list"); continue; }
    const seenPd = new Set(), seenCr = new Set();
    let lastPd = 0;
    o.merged.forEach((m, i) => {
      const at = `row ${i + 1} ("${m.pitch}")`;
      if (!m.from || !Array.isArray(m.from.pd) || !Array.isArray(m.from.cr)) { say(`${at}: no from`); return; }
      if (!m.from.pd.length && !m.from.cr.length) say(`${at}: comes from nothing`);
      if (m.pitch == null || String(m.pitch).trim() === "") say(`${at}: empty label`);
      if (typeof m.notes !== "string") say(`${at}: notes is not a string`);
      if (String(m.pitch).length > 70) say(`${at}: label is ${String(m.pitch).length} characters`);
      if (/\(crux\)/i.test(String(m.pitch))) say(`${at}: "(crux)" in the label`);
      for (const k of ["pitch", "grade", "notes"]) {
        const v = String(m[k] || "");
        if (BAD.test(v)) say(`${at}: ${k} names a source or hedges ("${(BAD.exec(v) || [])[0]}")`);
        if (/—/.test(v)) say(`${at}: ${k} has an em dash`);
        if (/\b[A-Z]{4,}\b/.test(v.replace(/\b(?:USGS|NWAC|GPS|PCT|YDS|NCNP|SNOTEL)\b/g, ""))) say(`${at}: ${k} shouts`);
      }
      m.from.pd.forEach(n => { if (!r.pitch_detail[n - 1]) say(`${at}: pd ${n} does not exist`); seenPd.add(n); });
      m.from.cr.forEach(n => { if (!r.climbing_route[n - 1]) say(`${at}: cr ${n} does not exist`); seenCr.add(n); });
      // the breakdown's own order must survive: its rows may not be reordered against each other
      if (m.from.pd.length) { const lo = Math.min(...m.from.pd); if (lo < lastPd) say(`${at}: pd ${lo} placed after pd ${lastPd}`); lastPd = Math.max(lastPd, ...m.from.pd); }
      if (m.from.pd.length === 1) {
        const p = r.pitch_detail[m.from.pd[0] - 1]; if (!p) return;
        const sole = o.merged.filter(x => x.from && x.from.pd && x.from.pd.includes(m.from.pd[0])).length === 1;
        const numbered = NUM.test(String(p.pitch == null ? p.n : p.pitch).trim());
        if (numbered) {
          if (!sole) say(`${at}: numbered pitch pd ${m.from.pd[0]} was split`);
          if (String(m.pitch) !== String(p.pitch == null ? p.n : p.pitch)) say(`${at}: numbered pitch relabelled from "${p.pitch}"`);
          if (String(m.grade || "") !== String(p.grade || "")) say(`${at}: numbered pitch grade changed from "${p.grade}"`);
          if (!!m.crux !== !!p.crux && !m.from.cr.some(n => (r.climbing_route[n - 1] || {}).crux)) say(`${at}: numbered pitch crux changed`);
        }
        if (sole) for (const k of CARRY) if (JSON.stringify(m[k] == null ? null : m[k]) !== JSON.stringify(p[k] == null ? null : p[k])) say(`${at}: ${k} changed from ${JSON.stringify(p[k])} to ${JSON.stringify(m[k])}`);
        if (sole && !m.from.cr.length && String(m.notes || "") !== String(p.notes == null ? (p.note || "") : p.notes)) say(`${at}: notes changed though nothing was merged in`);
        if (p.crux && !m.crux && sole) say(`${at}: lost crux`);
      }
      if (m.from.pd.length > 1) say(`${at}: joins ${m.from.pd.length} breakdown rows into one`);
    });
    r.pitch_detail.forEach((_, i) => { if (!seenPd.has(i + 1)) say(`pd ${i + 1} is in no merged row`); });
    r.climbing_route.forEach((_, i) => { if (!seenCr.has(i + 1)) say(`cr ${i + 1} is in no merged row`); });
    // Every number either list states must still be stated somewhere, and no new number may appear
    // unless research is recorded. Catches a dropped elevation and an invented one.
    const allIn = r.pitch_detail.map(p => [p.pitch, p.grade, p.notes, p.note].join(" ")).concat(r.climbing_route.map(s => [s.label, s.class, s.notes].join(" "))).join(" ");
    const allOut = o.merged.map(m => [m.pitch, m.grade, m.notes].join(" ")).join(" ");
    const inN = new Set(nums(allIn)), outN = new Set(nums(allOut));
    const lost = [...inN].filter(n => !outN.has(n)), added = [...outN].filter(n => !inN.has(n));
    if (lost.length) say(`numbers no longer stated: ${lost.join(", ")}`);
    if (added.length && !(Array.isArray(o.research) && o.research.length)) say(`numbers that are in neither list, with no research recorded: ${added.join(", ")}`);
    // Rough fact-loss gauge: content words of the inputs missing from the output.
    const wi = words(allIn), wo = words(allOut); let miss = 0; for (const w of wi) if (w.length > 4 && !wo.has(w)) miss++;
    const frac = miss / Math.max(1, [...wi].filter(w => w.length > 4).length);
    if (frac > 0.2) say(`${Math.round(frac * 100)}% of the inputs' longer words are gone from the merged text (read it for dropped facts)`);
  }
  for (const o of (Array.isArray(out) ? out : [])) if (!inp.some(r => r.id === (o && o.id))) f.push(`${o && o.id}: not in the input`);
  return f;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let bad = 0;
  for (const b of process.argv.slice(2)) {
    const inp = JSON.parse(fs.readFileSync(path.join(DIR, "in", b + ".json"), "utf8"));
    let out; try { out = JSON.parse(fs.readFileSync(path.join(DIR, "out", b + ".json"), "utf8")); } catch (e) { console.log(`${b}: output unreadable (${e.message})`); bad++; continue; }
    const f = validate(inp, out);
    console.log(`${b}: ${inp.length} routes, ${f.length} finding(s)`); f.forEach(x => console.log("  " + x)); bad += f.length;
  }
  process.exit(bad ? 1 : 0);
}
