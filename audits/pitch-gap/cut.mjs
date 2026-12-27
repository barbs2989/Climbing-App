// Take fields out of a reviewed draft before it is applied (the last read's cuts). An entry left empty is dropped by go.sh.
// Usage: node audits/pitch-gap/cut.mjs b868 ca_the_boltway:descent_text [id:rappels|descent_text|pitch_detail|rappel_detail ...]
import fs from "fs";
const [b, ...cuts] = process.argv.slice(2), f = new URL(`./drafts/${b}.json`, import.meta.url), d = JSON.parse(fs.readFileSync(f, "utf8"));
for (const c of cuts) {
  const i = c.lastIndexOf(":"), id = c.slice(0, i), k = c.slice(i + 1), e = d[id];
  if (!e) throw new Error(`no entry ${id}`);
  if (k === "pitch_detail" || k === "rappel_detail") { if (!e[k]) throw new Error(`${id} has no ${k}`); delete e[k]; if (k === "pitch_detail") delete e.replace_pitch_detail; }
  else { if (!e.set || !(k in e.set)) throw new Error(`${id} has no set.${k}`); delete e.set[k]; if (!Object.keys(e.set).length) delete e.set; }
  console.log(`cut ${id} ${k}`);
}
fs.writeFileSync(f, JSON.stringify(d, null, 2) + "\n");
