// Totals over applied batches in a range (b = pitch lists, d = descent lists). Usage: node audits/pitch-gap/tally.mjs b501 b536 [w002 ...]
import fs from "fs";
const [a, b, ...extra] = process.argv.slice(2);
const done = new Set(fs.readFileSync(new URL("./applied.txt", import.meta.url), "utf8").split("\n"));
const names = fs.readdirSync(new URL("./batches/", import.meta.url)).map((f) => f.replace(".json", "")).filter((n) => done.has(n) && ((/^[bd]\d+x?$/.test(n) && n[0] === a[0] && n.slice(0, 4) >= a && n.slice(0, 4) <= b) || extra.includes(n)));
const t = { batches: names.length, routes: new Set(), tables: 0, pitches: 0, rapTables: 0, rappels: 0, descent: 0, skips: 0 };
for (const n of names) {
  const d = JSON.parse(fs.readFileSync(new URL(`./batches/${n}.json`, import.meta.url), "utf8"));
  for (const [id, e] of Object.entries(d)) {
    if (id === "skip_reasons") { t.skips += Object.keys(e).length; continue; }
    t.routes.add(id);
    if (e.pitch_detail) { t.tables++; t.pitches += e.pitch_detail.length; }
    if (e.rappel_detail) t.rapTables++;
    if (e.set && e.set.rappels) t.rappels++;
    if (e.set && e.set.descent_text) t.descent++;
  }
}
t.routes = t.routes.size; console.log(t);
