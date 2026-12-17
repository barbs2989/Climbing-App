// SummitPost harvester, NODE version (2026-12-02): the same harvest as sp-harvester.js + sp-gpx-meta.js, for
// when summitpost.org answers a plain request (it did on 2026-12-02; the browser version was written when
// Cloudflare challenged every request). If a page comes back "Just a moment", this STOPS rather than retrying
// around the check: use the browser version then (README "Then SummitPost").
// Usage: node sp-harvest-node.mjs <peaks-compact.json> <State name> <out sp-<st>.json> <out sp-<st>-meta.json>
//   peaks-compact.json: [[area_id, name, lat, lng], ...]. Resumes: peaks already in <out> are kept.
// One request at a time, 1 s apart. <time> is never kept in the track points (only the first track point's DAY
// goes to the meta file, for the season rule).
import fs from "fs";

const [peaksFile, STATE, out, metaOut] = process.argv.slice(2);
if (!metaOut) { console.error("usage: node sp-harvest-node.mjs <peaks-compact.json> <State> <out.json> <meta.json>"); process.exit(2); }
const PEAKS = JSON.parse(fs.readFileSync(peaksFile, "utf8"));
const BASE = "https://www.summitpost.org";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const prev = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : [];
const OUT = prev.filter(r => r.found || r.found === false);
const META = fs.existsSync(metaOut) ? JSON.parse(fs.readFileSync(metaOut, "utf8")) : {};
const stats = { found: 0, notFound: 0, routes: 0, gpx: 0, err: 0 };
async function get(path) {
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(BASE + path, { headers: { "User-Agent": "Mozilla/5.0 (compatible; route-research)" }, signal: AbortSignal.timeout(30000) });
      await sleep(1000);
      const t = await r.text();
      if (/Just a moment/.test(t.slice(0, 2000))) { console.error("Cloudflare challenge — stopping; use sp-harvester.js in a browser"); save(); process.exit(3); }
      if (!r.ok) { stats.err++; return null; }
      return t;
    } catch { stats.err++; await sleep(5000); }
  }
  return null;
}
const hav = (a, b, c, d) => { const R = 6371e3, r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
function names(n) { n = n.replace(/ (Routes|Climbs)$/, "").replace(/^(.+), The$/, "The $1").replace(/ \(.*\)$/, ""); const v = new Set([n]); v.add(n.replace(/^Mount /, "Mt. ")); v.add(n.replace(/^Mt.? /, "Mount ")); for (const x of [...v]) v.add(x.replace(/['’]/g, "")); v.add(n.replace(/^Mount /, "")); v.add(n.replace(/ (Peak|Mountain)$/, "")); v.add(n.replace(/^The /, "")); return [...v].filter(Boolean); }
function latlon(html) { const text = html.replace(/<[^>]+>/g, " ").replace(/&deg;/g, "°").replace(/\s+/g, " "); const m = text.match(/Lat\/Lon:\s*([\d.]+)\s*(?:°|&deg;)\s*([NS])\s*\/\s*([\d.]+)\s*(?:°|&deg;)\s*([EW])/); return m ? [(m[2] === "S" ? -1 : 1) * +m[1], (m[4] === "W" ? -1 : 1) * +m[3]] : null; }
const clean = h => h.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<br\s*\/?>|<\/p>|<\/li>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&deg;/g, "°").replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
function sections(html) { const o = {}; for (const p of html.split(/<h2[^>]*>/i).slice(1)) { const end = p.indexOf("</h2>"); if (end < 0) continue; const head = clean(p.slice(0, end)); if (!head || head.length > 60 || /^(Images|Children|Parents|Additions|External Links)/.test(head)) continue; o[head] = clean(p.slice(end + 5)).slice(0, 6000); } return o; }
function info(html) { const o = {}; for (const m of html.matchAll(/<tr[\s\S]*?<\/tr>/gi)) { const t = clean(m[0]).replace(/\s+/g, " ").trim(); const k = t.match(/^(Page Type|Lat\/Lon|Activities|Elevation|Route Type|Time Required|Difficulty|Rock Difficulty|Grade|Season|Number of Pitches|Location|Date Climbed|Object Title)\s*:\s*(.{1,200})$/); if (k && !o[k[1]]) o[k[1]] = k[2]; } o.title = clean((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || ""); return o; }
const hrefsOf = html => [...new Set([...html.matchAll(/href="(\/[a-z0-9-]+\/\d+)"/g)].map(m => m[1]))];
async function gpxOf(html) {
  const ids = [...new Set([...html.matchAll(/download\.php\?f=(\d+)\.gpx/g)].map(m => m[1]))], res = [];
  for (const f of ids) {
    const t = await get(`/download.php?f=${f}.gpx`); if (!t) continue;
    const pts = [...t.matchAll(/<(?:trkpt|rtept)\s+lat="([-\d.]+)"\s+lon="([-\d.]+)"[^>]*>(?:[\s\S]*?<ele>([-\d.]+)<\/ele>)?/g)].map(m => [+m[1], +m[2], m[3] != null ? +m[3] : null]);
    const wpts = [...t.matchAll(/<wpt\s+lat="([-\d.]+)"\s+lon="([-\d.]+)"[^>]*>[\s\S]*?(?:<name>([^<]*)<\/name>)?[\s\S]*?<\/wpt>/g)].map(m => [+m[1], +m[2], m[3] || ""]);
    res.push({ f, pts, wpts, hadTime: /<time>/.test(t) }); stats.gpx++;
    if (!META[f]) {
      const tp = [...t.matchAll(/<trkpt[\s\S]*?<\/trkpt>|<rtept[\s\S]*?<\/rtept>/g)].map(m => m[0]);
      const times = tp.map(p => (p.match(/<time>([^<]+)<\/time>/) || [])[1]).filter(Boolean), ms = times.map(s => Date.parse(s));
      META[f] = { date: times.length ? times[0].slice(0, 10) : "", n: tp.length, nt: ms.length, distinct: new Set(ms).size, spanH: ms.length ? +((Math.max(...ms) - Math.min(...ms)) / 36e5).toFixed(1) : 0, mono: ms.every((x, i) => i === 0 || x >= ms[i - 1]), creator: ((t.match(/creator="([^"]{0,40})/) || [])[1] || "") };
    }
  }
  return res;
}
const words = n => n.toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, "").split(" ").filter(w => w.length > 2 && !/^(mount|peak|mountain|the)$/.test(w));
async function findPeak(name, lat, lng) {
  const seen = new Set();
  const t = await get(`/object_list.php?object_type=1&distance_lat_1=${lat}&distance_lon_1=${lng}`);
  const near = t ? hrefsOf(t).slice(0, 15) : [];
  for (const n of names(name)) { const want = words(n); if (!want.length) continue; for (const h of near) { if (seen.has(h)) continue; const sw = h.split("/")[1].split("-"); if (!want.every(w => sw.includes(w))) continue; seen.add(h); const p = await get(h); if (!p) continue; const ll = latlon(p); if (ll && hav(lat, lng, ll[0], ll[1]) <= 2000) return { href: h, html: p, ll, dM: Math.round(hav(lat, lng, ll[0], ll[1])) }; } }
  for (const n of names(name)) {
    const s = await get(`/object_list.php?object_type=1&object_name_1=${encodeURIComponent(n)}&state_province_1=${encodeURIComponent(STATE)}`); if (!s) continue;
    for (const h of hrefsOf(s).slice(0, 6)) { if (seen.has(h)) continue; seen.add(h); const want = words(n), sw = h.split("/")[1].split("-"); if (want.length && !want.every(w => sw.includes(w))) continue; const p = await get(h); if (!p) continue; const ll = latlon(p); if (ll && hav(lat, lng, ll[0], ll[1]) <= 2000) return { href: h, html: p, ll, dM: Math.round(hav(lat, lng, ll[0], ll[1])) }; }
  }
  return null;
}
async function doPeak([area_id, name, lat, lng]) {
  const pk = await findPeak(name, lat, lng);
  if (!pk) { stats.notFound++; return { area_id, name, found: false }; }
  stats.found++;
  const [, slug, id] = pk.href.split("/");
  const rec = { area_id, name, found: true, sp: { id, slug, ll: pk.ll, dM: pk.dM, info: info(pk.html) }, sections: sections(pk.html), gpx: await gpxOf(pk.html), routes: [] };
  const rl = await get(`/${slug}/routes/p-${id}`);
  for (const h of (rl ? hrefsOf(rl).filter(h => h !== pk.href) : []).slice(0, 25)) {
    const p = await get(h); if (!p) continue; const inf = info(p);
    if (!/Route/i.test(inf["Page Type"] || "") && !inf["Route Type"]) continue;
    rec.routes.push({ id: h.split("/")[2], slug: h.split("/")[1], info: inf, ll: latlon(p), sections: sections(p), gpx: await gpxOf(p) }); stats.routes++;
  }
  return rec;
}
function save() { fs.writeFileSync(out, JSON.stringify(OUT)); fs.writeFileSync(metaOut, JSON.stringify(META)); }
const done = new Set(OUT.map(r => r.area_id));
let i = 0;
for (const pk of PEAKS) {
  i++; if (done.has(pk[0]) || pk[2] == null) continue;
  try { OUT.push(await doPeak(pk)); } catch (e) { stats.err++; OUT.push({ area_id: pk[0], name: pk[1], error: String(e).slice(0, 200) }); }
  if (i % 10 === 0) { save(); console.log(`${i}/${PEAKS.length}`, JSON.stringify(stats)); }
}
save();
console.log("done", PEAKS.length, JSON.stringify(stats));
