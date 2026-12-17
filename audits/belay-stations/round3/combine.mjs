// Kept verdicts -> an apply-ready batch for scripts/oneoff/apply-belay-stations.mjs, copy-checked
// against the local saved text (review.source_text_paths).
//   node audits/belay-stations/round3/combine.mjs r3-001
import fs from "fs"; import path from "path";
const here = path.dirname(new URL(import.meta.url).pathname);
const b = process.argv[2];
const input = JSON.parse(fs.readFileSync(path.join(here, "in", b + ".json"), "utf8"));
const ver = JSON.parse(fs.readFileSync(path.join(here, "verify", b + ".json"), "utf8"));
// A kept verdict must QUOTE the text (VERIFY-BRIEF rule 1): every fragment of its first quoted
// passage (split at an ellipsis, 3+ words) must occur in the saved text, or the sentence is dropped.
// This is what catches a verifier that answers "supported" without reading.
const norm = s => String(s).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d"\\]/g, "").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
function quoted(why, text) {
  const m = String(why || "").match(/"((?:[^"\\]|\\.){6,}?)"(?=[^"]*$|\s*[;:,.)\-–—]|\s+(?:matches|so|but|and|is|after|then|approx))/) || String(why || "").match(/"(.{6,}?)"/);
  if (!m) return false;
  const frags = m[1].split(/\.\.\.|…/).map(norm).filter(f => f.split(" ").length >= 3);
  const t = norm(text);
  return frags.length > 0 && frags.every(f => t.includes(f));
}
const out = {}; let kept = 0, dropped = 0, unquoted = 0;
for (const r of input) {
  const v = ver[r.id] || {}; const belay = {};
  const text = fs.readFileSync(r.text_path.replace(/^~(?=\/)/, process.env.HOME), "utf8");
  for (const [l, x] of Object.entries(v)) {
    if (!(x && x.keep && String(x.text || "").trim())) { dropped++; continue; }
    if (!quoted(x.why, text)) { unquoted++; console.log(`  no quote found: ${r.id} P${l}: ${String(x.why).slice(0, 100)}`); continue; }
    belay[l] = String(x.text).trim(); kept++;
  }
  if (Object.keys(belay).length) out[r.id] = { review: { source_text_paths: [r.text_path] }, belay };
}
fs.writeFileSync(path.join(here, "apply", b + ".json"), JSON.stringify(out, null, 1));
console.log(`${b}: ${Object.keys(out).length} routes, ${kept} kept, ${dropped} dropped by the verifier, ${unquoted} dropped for no quote found`);
