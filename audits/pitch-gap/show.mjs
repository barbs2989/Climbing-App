// Print a drafted batch compactly for the line-by-line review. Usage: [PITCH_TEXT_DIR=...] node audits/pitch-gap/show.mjs drafts/w001.json
import fs from "fs";
import os from "os";
import path from "path";
const CTX = path.join(process.env.PITCH_TEXT_DIR || path.join(os.homedir(), "dev/mp-data/_mp/_pitchtext"), "ctx");
for (const f of process.argv.slice(2)) {
  const d = JSON.parse(fs.readFileSync(f, "utf8"));
  for (const [id, e] of Object.entries(d)) {
    if (id === "skip_reasons") { for (const [k, v] of Object.entries(e)) console.log(`SKIP ${k}: ${v}`); continue; }
    let row = {}; try { row = JSON.parse(fs.readFileSync(path.join(CTX, id + ".json"), "utf8")).row; } catch { /* no ctx */ }
    const r = e.review || {};
    console.log(`\n## ${id} | ${row.name} | ${row.grade} | stored ${row.pitches}p, had ${(row.pitch_detail || []).length} | found ${r.pitch_count_found} | ${r.confidence} | ${(r.sources || []).map((u) => u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)).join(" ; ")}`);
    if (r.identity) console.log(`  id: ${r.identity}`);
    for (const p of e.pitch_detail || []) console.log(`  P${p.pitch} [${[p.grade, p.lengthM && p.lengthM + "m", p.bolts != null && p.bolts + "b", p.anchor, p.crux && "CRUX"].filter(Boolean).join(", ")}] ${p.notes}`);
    for (const p of e.rappel_detail || []) console.log(`  R${p.n} [${[p.lengthM && p.lengthM + "m", p.anchor].filter(Boolean).join(", ")}] ${p.station || ""} ${p.notes || ""}`);
    for (const [k, v] of Object.entries(e.set || {})) console.log(`  set.${k}: ${v}`);
    if (r.changed) console.log(`  changed: ${r.changed}`);
    if (r.other_findings) console.log(`  other: ${r.other_findings}`);
  }
}
