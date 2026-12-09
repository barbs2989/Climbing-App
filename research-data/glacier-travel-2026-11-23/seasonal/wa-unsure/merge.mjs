// The third research round on Washington's still-unsettled routes (2026-12-09) → merged into seasonal/final-seasonal.json,
// WA's one load file (load-snow-free-from.mjs with no --state; load-glacier-travel.mjs applies the same file).
// Rules (RULE.md, SEASONAL-RULE.md): an answer moves toward MORE warnings freely; toward FEWER only when `verified`;
// a date only on a verified route whose final answers are snow yes and glacier no. Read-only on the database.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const dir = path.dirname(fileURLToPath(import.meta.url));
const J = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
const rank = { no: 0, unsure: 1, yes: 2 };
const col = (v) => (v === "unsure" ? null : v ?? null);
const main = J("../final-seasonal.json");
const byId = new Map(main.map((r) => [r.id, r]));
let changed = 0, dated = 0;
for (let k = 1; k <= 3; k++) {
  const ins = J(`in-${k}.json`), outs = J(`out-${k}.json`);
  if (ins.length !== outs.length || outs.some((o, i) => o.id !== ins[i].id)) throw new Error(`batch ${k}: outputs do not match inputs`);
  ins.forEach((r, i) => {
    const o = outs[i];
    let g = r.glacierNow, s = r.snowInSeasonNow;
    if (o.glacier !== g && (rank[o.glacier] > rank[g] || o.verified)) g = o.glacier;
    if (o.snowInSeason !== s && (rank[o.snowInSeason] > rank[s] || o.verified)) s = o.snowInSeason;
    if (g === "yes") s = "yes";
    const date = o.verified && o.snowFreeFrom && s === "yes" && g === "no" ? o.snowFreeFrom : null;
    if (!date && col(g) === col(r.glacierNow) && col(s) === col(r.snowInSeasonNow)) return;
    byId.set(r.id, { id: r.id, glacier_travel: col(g), snow_in_season: col(s), snow_free_from: date, basis: o.verified ? "web-r3" : "text-r3" });
    changed++; if (date) dated++;
  });
}
fs.writeFileSync(path.join(dir, "../final-seasonal.json"), JSON.stringify([...byId.values()], null, 1));
console.log(`round 3: ${changed} routes change (${dated} dated); WA load file now ${byId.size} rows`);
