// Prints the rappel tables and rappels lines of a draft, for the last read before go.sh.
//   node audits/pitch-gap/raps.mjs b692
import fs from "node:fs";
const d = JSON.parse(fs.readFileSync(new URL(`./drafts/${process.argv[2]}.json`, import.meta.url)));
for (const [k, e] of Object.entries(d)) {
  if (k === "skip_reasons") continue;
  if (e.rappel_detail) console.log(k, JSON.stringify(e.rappel_detail));
  const r = e.set && e.set.rappels;
  if (r && !/^(None\.|A single rope does not)/.test(r)) console.log(k.slice(0, 34).padEnd(35), r.slice(0, 240));
}
