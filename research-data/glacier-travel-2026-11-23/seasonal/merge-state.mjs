// One state's snow-free-date review → seasonal/<state>/final-seasonal.json (what load-snow-free-from.mjs --state loads).
// Same rules as Washington (merge.mjs + apply-web.mjs, SEASONAL-RULE.md), in one pass because the state agent did the
// text read and the web check together:
//  - a change toward MORE warnings (snow or glacier toward yes / unsure) loads, unless the state's own 2026-11-23
//    review settled that glacier answer online (its final.json basis "web");
//  - a change toward FEWER warnings (toward no) loads only when `verified` (a web source supported it);
//  - a date loads only on a route whose final answers are snow yes and glacier no.
//   node research-data/glacier-travel-2026-11-23/seasonal/merge-state.mjs or
import fs from "node:fs";
import path from "node:path";
const dir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1"));
const S = process.argv[2];
if (!/^[a-z]{2}$/.test(String(S))) { console.error("usage: merge-state.mjs <state>"); process.exit(2); }
const J = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const ins = J(path.join(dir, S, "seasonal-in-1.json")), outs = J(path.join(dir, S, "seasonal-out-1.json"));
if (ins.length !== outs.length || outs.some((o, i) => o.id !== ins[i].id)) throw new Error(`${S}: outputs do not match inputs`);
const finPath = path.join(dir, "..", S, "final.json");
const webSettled = new Set(fs.existsSync(finPath) ? J(finPath).filter((r) => r.basis === "web" || r.webResearched).map((r) => r.id) : []);
const rank = { no: 0, unsure: 1, yes: 2 };
const col = (v) => (v === "unsure" ? null : v ?? null);
const rows = [];
for (let i = 0; i < ins.length; i++) {
  const r = ins[i], o = outs[i];
  let snow = r.snowInSeasonNow, glacier = r.glacierNow;
  if (o.snowInSeason !== snow && (rank[o.snowInSeason] > rank[snow] || o.verified)) snow = o.snowInSeason;
  if (o.glacier !== glacier && ((rank[o.glacier] > rank[glacier] && !webSettled.has(r.id)) || (rank[o.glacier] < rank[glacier] && o.verified))) glacier = o.glacier;
  // Seasons outside WA are mostly unrecorded, so an undated flip to snow "yes" from early-season wording would warn all
  // summer on a route reviewed dry: the error the owner first raised. Such a flip loads only with a date.
  if (snow === "yes" && r.snowInSeasonNow === "no" && !o.snowFreeFrom && glacier !== "yes") snow = r.snowInSeasonNow;
  if (glacier === "yes") snow = "yes";
  const date = o.snowFreeFrom && snow === "yes" && glacier === "no" && (o.verified || r.glacierNow === "no") ? o.snowFreeFrom : null;
  if (date || col(snow) !== col(r.snowInSeasonNow) || col(glacier) !== col(r.glacierNow)) rows.push({ id: r.id, glacier_travel: col(glacier), snow_in_season: col(snow), snow_free_from: date, basis: o.verified ? "web" : "text" });
}
fs.writeFileSync(path.join(dir, S, "final-seasonal.json"), JSON.stringify(rows, null, 1));
console.log(`${S}: ${ins.length} reviewed; ${rows.length} to load (${rows.filter((r) => r.snow_free_from).length} dated)`);
