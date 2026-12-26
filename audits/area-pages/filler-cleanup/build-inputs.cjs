// Lists every live area description that carries filler (a sentence saying what is NOT recorded, stock
// safety advice, talk of "this profile" / "listed" / "recorded" climbs) or names a website as its source.
// Reads the nightly snapshot's areas (no database). Usage: node build-inputs.cjs <areas.json>
const fs = require("fs"), path = require("path");
const all = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const PATS = require("./patterns.cjs");
const rows = all.filter((a) => a.blurb && PATS.some((p) => p.test(a.blurb))).map((a) => ({ id: a.id, name: a.name, state: a._state, climbs: a.route_count, blurb: a.blurb }));
const N = 120; let k = 0;
for (let i = 0; i < rows.length; i += N) fs.writeFileSync(path.join(__dirname, "in", `c${String(++k).padStart(2, "0")}.json`), JSON.stringify(rows.slice(i, i + N), null, 1));
console.log(rows.length, "descriptions in", k, "files");
