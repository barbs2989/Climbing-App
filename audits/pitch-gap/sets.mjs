// Prints every set.* line, rappel table and reviewer doubt in a draft: node audits/pitch-gap/sets.mjs bNNN
import fs from "node:fs";
const b = process.argv[2];
const d = JSON.parse(fs.readFileSync(new URL(`./drafts/${b}.json`, import.meta.url)));
for (const [k, e] of Object.entries(d)) {
  if (!e || k === "skip_reasons") continue;
  const u = e.review && e.review.unsure;
  if (!e.set && !e.rappel_detail && !(u && String(u).length)) continue;
  console.log(k);
  if (e.set) for (const [f, v] of Object.entries(e.set)) console.log(`   ${f}: ${v}`);
  if (e.rappel_detail) console.log("   rap table:", JSON.stringify(e.rappel_detail));
  if (u && String(u).length) console.log("   unsure:", JSON.stringify(u));
}
