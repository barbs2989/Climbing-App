// Checks cleaned descriptions: same ids, no filler left, no number that was not in the original,
// and nearly every word already in the original (an edit adds nothing). Usage: node validate.cjs c01 [c02 …]
const fs = require("fs"), path = require("path"); const PATS = require("./patterns.cjs");
const GLUE = new Set("a an and the of in on at to with for from by is are it its this that as or near park single graded grade grades include includes included has have hold holds small spot area areas climbing climb climbs route routes problem problems sector sectors boulder bouldering sport trad top-rope toprope ice mixed alpine one two three four five six seven eight nine ten up there here also plus mostly mainly between through range ranging ranges run runs running sits sit lies set which where about some few several both all only".split(" "));
const w = (s) => String(s).toLowerCase().replace(/[’‘]/g, "'").match(/[a-z][a-z'-]*|\d[\d.,]*[a-z+/-]*\d*[a-d+-]?/g) || [];
let bad = 0, n = 0;
for (const c of process.argv.slice(2)) {
  const inp = JSON.parse(fs.readFileSync(path.join(__dirname, "in", c + ".json"), "utf8"));
  let out; try { out = JSON.parse(fs.readFileSync(path.join(__dirname, "out", c + ".json"), "utf8")); } catch (e) { console.log(`✗ ${c}: no readable output (${e.message})`); bad++; continue; }
  for (const e of inp) {
    n++; const t = out[e.id]; const fail = (m) => { bad++; console.log(`✗ ${c} ${e.id}: ${m}\n    was: ${e.blurb.slice(0, 240)}\n    now: ${String(t).slice(0, 240)}`); };
    if (typeof t !== "string" || t.trim().length < 15) { fail("missing or too short"); continue; }
    const p = PATS.find((p) => p.test(t)); if (p) { fail("filler or a source name is still there: " + t.match(p)[0]); continue; }
    if (/[—;]/.test(t)) { fail("em dash or semicolon"); continue; }
    const old = new Set(w(e.blurb)); const oldDigits = new Set((e.blurb.match(/\d+(\.\d+)?/g) || []));
    const newNum = (t.match(/\d+(\.\d+)?/g) || []).filter((d) => !oldDigits.has(d)); if (newNum.length) { fail("a number that was not in the original: " + newNum.join(", ")); continue; }
    const added = w(t).filter((x) => !old.has(x) && !GLUE.has(x) && !old.has(x.replace(/s$/, "")) && !old.has(x + "s") && !/^\d/.test(x));
    if (added.length > Math.max(3, w(t).length * 0.15)) { fail("new words: " + [...new Set(added)].join(", ")); continue; }
    if (t.length > e.blurb.length + 40) { fail("longer than the original"); continue; }
  }
}
console.log(`${n} checked, ${bad} refused`); process.exit(bad ? 1 : 0);
