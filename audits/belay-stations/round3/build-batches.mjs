// Round 3: build writer batches from pool.json + the licensed saved route descriptions.
// The text is licensed and this repo is public, so texts go OUTSIDE it: $BELAY_TEXT_DIR
// (default ~/dev/mp-data/_mp/_belaytext/<id>.txt). Regenerate mptext.json with
// audits/pitch-gap/mptext.py (OUT_DIR=<dir>) and pass MPTEXT=<dir>/mptext.json.
//   MPTEXT=... node audits/belay-stations/round3/build-batches.mjs [perBatch=20]
// -> audits/belay-stations/round3/in/r3-NNN.json  (route ids + stored pitches + text path; no licensed text)
import fs from "fs"; import os from "os"; import path from "path";
const here = path.dirname(new URL(import.meta.url).pathname);
const DIR = process.env.BELAY_TEXT_DIR || path.join(os.homedir(), "dev/mp-data/_mp/_belaytext");
fs.mkdirSync(DIR, { recursive: true }); fs.mkdirSync(path.join(here, "in"), { recursive: true });
const texts = JSON.parse(fs.readFileSync(process.env.MPTEXT, "utf8"));
const pool = JSON.parse(fs.readFileSync(path.join(here, "pool.json"), "utf8"));
const per = +process.argv[2] || 20;
const want = [];
for (const p of pool) {
  const t = texts[p.id]; if (!t) continue;
  const body = ["Description", "Protection", "Location"].filter(k => t[k]).map(k => `${k}:\n${t[k]}`).join("\n\n");
  if (!/belay|ledge|stance|anchor/i.test(body)) continue;
  const fp = path.join(DIR, p.id + ".txt"); fs.writeFileSync(fp, body);
  want.push({ id: p.id, name: p.name, grade: p.grade, area: p.area, parent: p.parent, text_path: fp.replace(os.homedir(), "~"), pitches: p.pitches });
}
let n = 0;
for (let i = 0; i < want.length; i += per) {
  const f = path.join(here, "in", `r3-${String(++n).padStart(3, "0")}.json`);
  fs.writeFileSync(f, JSON.stringify(want.slice(i, i + per), null, 1));
}
console.log(want.length, "routes in", n, "batches of", per);
