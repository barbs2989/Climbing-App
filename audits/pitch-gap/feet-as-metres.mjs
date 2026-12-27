// Pitches whose lengthM is really the text's figure in FEET (found 2026-12-26: Mustang Cracks, 90/90/80/70 "m").
// A pitch is suspect when the text gives its number in feet, never gives it in metres, and holds no feet figure that
// converts to it. Reads every applied batch (the later one wins) and the saved texts; no database.
// Usage: node audits/pitch-gap/feet-as-metres.mjs [out.json]
import fs from "fs";
import os from "os";
const T = os.homedir() + "/dev/mp-data/_mp/_pitchtext/", B = new URL("./batches/", import.meta.url), last = new Map();
for (const f of fs.readdirSync(B).filter((n) => n.endsWith(".json")).sort()) {
  const d = JSON.parse(fs.readFileSync(new URL(f, B), "utf8"));
  for (const [id, e] of Object.entries(d)) if (e && Array.isArray(e.pitch_detail)) last.set(id, { f, pd: e.pitch_detail });
}
const out = []; let seen = 0, noText = 0;
for (const [id, { f, pd }] of last) {
  const L = pd.map((p) => Number(p.lengthM) || 0);
  if (!L.some(Boolean)) continue;
  seen++;
  if (!fs.existsSync(T + id + ".txt")) { noText++; continue; }
  const t = fs.readFileSync(T + id + ".txt", "utf8");
  const nums = (re) => new Set([...t.matchAll(re)].flatMap((m) => m.slice(1).filter(Boolean).map(Number)));
  const feet = nums(/(\d{2,3})(?:\s*[-–]\s*(\d{2,3}))?\s*(?:'|’|′|`|ft\b|feet|foot|-foot)/gi), metres = nums(/(\d{2,3})(?:\s*[-–]\s*(\d{2,3}))?\s*-?\s*m(?:eters?|etres?)?\b/gi);
  const bad = L.map((n) => n >= 20 && feet.has(n) && !metres.has(n) && ![...feet].some((x) => Math.abs(x * 0.3048 - n) <= 1));
  const k = bad.filter(Boolean).length;
  if (k) out.push({ id, batch: f, lengths: L, suspect: bad.map((b, i) => (b ? i + 1 : 0)).filter(Boolean), all: k === L.filter(Boolean).length });
}
out.sort((a, b) => b.suspect.length / b.lengths.length - a.suspect.length / a.lengths.length);
console.log(`${last.size} routes with a pitch table, ${seen} with lengths (${noText} without a saved text); suspect: ${out.length}, every length suspect: ${out.filter((o) => o.all).length}`);
for (const o of out) console.log(`${o.batch} ${o.id} [${o.lengths.join(",")}] pitches ${o.suspect.join(",")}`);
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
