// Read-only precheck of region batches with the SAME copy and shout checks area-page-apply.mjs runs, so
// overlaps can be reworded before a write run instead of being refused one by one. No DB access.
// Usage (worktree root): node audits/area-pages/regions/tools/precheck-regions.mjs --out hits.json [--ids ids.txt] batch-files…
//   --ids: only check these region ids (one per line). Writes {id: {batch, shouts:[…], runs:[…], unread:bool}}
//   for every entry with a problem, and prints a one-line summary per problem.
import fs from "fs";
import path from "path";
const { shoutedStrings } = await import(path.resolve("scripts/lib/shouted-prose.mjs"));
const { checkEntry } = await import(path.resolve("scripts/lib/source-overlap.mjs"));
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
const out = opt("--out"), idsFile = opt("--ids");
const only = idsFile ? new Set(fs.readFileSync(idsFile, "utf8").split(/\s+/).filter(Boolean)) : null;
const res = {};
let n = 0;
for (const f of args) {
  const b = JSON.parse(fs.readFileSync(f, "utf8"));
  for (const [id, e] of Object.entries(b)) {
    if (id.startsWith("_") || (only && !only.has(id))) continue;
    n++;
    const shouts = shoutedStrings([e.blurb || ""]).flatMap(s => s.fragments || []);
    const c = await checkEntry({ ...e, _expect: undefined });
    const runs = c.hits.flatMap(h => h.runs);
    const unread = c.listed > 0 && !c.read;
    if (shouts.length || runs.length || unread) {
      res[id] = { batch: path.basename(f), shouts, runs, unread };
      console.log(`${path.basename(f)} ${id}: ${shouts.length ? `SHOUTS ${JSON.stringify(shouts)} ` : ""}${runs.map(r => `"${r}"`).join(" | ")}${unread ? " UNREAD" : ""}`);
    }
  }
}
if (out) fs.writeFileSync(out, JSON.stringify(res, null, 2) + "\n");
console.log(`${n} checked, ${Object.keys(res).length} with a problem`);
