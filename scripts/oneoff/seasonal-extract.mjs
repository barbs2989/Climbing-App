// Snow-free-date research inputs for one state (research-data/glacier-travel-2026-11-23/SEASONAL-RULE.md).
// Read-only. Finds the state's routes with a settled glacier / snow answer whose OWN text has seasonal wording
// ("early season", "melts out", "into July"...) or two or more ways in with their own seasons, and writes them,
// full text, to research-data/glacier-travel-2026-11-23/seasonal/<state>/seasonal-in-N.json.
//
//   node scripts/oneoff/seasonal-extract.mjs --state or [--n 4]
//
// Washington (2026-11-24) was built the same way; its inputs sit at seasonal/ itself.
import "../lib/load-env.mjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { selectAll, stateIdFilter } from "../lib/supabase-env.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const STATE = arg("--state");
if (!/^[a-z]{2}$/.test(String(STATE))) { console.error("--state needs a two-letter slug"); process.exit(2); }
const N = Number(arg("--n", 0));
const RE = /(early[- ]season|late[- ]season|melts? out|melted out|once the (snow|couloir|gully|glacier)|when (it|the snow|the couloir|the gully)[^.]{0,30}(melt|gone)|by (late )?(june|july|august|september)[^.]{0,40}(snow|melt|dry|rock)|(snow|couloir)[^.]{0,60}(into|until|through) (may|june|july|august)|later in the (season|summer))/i;
const COLS = "id,name,discipline,grade,glacier_travel,snow_in_season,season,approach,approach_variants,descent_text,hazards";

const rows = await selectAll("routes", COLS, `${stateIdFilter(STATE)}&or=(snow_in_season.not.is.null,glacier_travel.not.is.null)`, { pageSize: 100 });
const fin = path.join(ROOT, "research-data", "glacier-travel-2026-11-23", STATE, "final.json");
const peakOf = fs.existsSync(fin) ? Object.fromEntries(JSON.parse(fs.readFileSync(fin, "utf8")).map((r) => [r.id, r.peak])) : {};
const pick = [];
for (const r of rows) {
  const text = [r.approach, r.descent_text, r.season, JSON.stringify(r.hazards || ""), JSON.stringify(r.approach_variants || "")].join(" \n ");
  const seasons = Array.isArray(r.approach_variants) ? r.approach_variants.filter((v) => v && v.season).length : 0;
  if (!RE.test(text) && seasons < 2) continue;
  pick.push({
    id: r.id, name: r.name, peak: peakOf[r.id] || null, discipline: r.discipline, grade: r.grade,
    glacierNow: r.glacier_travel || "unsure", snowInSeasonNow: r.snow_in_season || "unsure", season: r.season,
    approach: r.approach, descent: r.descent_text, hazards: r.hazards,
    waysIn: Array.isArray(r.approach_variants) ? r.approach_variants.map((v) => v && { name: v.name, season: v.season, notes: v.notes, hazards: v.hazards, whyThisWay: v.whyThisWay }) : null,
  });
}
const chars = JSON.stringify(pick).length;
const n = N || Math.max(1, Math.ceil(chars / 240000));
const out = path.join(ROOT, "research-data", "glacier-travel-2026-11-23", "seasonal", STATE);
fs.mkdirSync(out, { recursive: true });
const per = Math.ceil(pick.length / n);
for (let i = 0; i < n; i++) fs.writeFileSync(path.join(out, `seasonal-in-${i + 1}.json`), JSON.stringify(pick.slice(i * per, (i + 1) * per), null, 1));
console.log(`${STATE}: ${rows.length} settled rows; ${pick.length} with seasonal wording; ${n} file(s) of ~${per}; ${chars} chars`);
