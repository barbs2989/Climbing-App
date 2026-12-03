#!/usr/bin/env node
// AREA GROUPINGS CENSUS (owner, 2026-12-02: "Latest from this area should not be on the state area page ... the North
// Cascades would be a good area page to have that section ... for all states do a research and audit of where that
// section should show up").
//
// Which areas are FILING GROUPINGS rather than places? A grouping is a division a catalog files a state's crags under:
// a compass direction ("Southern Arizona", "Northwest Region"), a catch-all ("Small Areas", "New Mexico, I-40
// Corridor", "Buildering Sites (statewide)"), or a list of places glued together ("Central-West Cascades & Seattle").
// A PLACE is somewhere climbers say they are going, however big: North Cascades, Banff, Lake Tahoe, the Adirondacks.
// Area-level feeds (Latest from this area) render on places and not on groupings; `areas.is_grouping` (0556) holds
// the verdict.
//
// Why a reviewed list and not a rule: measured 2026-12-02 over all 61 states, NO geometric cut separates them.
// North Cascades spans 118 km, the same as Washington's "Central-East Cascades, Wenatchee & Leavenworth" grouping;
// Connecticut's "Western Coastal Slope" grouping is 79 km; a bad coordinate made "Northeast Ohio" 9,352 km. So the
// name patterns below PROPOSE, and the KEEP / FLAG tables record the reading of every case they get wrong.
//
// Reads the nightly static snapshot (no database): --snap DIR holds index.json and the part files, fetched with
// --fetch from the live site. Writes nothing to the database.
//   node scripts/oneoff/area-groupings-census.mjs --snap /tmp/snap --fetch
//   node scripts/oneoff/area-groupings-census.mjs --snap /tmp/snap --md audits/area-groupings/2026-12-02.md --ids ids.json
import fs from "fs";
import path from "path";
import zlib from "zlib";

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const SNAP = arg("--snap");
if (!SNAP) { console.error("usage: --snap DIR [--fetch] [--md FILE] [--ids FILE]"); process.exit(2); }
const SITE = "https://barbs2989.github.io/Climbing-App/states/";

if (process.argv.includes("--fetch")) {
  fs.mkdirSync(SNAP, { recursive: true });
  const idx = await (await fetch(SITE + "index.json")).json();
  fs.writeFileSync(path.join(SNAP, "index.json"), JSON.stringify(idx));
  for (const s of Object.values(idx.states)) for (const p of s.parts) {
    const res = await fetch(SITE + p.file);
    if (!res.ok) throw new Error(p.file + " -> " + res.status);
    fs.writeFileSync(path.join(SNAP, p.file), Buffer.from(await res.arrayBuffer()));
  }
}

// A compass direction, an administrative "Region", a catch-all, or a physiographic band.
export const GROUPING_NAME = /^(the\s+)?(north|south|east|west|central|upper|lower|northern|southern|eastern|western|mid|middle|far)([- ,]?(east|west|north|south|central|state|eastern|western))?\b|\bregion\b|^(ne|nw|se|sw)\b|, other\b|^other\b|^small areas$|^misc|corner\b|\bslope$|\bhighlands$|\blowlands$|^(northwest|northeast|southwest|southeast)\b/i;

// Pattern hits that are PLACES (read 2026-12-02): they keep the card.
const KEEP = {
  "Colorado": ["South Platte"],
  "Maryland": ["Northwest Branch"],
  "Massachusetts": ["North Shore"],
  "Minnesota": ["North Shore Rock"],
  "New Hampshire": ["North Conway"],
  "New Mexico": ["Upper Rio Puerco Valley"],
  "New York": ["West Point (Cadets Only/Closed to Civilians)", "North County Trail Bouldering"],
  "South Dakota": ["Southern Black Hills", "East Side SD"],
  "Tennessee": ["Middle Creek"],
  "Wyoming": ["Southern Beartooth Mountains", "Eastern Big Horns"],
  "Yukon": ["North Klondike Highway", "South Klondike Highway"],
};
// Groupings the pattern misses (read 2026-12-02 from the composite names and anything spread over 250 km).
const FLAG = {
  "Alaska": ["Anchorage & South Central Alaska", "Interior Alaska/Alaska Range", "Wrangell, St. Elias, University and Fairweather Ranges"],
  "California": ["High Desert"],
  "Florida": ["Artificial Boulders"],
  "Missouri": ["Closed Areas", "Indoor Walls"],
  "New Hampshire": ["Coastal & Southern NH"],
  "New Mexico": ["New Mexico, I-40 Corridor"],
  "Ontario": ["Ontario South Bouldering and Rock", "Ontario North Bouldering and Rock"],
  "Oregon": ["Oregon Volcanoes"],
  "Washington": ["Olympics & Pacific Coast"],
  "Wisconsin": ["Niagara Escarpment & Kettle Moraine", "Buildering Sites (statewide)"],
  "Yukon": ["Interior Yukon"],
};
// One level down, ONLY under a flagged area: a child that is itself a grouping (Ontario files its province by
// headings such as "CENTRAL ONTARIO; Toronto Region and ..."). Read from the nested-candidates listing, 2026-12-02;
// every other candidate there is a place (North Bend & Vicinity, Southwest Cascades, Thunder Bay, Dolly Sods...).
const FLAG_NESTED = {
  "Arizona": ["Northern AZ Bouldering"],
  "Ontario": [
    "CENTRAL ONTARIO; Toronto Region and West of Hwy 11 to Sault Ste Marie; Bracebridge, Sudbury",
    "EAST ONTARIO: Ottawa to Toronto",
    "LAKE SUPERIOR E: Sault St. Marie to Marathon, includes Montreal River Harbor and Agawa Canyon",
    "LAKE SUPERIOR W: Marathon to Thunder Bay, includes Kama and Orient Bay",
  ],
};

const idx = JSON.parse(fs.readFileSync(path.join(SNAP, "index.json"), "utf8"));
const R = 6371, rad = Math.PI / 180;
const hav = (a, b, c, d) => 2 * R * Math.asin(Math.sqrt(Math.sin((c - a) * rad / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin((d - b) * rad / 2) ** 2));
const q = (s, p) => s[Math.min(s.length - 1, Math.floor(s.length * p))];
const FORMATION = new Set(["crag", "wall", "peak"]);

const flagged = [], kept = [], nested = [], missing = [];
for (const [state, s] of Object.entries(idx.states)) {
  const areas = [];
  for (const p of s.parts) areas.push(...(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SNAP, p.file)))).areas || []));
  const depth0 = s.path.split(".").length;
  const pts = new Map();
  for (const a of areas) {
    if (a.lat == null || a.lng == null) continue;
    const seg = a.path.split(".");
    for (let d = depth0 + 1; d <= Math.min(seg.length, depth0 + 2); d++) { const k = seg.slice(0, d).join("."); (pts.get(k) || pts.set(k, []).get(k)).push([+a.lat, +a.lng]); }
  }
  // Spread: the 2nd-98th percentile box's diagonal. Shown in the audit for context only; it decides nothing.
  const spread = (a) => { const p = pts.get(a.path) || []; if (p.length < 2) return null; const la = p.map(x => x[0]).sort((x, y) => x - y), ln = p.map(x => x[1]).sort((x, y) => x - y); return Math.round(hav(q(la, .02), q(ln, .02), q(la, .98), q(ln, .98))); };
  const row = (a, why) => ({ state, id: a.id, name: a.name, climbs: a.route_count || 0, km: spread(a), why });
  const named = (m, a) => (m[state] || []).includes(a.name);
  for (const m of [KEEP, FLAG, FLAG_NESTED]) for (const n of m[state] || []) if (!areas.some(a => a.name === n)) missing.push(state + " / " + n);
  const top = areas.filter(a => a.path.split(".").length === depth0 + 1 && !FORMATION.has(a.area_type));
  const topFlag = new Set();
  for (const a of top) {
    const hit = GROUPING_NAME.test(a.name);
    if (named(FLAG, a)) { flagged.push(row(a, "catch-all or glued list")); topFlag.add(a.id); }
    else if (hit && !named(KEEP, a)) { flagged.push(row(a, "compass / region name")); topFlag.add(a.id); }
    else kept.push(row(a, hit ? "named place (pattern overridden)" : "named place"));
  }
  for (const a of areas) {
    if (!topFlag.has(a.parent_id) || FORMATION.has(a.area_type)) continue;
    if (named(FLAG_NESTED, a)) flagged.push(row(a, "grouping under a grouping"));
    else if (GROUPING_NAME.test(a.name) || /;/.test(a.name) || /^[A-Z][A-Z ;:,'&-]{7,}/.test(a.name)) nested.push(row(a, "nested candidate"));
  }
}

if (missing.length) { console.error("A reviewed name is no longer in the catalog (renamed or moved?):\n  " + missing.join("\n  ")); process.exit(1); }
console.log(`flagged ${flagged.length} in ${new Set(flagged.map(x => x.state)).size} states; kept ${kept.length} top-level places`);
if (nested.length) console.log(`nested candidates (read them; add real groupings to FLAG_NESTED):\n` + nested.map(x => `  ${x.state} / ${x.name} (${x.climbs} climbs, ${x.km} km)`).join("\n"));

const ids = arg("--ids");
if (ids) fs.writeFileSync(ids, JSON.stringify(flagged.map(x => x.id).sort(), null, 1) + "\n");
const md = arg("--md");
if (md) {
  const byState = {};
  for (const x of flagged) (byState[x.state] = byState[x.state] || { f: [], k: [] }).f.push(x);
  for (const x of kept) (byState[x.state] = byState[x.state] || { f: [], k: [] }).k.push(x);
  const fmt = (x) => `${x.name} (${x.climbs}${x.km != null ? `, ${x.km} km` : ""})`;
  const lines = [
    "# Where *Latest from this area* shows: the area-groupings audit (2026-12-02)",
    "",
    "Owner, 2026-12-02: the card should not be on a state page, and should be more focused; North Cascades is a good place for it.",
    "",
    "**Rule:** the card renders on every area page except the world, a country, a state, and an area marked `is_grouping` (migration 0556).",
    "A grouping is a filing division under a state: a compass direction, an administrative *Region*, a catch-all, or several places glued",
    "into one name. A place is somewhere climbers say they are going, however big (North Cascades, Banff, Lake Tahoe, the Adirondacks).",
    "Below a grouping, every area keeps the card: in Washington that is Hwy 20 and North Cascades National Park, North Cascades, Leavenworth,",
    "Index, Skykomish Valley and the rest.",
    "",
    "**Why a reviewed list, not a size rule:** no distance cut separates the two. North Cascades spans 118 km (2nd-98th percentile box of its",
    "areas), the same as Washington's *Central-East Cascades, Wenatchee & Leavenworth* grouping (118 km) and more than *Central-West Cascades &",
    "Seattle* (102 km). Small states' groupings are narrow (Connecticut *Western Coastal Slope* 79 km), and one stray coordinate made *Northeast",
    "Ohio* 9,352 km. The spread is printed beside each name for context only.",
    "",
    `**Counts:** ${flagged.length} groupings flagged in ${Object.values(byState).filter(v => v.f.length).length} states/provinces;`
      + ` ${kept.length} top-level areas are places and keep the card. Built by \`scripts/oneoff/area-groupings-census.mjs\` from the nightly`
      + " static snapshot. Re-run it after a catalog import to find a new grouping: a name it proposes that is not in its KEEP table.",
    "",
    "Each line: name (climbs, spread). A state with no flagged line has only places at its top level.",
    "",
  ];
  for (const st of Object.keys(byState).sort()) {
    const v = byState[st];
    lines.push(`## ${st}`);
    if (v.f.length) lines.push("- **Grouping, no card:** " + v.f.sort((x, y) => y.climbs - x.climbs).map(fmt).join("; "));
    const ov = v.k.filter(x => x.why !== "named place");
    if (ov.length) lines.push("- **Named like a grouping, but a place (keeps the card):** " + ov.map(fmt).join("; "));
    lines.push(`- **Places at the top level (keep the card):** ${v.k.length}` + (v.k.length ? ", largest: " + v.k.sort((x, y) => y.climbs - x.climbs).slice(0, 6).map(fmt).join("; ") : ""));
    lines.push("");
  }
  fs.mkdirSync(path.dirname(md), { recursive: true });
  fs.writeFileSync(md, lines.join("\n"));
}
