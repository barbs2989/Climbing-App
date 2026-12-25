// Walks the Route finder in Chrome and applies type and grade combinations through the real filter sheet, then checks
// what the screen says against the climbs themselves: the area tree comes from the nightly static snapshot (downloaded
// to a folder), and each area's climbs are read plainly from the `routes` table (public key, the filter columns only),
// so the expectation never goes through the finder's own SQL:
//   node scripts/oneoff/walk-finder-filter-combos.mjs <app url> <snapshot dir> <screenshot dir> <area id>... [--width 390] [--max 45]
// For each area it builds the combinations from what the area holds: every type alone, every grade scale that type
// offers (low half, high half, one grade, "from" only, "up to" only), types ticked together, pitches and stars.
// Checks per combination: the sheet's "Show N" and the list's "N routes" equal the snapshot's count, and the climbs
// the list loads (first pages) are all ones expected, none twice. One area at a time is kind to the database.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib";
import { chromium } from "playwright-core";
import { routeIsOf, routeGradeFits, routeScaleNums } from "../../lib/grade.js";
import { DISC_LABELS } from "../../lib/discLabels.js";
import { SUPABASE_URL, anonKey, headers } from "../lib/supabase-env.mjs";
const argv = process.argv.slice(2), flag = n => { const i = argv.indexOf(n); return i >= 0 ? argv.splice(i, 2)[1] : null; };
const width = Number(flag("--width") || 390), maxCombos = Number(flag("--max") || 45);
const [URL, SNAP, DIR, ...AREAS] = argv;
// MIRRORS GRADE_SCALES / SCALE_NAMES / DISC_GRADE_SCALES in src/components/RouteFinderPanel.tsx
const LETTER = [0.25, 0.5, 0.75, 0.9]; const ints = (pre, a, z) => { const o = []; for (let i = a; i <= z; i++) o.push([pre + i, i, i]); return o; };
const SC = { yds: [], v: [["VB", -1, -1], ...ints("V", 0, 17)], class: ints("Class ", 1, 5), wi: ints("WI", 1, 7), m: ints("M", 1, 14), aid: [0, 1, 2, 3, 4, 5].map(i => ["A" + i + "/C" + i, i, i]), snow: [["Easy Snow", 1, 1], ["Mod. Snow", 2, 2], ["Steep Snow", 3, 3]], nccs: ["I", "II", "III", "IV", "V", "VI"].map((r, i) => ["Grade " + r, i + 1, i + 1]) };
for (let i = 0; i <= 9; i++) SC.yds.push(["5." + i, i, i]);
for (let b = 10; b <= 15; b++) for (let k = 0; k < 4; k++) SC.yds.push(["5." + b + "abcd"[k], k === 0 ? b : b + LETTER[k], b + LETTER[k]]);
const NAMES = { yds: "5.x rock", v: "V", class: "Class", wi: "WI / AI ice", m: "M mixed", aid: "A/C aid", snow: "Snow", nccs: "Commitment (Grade I–VI)" };
const OFFERS = { sport: ["yds"], trad: ["yds", "aid", "nccs"], toprope: ["yds"], bouldering: ["v"], scrambling: ["class"], mountaineering: ["class", "snow", "wi", "nccs"], alpine: ["yds", "class", "snow", "wi", "m", "aid", "nccs"], aid: ["aid", "yds", "nccs"], mixed: ["m", "yds", "snow"], ice: ["wi", "m", "yds", "snow", "nccs"] };
const UNROPED = { mountaineering: 1, scrambling: 1 };
const shared = discs => OFFERS[discs[0]].filter(s => discs.every(d => OFFERS[d].includes(s)));
const opts = (s, discs) => s === "class" && discs.every(d => UNROPED[d]) ? SC[s].filter(o => o[1] <= 4) : SC[s];
// MIRRORS DISCIPLINES in lib/areaBrowserShared.js (the sheet's chips use the short word for these two).
const LABEL = { ...DISC_LABELS, bouldering: "Boulder", scrambling: "Scramble" };
// ── the snapshot ──
const areas = new Map();
for (const f of fs.readdirSync(SNAP).filter(f => f.endsWith(".json.gz"))) { const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SNAP, f)))); for (const a of j.areas || []) areas.set(a.id, a); }
const COLS = "id,area_id,discipline,disciplines,grade,grade_system,grade_num,rock_grade_num,rock_grade,ice_grade_num,mixed_grade_num,aid_grade_num,snow_grade_num,commitment,pitches,stars";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function under(root) {
  const p = areas.get(root).path, ids = [...areas.values()].filter(a => a.path === p || a.path.startsWith(p + ".")).map(a => a.id), key = anonKey(), rows = [];
  for (let i = 0; i < ids.length; i += 40) for (let off = 0; ; off += 1000) {
    await sleep(400); const res = await fetch(`${SUPABASE_URL}/rest/v1/routes?select=${COLS}&area_id=in.(${ids.slice(i, i + 40).map(encodeURIComponent).join(",")})&order=id&limit=1000&offset=${off}`, { headers: headers(key) });
    if (!res.ok) throw new Error("reading the climbs of " + root + ": " + res.status + " " + (await res.text()).slice(0, 120));
    const j = await res.json(); rows.push(...j); if (j.length < 1000) break;
  }
  return rows;
}
const pitchesOf = r => Number(r.pitches) || (r.discipline === "bouldering" ? 0 : 1);
const expectOf = (rows, c) => rows.filter(r => (!c.discs.length || routeIsOf(r, c.discs)) && routeGradeFits(r, c.nums || {}) && (!c.minStars || !Number(r.stars) || Number(r.stars) >= c.minStars) && (!c.minPitches || pitchesOf(r) >= c.minPitches) && (!c.onePitch || pitchesOf(r) === 1));
function combosFor(rows) {
  const out = [], here = Object.keys(OFFERS).filter(d => rows.some(r => routeIsOf(r, [d])));
  const add = (discs, ranges, extra = {}) => { const nums = {}; for (const [s, [lo, hi]] of Object.entries(ranges || {})) { const o = opts(s, discs); nums[s] = [lo ? o.find(x => x[0] === lo)[1] : null, hi ? o.find(x => x[0] === hi)[2] : null]; } out.push({ discs, ranges: ranges || {}, nums, ...extra }); };
  const rangesOn = (discs, s) => {
    const o = opts(s, discs), mine = rows.filter(r => routeIsOf(r, discs)).map(r => routeScaleNums(r)[s]).filter(x => x != null).sort((a, b) => a - b);
    if (!mine.length) return [];
    const at = x => o.find(q => x >= q[1] && x <= q[2]) || o.reduce((b, q) => Math.abs(q[1] - x) < Math.abs(b[1] - x) ? q : b), mid = at(mine[mine.length >> 1])[0], lo = at(mine[0])[0], hi = at(mine[mine.length - 1])[0];
    return [[lo, mid], [mid, hi], [mid, mid], [mid, ""], ["", mid]].filter((r, i, a) => a.findIndex(q => q[0] === r[0] && q[1] === r[1]) === i);
  };
  add([], null);
  for (const d of here) { add([d], null); for (const s of OFFERS[d]) for (const r of rangesOn([d], s)) add([d], { [s]: r }); }
  // Two scales at once on one type, where the area carries both.
  for (const d of here) { const ss = OFFERS[d].filter(s => rangesOn([d], s).length); if (ss.length > 1) add([d], { [ss[0]]: rangesOn([d], ss[0])[0], [ss[1]]: ["", rangesOn([d], ss[1])[0][1]] }); }
  for (const pair of [["sport", "trad"], ["sport", "trad", "toprope"], ["trad", "aid"], ["ice", "mixed"], ["alpine", "mountaineering"], ["mountaineering", "scrambling"], ["bouldering", "sport"], ["alpine", "ice", "mixed"]]) if (pair.every(d => here.includes(d))) { add(pair, null); const ss = shared(pair); if (ss.length) for (const r of rangesOn(pair, ss[0]).slice(0, 2)) add(pair, { [ss[0]]: r }); }
  for (const d of ["trad", "sport", "alpine", "ice"]) if (here.includes(d)) { add([d], null, { minPitches: 2 }); add([d], null, { onePitch: true }); add([d], null, { minStars: 3 }); }
  return out.slice(0, maxCombos);
}
const say = c => (c.discs.map(d => LABEL[d]).join(" + ") || "All types") + Object.entries(c.ranges).map(([s, [lo, hi]]) => `, ${NAMES[s]} ${lo || "any"} to ${hi || "any"}`).join("") + (c.minPitches ? ", 2+ pitches" : "") + (c.onePitch ? ", 1 pitch" : "") + (c.minStars ? ", 3+ stars" : "");
// ── the walk ──
const browser = await chromium.launch({ channel: "chrome", headless: true });
let bad = 0, checks = 0; const fails = [];
for (const root of AREAS) {
  const area = areas.get(root); if (!area) { console.log("no such area in the snapshot: " + root); bad++; continue; }
  const stateId = area.path.split(".")[1], rows = await under(root), combos = combosFor(rows);
  console.log(`\n== ${area.name} (${root}): ${rows.length} climbs in the table, ${combos.length} combinations, ${width}px`);
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  page.on("pageerror", e => { bad++; console.log("FAIL  page error " + e.message); });
  // Only the pages asked for with THIS combination's filters count: an earlier list's late page must not be compared.
  let got = [], sig = ""; const sigOf = b => (b.disc || "") + "|" + JSON.stringify(b.grade_ranges || null) + "|" + (b.min_pitches || "") + "|" + (b.max_pitches || "") + "|" + (b.min_stars || "");
  page.on("response", async res => { if (/\/rpc\/routes_in_subtree$/.test(res.url()) && res.ok()) { try { const b = res.request().postDataJSON() || {}; if (sigOf(b) !== sig) return; const j = await res.json(); if (b.off === 0) got = []; got.push(...j.map(r => r.id)); } catch { /* a response read after the page moved on */ } } });
  const main = () => page.locator('[role="main"]').innerText();
  try {
    await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 }); await page.waitForTimeout(5000);
    const guest = page.getByRole("button", { name: /View as guest/i }); if (await guest.count()) await guest.first().click();
    await page.waitForTimeout(1500); await page.getByRole("button", { name: "Climbs", exact: true }).first().click(); await page.waitForTimeout(2500);
    if (width < 1024) { const sel = page.locator(`select:has(option[value="${stateId}"])`); await sel.first().waitFor({ timeout: 90000 }); await sel.first().selectOption(stateId); }
    else await page.locator('[role="main"]').getByText(areas.get(stateId).name, { exact: true }).first().click({ timeout: 90000 });
    await page.waitForTimeout(4000);
    if (root !== stateId) { await page.getByLabel("Search areas, crags, peaks").fill(area.name); await page.waitForTimeout(3500); await page.locator('[role="main"]').getByRole("button", { name: new RegExp("^" + area.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }).first().click({ timeout: 15000 }); await page.waitForTimeout(4500); }
    await page.screenshot({ path: `${DIR}/${root}-${width}-0-area.png` });
    await page.getByRole("button", { name: /^Route finder/ }).first().click({ timeout: 15000 }); await page.waitForTimeout(4000);
    // The website opens a small form under the button first; all types and Find climbs is the plain finder.
    const find = page.getByRole("button", { name: "Find climbs", exact: true }); if (await find.count()) { await page.getByLabel("Type", { exact: true }).selectOption(""); await find.click(); await page.waitForTimeout(4000); }
    const readCount = async () => { for (let i = 0; i < 40; i++) { const t = await main(); if (/Couldn't search/.test(t)) return "failed"; const m = t.match(/(^|\n)\s*([\d,]+\+?) (routes?|problems?)\b/); if (m && !/Searching…/.test(t)) return m[2]; await page.waitForTimeout(500); } return "none"; };
    let n = 0;
    for (const c of combos) {
      n++; checks++; const want = expectOf(rows, c), wantIds = new Set(want.map(r => r.id)), label = say(c); let note = "";
      got = []; sig = sigOf({ disc: c.discs.join(","), grade_ranges: Object.keys(c.nums || {}).length ? c.nums : null, min_pitches: c.onePitch ? 1 : c.minPitches, max_pitches: c.onePitch ? 1 : "", min_stars: c.minStars });
      try {
        const clear = page.locator('[role="main"]').getByRole("button", { name: "Clear all", exact: true }); if (await clear.count()) { await clear.first().click(); await page.waitForTimeout(1200); }
        await page.getByRole("button", { name: /^Filters/ }).first().click({ timeout: 10000 }); await page.waitForTimeout(500);
        const dlg = page.getByRole("dialog", { name: "Filter routes" }), tap = async name => { await dlg.getByRole("button", { name, exact: true }).first().click({ timeout: 8000 }); await page.waitForTimeout(200); };
        for (const d of c.discs) await tap(LABEL[d]);
        const ss = c.discs.length ? shared(c.discs) : [];
        for (const [s, [lo, hi]] of Object.entries(c.ranges)) {
          if (ss.indexOf(s) > 0) await tap("+ " + NAMES[s]);
          const nm = e => e + " " + (ss.length > 1 ? NAMES[s] + " " : "") + "grade";
          if (lo) await dlg.getByLabel(nm("From"), { exact: true }).selectOption(lo); if (hi) await dlg.getByLabel(nm("To"), { exact: true }).selectOption(hi); await page.waitForTimeout(200);
        }
        if (c.minPitches) await tap("2+ (multi-pitch)"); if (c.onePitch) await tap("1 (single)"); if (c.minStars) await tap("★★★+");
        await page.waitForTimeout(2500);
        const show = dlg.getByRole("button", { name: /^Show/ }); let showText = await show.innerText(); for (let i = 0; i < 20 && !/\d/.test(showText); i++) { await page.waitForTimeout(500); showText = await show.innerText(); }
        if (n % 6 === 1) await page.screenshot({ path: `${DIR}/${root}-${width}-${n}-sheet.png` });
        await show.click(); await page.waitForTimeout(2000);
        const shown = await readCount(), sheetN = (showText.match(/[\d,]+/) || [""])[0].replace(/,/g, ""), listN = shown.replace(/[,+]/g, "");
        // Up to two more pages, so the climbs themselves are compared, not only the number.
        for (let p = 0; p < 2; p++) { const more = page.locator('[role="main"]').getByRole("button", { name: "Load more", exact: false }); if (!(await more.count())) break; await more.first().click(); await page.waitForTimeout(2200); }
        const stray = got.filter(id => !wantIds.has(id)), whole = got.length >= want.length, missing = whole ? want.filter(r => !got.includes(r.id)) : [];
        const ok = Number(listN) === want.length && (sheetN === "" || Number(sheetN) === want.length) && !stray.length && !missing.length && new Set(got).size === got.length;
        if (!ok) note = `   <-- the table holds ${want.length}; sheet "${showText}", list "${shown}", loaded ${got.length}` + (stray.length ? `, NOT EXPECTED: ${stray.slice(0, 6).join(", ")}` : "") + (missing.length ? `, MISSING: ${missing.slice(0, 6).map(r => r.id).join(", ")}` : "") + (new Set(got).size !== got.length ? ", A CLIMB LISTED TWICE" : "");
        if (!ok || n % 6 === 1) await page.screenshot({ path: `${DIR}/${root}-${width}-${n}-list.png` });
        if (!ok) { bad++; fails.push({ root, label, want: want.length, showText, shown, stray: stray.slice(0, 20), missing: missing.slice(0, 20).map(r => r.id) }); }
        console.log((ok ? "ok    " : "FAIL  ") + `${label}: ${shown} listed, ${got.length} loaded and compared${note}`);
      } catch (e) { bad++; fails.push({ root, label, error: e.message.split("\n")[0] }); console.log("FAIL  " + label + ": the walk stopped: " + e.message.split("\n").slice(0, 2).join(" ")); await page.screenshot({ path: `${DIR}/${root}-${width}-${n}-stopped.png` }).catch(() => {}); await page.keyboard.press("Escape").catch(() => {}); const x = page.getByRole("dialog", { name: "Filter routes" }).getByRole("button", { name: "Close" }); if (await x.count()) await x.first().click().catch(() => {}); }
    }
  } catch (e) { bad++; console.log("FAIL  could not reach the finder for " + area.name + ": " + e.message.split("\n").slice(0, 3).join(" ")); await page.screenshot({ path: `${DIR}/${root}-${width}-unreached.png` }).catch(() => {}); }
  await page.close();
}
await browser.close(); fs.writeFileSync(path.join(DIR, `fails-${width}-${Date.now()}.json`), JSON.stringify(fails, null, 1));
console.log(bad ? `\n${bad} of ${checks} FAILED` : `\nall ${checks} combinations held`); process.exit(bad ? 1 : 0);
