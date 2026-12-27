// The last read before go.sh: each rappels / descent line a draft would write, beside the stored length and the source
// sentences that speak of the way down, so every line is checked against its text in one screen.
// Usage: node audits/pitch-gap/linecheck.mjs b877
import fs from "fs";
import os from "os";
const d = JSON.parse(fs.readFileSync(new URL(`./drafts/${process.argv[2]}.json`, import.meta.url), "utf8"));
for (const [id, e] of Object.entries(d)) {
  if (id === "skip_reasons" || !(e.set || e.rappel_detail)) continue;
  const row = JSON.parse(fs.readFileSync(`${os.homedir()}/dev/mp-data/_mp/_pitchtext/ctx/${id}.json`, "utf8")).row;
  console.log(`\n## ${id} (stored ${row.length_m ?? "?"} m, ${row.pitches}p; pitches ${(e.pitch_detail || []).map((p) => p.lengthM || "-").join("+") || "none"})`);
  for (const k in e.set || {}) console.log(`  ${k}: ${e.set[k]}`);
  if (e.rappel_detail) console.log("  TABLE", JSON.stringify(e.rappel_detail));
  for (const f of Object.values(e.review?.source_texts || {})) {
    const s = fs.readFileSync(f, "utf8").split(/(?<=[.!?])\s+|\n+/).filter((l) => /\brap(s|p|\b)|abseil|descen|descent|walk[- ]?(off|down)|(two|2|double|single|one|\d\d ?m(eter)?) ropes?\b|\bget (off|down)/i.test(l));
    console.log("  SRC " + s.join(" / ").slice(0, 900));
  }
}
