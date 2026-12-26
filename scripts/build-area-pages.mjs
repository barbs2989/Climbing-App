#!/usr/bin/env node
// THE WEBSITE'S AREA PAGES — one ready-made HTML page per climbing area, for search engines and for
// anyone who arrives from one.
//
// Why: inside the app an area page has no address at all (the Climbs tab keeps where you are in
// memory), and the app opens on a sign-in screen. A search engine does not tap "View as guest", so
// none of the ~25,000 researched area descriptions could ever be found from a search. Google's own
// guidance for a JavaScript app is a real URL per page whose HTML already holds the content
// (developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics).
//
// What it writes (into --out, default dist):
//   areas/index.html                 every state and province
//   areas/<slug>/index.html          one page per area worth a search result (see `indexable`)
//   areas/a.css                      the one stylesheet they share
//   sitemap.xml, sitemap-areas-N.xml the list of those pages, for Search Console
// <slug> is the area id with hyphens for underscores (ids are [a-z0-9_] and unique, so slugs are too).
//
// NO DATABASE. It reads the nightly offline state files (scripts/build-state-snapshots.mjs), which
// deploy.yml has already restored into state-snapshots/. With no files there it writes nothing and
// exits 0: the app itself is unaffected.
//
// WHICH AREAS GET A PAGE. Not all 68,000. Google's spam policy on scaled content, and its advice on
// thin pages, say a page with nothing on it is worse than no page; Mountain Project gives a boulder
// with one problem its own URL and the same stock description as every other page, which is the thing
// not to copy. A page is written for: every state and province; an area with a real description (not
// filler, see scripts/lib/area-filler.mjs) and at least one climb; and any area with 20 or more
// climbs under it, whose list of climbs is content in itself. A smaller place is named, with its
// climbs, on the page of the area above it.
//
// RULES CARRIED OVER FROM THE APP: no source is ever named, no emoji, heights in feet AND metres (a
// static page cannot read a climber's unit setting), and every sentence comes from our own columns.
//
// Usage: node scripts/build-area-pages.mjs [--snap state-snapshots] [--out dist] [--site URL] [--states "Alabama,Delaware"]
import fs from "fs";
import path from "path";
import zlib from "zlib";
import { hasFiller } from "./lib/area-filler.mjs";

const args = process.argv.slice(2);
const argOf = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SNAP = argOf("--snap", "state-snapshots");
const OUT = argOf("--out", "dist");
// The site's public address. ONE place: when the site moves to its own domain, change it here (or
// pass --site / SITE_URL) and every canonical link, sitemap entry and app link follows.
const SITE = (argOf("--site", process.env.SITE_URL || "https://barbs2989.github.io/Climbing-App/")).replace(/\/*$/, "/");
const ONLY = argOf("--states") ? new Set(argOf("--states").split(",").map((s) => s.trim())) : null;
const MIN_CLIMBS_NO_TEXT = 20, MIN_TEXT = 160, MAX_ROWS = 60, MAX_CHILDREN = 400, SITEMAP_MAX = 40000;

if (!fs.existsSync(path.join(SNAP, "index.json"))) { console.log(`no offline state files in ${SNAP}: no area pages written`); process.exit(0); }
const index = JSON.parse(fs.readFileSync(path.join(SNAP, "index.json"), "utf8"));

const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slugOf = (id) => id.replace(/_/g, "-");
const urlOf = (id) => `${SITE}areas/${slugOf(id)}/`;
const num = (n) => Number(n).toLocaleString("en-US");
const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;
// "Wall, The" is how the import files a name; a reader says "The Wall".
const nice = (name) => { const m = /^(.*), (The|A|An|El|La|Los|Las|Le|Les)$/.exec(name || ""); return m ? `${m[2]} ${m[1]}` : (name || ""); };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ASPECT = { N: "north", NE: "northeast", E: "east", SE: "southeast", S: "south", SW: "southwest", W: "west", NW: "northwest", varies: "varies" };
const DISC = { sport: ["sport route", "sport routes"], trad: ["trad route", "trad routes"], toprope: ["top-rope route", "top-rope routes"], bouldering: ["boulder problem", "boulder problems"], alpine: ["alpine route", "alpine routes"], mountaineering: ["mountaineering route", "mountaineering routes"], scrambling: ["scramble", "scrambles"], ice: ["ice climb", "ice climbs"], mixed: ["mixed climb", "mixed climbs"], aid: ["aid route", "aid routes"] };
const DISC_LABEL = { sport: "Sport", trad: "Trad", toprope: "Top rope", bouldering: "Boulder", alpine: "Alpine", mountaineering: "Mountaineering", scrambling: "Scramble", ice: "Ice", mixed: "Mixed", aid: "Aid" };
const DISC_ORDER = Object.keys(DISC);

// A run of months as a climber would say it: [4,5,6,7,8,9,10] -> "Apr to Oct"; a winter run wraps.
function seasonText(months) {
  if (!Array.isArray(months) || !months.length) return null;
  const on = new Set(months.filter((m) => m >= 1 && m <= 12));
  if (on.size === 12) return "All year";
  const runs = [];
  for (let m = 1; m <= 12; m++) if (on.has(m) && !on.has(m === 1 ? 12 : m - 1)) { let e = m; while (on.has(e === 12 ? 1 : e + 1) && (e === 12 ? 1 : e + 1) !== m) e = e === 12 ? 1 : e + 1; runs.push(m === e ? MONTHS[m - 1] : `${MONTHS[m - 1]} to ${MONTHS[e - 1]}`); }
  return runs.join(", ") || null;
}
const feet = (ft) => `${num(Math.round(ft))} ft (${num(Math.round(ft * 0.3048))} m)`;
const lengthOf = (m) => (m > 0 ? `${num(Math.round(m * 3.28084))} ft (${num(Math.round(m))} m)` : "");

// A climb's own write-up, for the pages of places with only a few climbs (a peak and its routes).
// Our own researched text only: a string carrying filler or a source name is left out.
function proseOf(r) {
  const t = [r.overview, r.description].find((x) => typeof x === "string" && x.trim().length >= 120);
  if (!t || hasFiller(t) || /\bsources?\b|\bguidebooks?\b/i.test(t)) return "";
  const clean = t.trim().replace(/\s+/g, " ");
  return clean.length > 700 ? clean.slice(0, 700).replace(/[^.!?]*$/, "").trim() || clean.slice(0, 697).replace(/\s+\S*$/, "") + "…" : clean;
}
function readState(st) {
  const areas = [], routes = [];
  for (const p of st.parts) {
    const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SNAP, p.file))));
    if (j.areas) areas.push(...j.areas);
    for (const r of j.routes || []) routes.push({ id: r.id, area_id: r.area_id, name: r.name, discipline: r.discipline, grade: r.grade, gs: r.grade_system, gn: r.grade_num, pitches: r.pitches, length_m: r.length_m, stars: r.stars, classic: !!r.classic, text: proseOf(r) });
  }
  return { areas, routes };
}

const CSS = `:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#12110f;color:#f1ede6;font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}a{color:#62aee8;text-decoration:none}a:hover{text-decoration:underline}p,td,li,dd,h1{overflow-wrap:anywhere}.w{max-width:860px;margin:0 auto;padding:0 16px 48px}header.top{background:#1a1916;border-bottom:1px solid #433e37}header.top .w{padding:12px 16px;display:flex;justify-content:space-between;align-items:center}.brand{font-weight:700;color:#f1ede6;letter-spacing:.02em}.crumbs{font-size:14px;color:#a69d90;margin:18px 0 6px}.crumbs a{color:#c9c1b5}h1{font-size:30px;line-height:1.2;margin:4px 0 8px}h2{font-size:19px;margin:0 0 10px}h3{font-size:16px;margin:14px 0 4px}.sum{color:#c9c1b5;margin:0 0 16px}.card{background:#221f1b;border:1px solid #514a41;border-radius:12px;padding:16px;margin:16px 0}.card p{margin:0 0 12px}.card p:last-child{margin-bottom:0}.cta{display:inline-block;background:#b45309;color:#fff;font-weight:600;padding:11px 18px;border-radius:10px;margin:4px 0 2px}.cta:hover{text-decoration:none;background:#c2610f}.ctanote{color:#a69d90;font-size:14px;margin:6px 0 0}dl{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;margin:0}dt{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#a69d90}dd{margin:2px 0 0}table{width:100%;border-collapse:collapse;font-size:15px}th{text-align:left;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#a69d90;font-weight:600;padding:6px 8px 6px 0;border-bottom:1px solid #514a41}td{padding:8px 8px 8px 0;border-bottom:1px solid #433e37;vertical-align:top}tr:last-child td{border-bottom:0}.muted{color:#a69d90}ul.kids{list-style:none;margin:0;padding:0;columns:2;column-gap:24px}ul.kids li{padding:4px 0;break-inside:avoid}ul.kids .n{color:#a69d90;font-size:14px}footer{color:#a69d90;font-size:14px;margin-top:28px}@media(max-width:600px){h1{font-size:25px}ul.kids{columns:1}.hide-s{display:none}}`;

function page({ title, desc, canonical, crumbs, body, jsonld }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(canonical)}"><meta property="og:type" content="website"><meta property="og:site_name" content="ClimbMatch"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc.length > 160 ? desc.slice(0, 157).replace(/\s+\S*$/, "") + "…" : desc)}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:image" content="${SITE}icon-512.png"><meta name="twitter:card" content="summary"><meta name="theme-color" content="#1a1916"><link rel="icon" href="${SITE}favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="${SITE}areas/a.css">${jsonld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`).join("")}</head><body><header class="top"><div class="w"><a class="brand" href="${SITE}">ClimbMatch</a><a href="${SITE}areas/">Climbing areas</a></div></header><main class="w"><nav class="crumbs" aria-label="Breadcrumb">${crumbs.map((c) => (c.url ? `<a href="${esc(c.url)}">${esc(c.name)}</a>` : `<span>${esc(c.name)}</span>`)).join(" &rsaquo; ")}</nav>${body}<footer>ClimbMatch: find climbing partners, plan your objectives and check conditions before you go. <a href="${SITE}">Open the app</a></footer></main></body></html>`;
}
const crumbLd = (crumbs) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, ...(c.url ? { item: c.url } : {}) })) });
function write(rel, html) { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); return Buffer.byteLength(html); }

// "5.6 to 5.13a" over the roped climbs, "V0 to V10" over the boulder problems: each on its own scale.
function gradeSpan(rs, system) {
  let lo = null, hi = null;
  for (const r of rs) { if (r.gs !== system || r.gn == null || !r.grade) continue; if (!lo || r.gn < lo.gn) lo = r; if (!hi || r.gn > hi.gn) hi = r; }
  if (!lo) return null;
  return lo.grade === hi.grade ? lo.grade : `${lo.grade} to ${hi.grade}`;
}

const urls = [], stateCards = [];
let pages = 0, bytes = 0, skipped = 0;

for (const [stateName, st] of Object.entries(index.states).sort((a, b) => a[0].localeCompare(b[0]))) {
  if (ONLY && !ONLY.has(stateName)) continue;
  const { areas, routes } = readState(st);
  const byId = new Map(areas.map((a) => [a.id, a]));
  const kids = new Map(), own = new Map();
  for (const a of areas) { if (a.parent_id && byId.has(a.parent_id)) { if (!kids.has(a.parent_id)) kids.set(a.parent_id, []); kids.get(a.parent_id).push(a); } }
  for (const r of routes) { if (!own.has(r.area_id)) own.set(r.area_id, []); own.get(r.area_id).push(r); }
  const root = areas.find((a) => a.area_type === "state") || areas.find((a) => !byId.has(a.parent_id));
  if (!root) continue;
  // Everything under an area, deepest first, so each list is built once.
  const sub = new Map();
  const collect = (a) => { if (sub.has(a.id)) return sub.get(a.id); const list = [...(own.get(a.id) || [])]; for (const k of kids.get(a.id) || []) for (const r of collect(k)) list.push(r); sub.set(a.id, list); return list; };
  collect(root);
  for (const a of areas) if (!sub.has(a.id)) collect(a);
  const text = (a) => (a.blurb && a.blurb.trim() && !hasFiller(a.blurb) ? a.blurb.trim() : "");
  const indexable = (a) => a.id === root.id || (sub.get(a.id).length >= 1 && text(a).length >= MIN_TEXT) || sub.get(a.id).length >= MIN_CLIMBS_NO_TEXT;
  const chain = (a) => { const up = []; for (let p = byId.get(a.parent_id); p; p = byId.get(p.parent_id)) up.unshift(p); return up; };

  for (const a of areas) {
    if (!indexable(a)) { skipped++; continue; }
    const all = sub.get(a.id), name = nice(a.name), isState = a.id === root.id, up = chain(a);
    const crumbs = [{ name: "Climbing areas", url: `${SITE}areas/` }, ...up.map((p) => ({ name: nice(p.name), url: indexable(p) ? urlOf(p.id) : null })), { name, url: null }];
    const counts = {}; for (const r of all) counts[r.discipline] = (counts[r.discipline] || 0) + 1;
    const discs = DISC_ORDER.filter((d) => counts[d]).sort((x, y) => counts[y] - counts[x]);
    const yds = gradeSpan(all, "yds"), vg = gradeSpan(all, "v");
    const where = isState ? "" : (up.length > 1 ? `${nice(up[up.length - 1].name)}, ${stateName}` : stateName);
    // One sentence of the area's own numbers. It heads the page and, where there is no description,
    // is what a search result shows.
    const sumParts = [];
    if (all.length) sumParts.push(`${plural(all.length, "climb", "climbs")}${discs.length ? ": " + discs.slice(0, 4).map((d) => plural(counts[d], DISC[d][0], DISC[d][1])).join(", ") : ""}`);
    if (yds) sumParts.push(`Rope grades ${yds}`);
    if (vg) sumParts.push(`Boulder grades ${vg}`);
    const summary = sumParts.join(". ") + (sumParts.length ? "." : "");
    const blurb = text(a);
    const elev = a.elevation_ft || (a.elevation ? a.elevation * 3.28084 : null);
    const isPeak = a.area_type === "peak";
    const title = isState ? `${name} climbing areas and routes | ClimbMatch` : `${name}${isPeak && elev ? ` (${num(Math.round(elev))} ft)` : ""} ${isPeak ? "climbing routes" : "climbing"}${where ? " – " + where : ""} | ClimbMatch`;
    const lead = `${name}${where ? ", " + where : ""}: `;
    let desc = blurb ? blurb.replace(/\s+/g, " ") : `${lead}${summary}${a.rock ? " Rock: " + a.rock + "." : ""}`;
    if (desc.length > 300) desc = desc.slice(0, 297).replace(/\s+\S*$/, "") + "…";

    const facts = [];
    if (a.rock) facts.push(["Rock", a.rock]);
    if (a.aspect && ASPECT[a.aspect]) facts.push(["Faces", ASPECT[a.aspect]]);
    if (elev) facts.push(["Elevation", feet(elev)]);
    if (a.prominence_ft) facts.push(["Prominence", feet(a.prominence_ft)]);
    if (a.approach_min != null) facts.push(["Walk in", a.approach_min === 0 ? "Roadside" : `${a.approach_min} min`]);
    if (a.parking_name) facts.push(["Parking", a.parking_name]);
    const season = seasonText(a.season_months); if (season) facts.push(["Season", season]);
    if (a.lat && a.lng) facts.push(["Location", `${a.lat.toFixed(4)}, ${a.lng.toFixed(4)}${a.coords_approx ? " (approximate)" : ""}`]);

    const children = (kids.get(a.id) || []).filter((k) => sub.get(k.id).length > 0).sort((x, y) => sub.get(y.id).length - sub.get(x.id).length || x.name.localeCompare(y.name));
    // The climbs: this area's own first, then those of places too small for a page of their own, then
    // the best of the rest. Capped; the page says how many it shows.
    const ownIds = new Set((own.get(a.id) || []).map((r) => r.id));
    const small = new Set(); const mark = (k) => { if (!indexable(k)) { for (const r of own.get(k.id) || []) small.add(r.id); } for (const c of kids.get(k.id) || []) mark(c); }; for (const k of kids.get(a.id) || []) mark(k);
    const rank = (r) => (ownIds.has(r.id) ? 0 : small.has(r.id) ? 1 : 2);
    const rows = [...all].sort((x, y) => rank(x) - rank(y) || (y.stars || 0) - (x.stars || 0) || (x.name || "").localeCompare(y.name || "")).slice(0, MAX_ROWS);
    const showWhere = rows.some((r) => !ownIds.has(r.id));

    let body = `<h1>${esc(name)}</h1>`;
    if (summary) body += `<p class="sum">${esc(summary)}</p>`;
    body += `<p><a class="cta" href="../../?area=${esc(a.id)}" rel="nofollow">Open ${esc(name)} in ClimbMatch</a></p><p class="ctanote">Conditions, the map, photos, partners and every climb.</p>`;
    if (blurb) body += `<section class="card"><h2>About ${esc(name)}</h2>${blurb.split(/\n\s*\n|\n/).filter(Boolean).map((p) => `<p>${esc(p.trim())}</p>`).join("")}</section>`;
    if (facts.length) body += `<section class="card"><h2>Area facts</h2><dl>${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></section>`;
    const gt = [a.parking_note, a.approach].filter((s) => s && s.trim() && !hasFiller(s));
    if (gt.length) body += `<section class="card"><h2>Getting there</h2>${gt.map((p) => `<p>${esc(p.trim())}</p>`).join("")}</section>`;
    if (children.length) body += `<section class="card"><h2>${isState ? "Areas in " + esc(name) : "Areas at " + esc(name)}</h2><ul class="kids">${children.slice(0, MAX_CHILDREN).map((k) => `<li>${indexable(k) ? `<a href="../${slugOf(k.id)}/">${esc(nice(k.name))}</a>` : esc(nice(k.name))} <span class="n">${plural(sub.get(k.id).length, "climb", "climbs")}</span></li>`).join("")}</ul>${children.length > MAX_CHILDREN ? `<p class="muted">And ${num(children.length - MAX_CHILDREN)} more in the app.</p>` : ""}</section>`;
    if (rows.length) body += `<section class="card"><h2>${rows.length < all.length ? "Top climbs at " : "Climbs at "}${esc(name)}</h2><table><thead><tr><th>Climb</th><th>Grade</th><th>Type</th><th class="hide-s">Stars</th><th class="hide-s">Length</th>${showWhere ? '<th class="hide-s">Where</th>' : ""}</tr></thead><tbody>${rows.map((r) => `<tr><td><a href="../../?route=${esc(r.id)}" rel="nofollow">${esc(r.name)}</a></td><td>${esc(r.grade || "")}</td><td>${esc(DISC_LABEL[r.discipline] || "")}</td><td class="hide-s">${r.stars > 0 ? esc(String(Math.round(r.stars * 10) / 10)) : ""}</td><td class="hide-s">${esc([r.pitches > 1 ? `${r.pitches} pitches` : "", lengthOf(r.length_m)].filter(Boolean).join(", "))}</td>${showWhere ? `<td class="hide-s">${esc(ownIds.has(r.id) ? "" : nice((byId.get(r.area_id) || {}).name))}</td>` : ""}</tr>`).join("")}</tbody></table>${rows.length < all.length ? `<p class="muted">Showing ${num(rows.length)} of ${num(all.length)} climbs. The rest are in the app.</p>` : ""}</section>`;

    // A place with only a few climbs prints each climb's own write-up: on a peak that is the page.
    const told = all.length <= 8 ? all.filter((r) => r.text) : [];
    if (told.length) body += `<section class="card"><h2>The ${told.length === 1 ? "route" : "routes"}</h2>${told.map((r) => `<h3><a href="../../?route=${esc(r.id)}" rel="nofollow">${esc(r.name)}</a>${r.grade ? ` <span class="muted">${esc(r.grade)}</span>` : ""}</h3><p>${esc(r.text)}</p>`).join("")}</section>`;
    // Its neighbours: the other places under the same parent that have a page.
    const parent = up[up.length - 1];
    const sibs = parent ? (kids.get(parent.id) || []).filter((k) => k.id !== a.id && indexable(k)).sort((x, y) => sub.get(y.id).length - sub.get(x.id).length).slice(0, 14) : [];
    if (sibs.length) body += `<section class="card"><h2>More at ${esc(nice(parent.name))}</h2><ul class="kids">${sibs.map((k) => `<li><a href="../${slugOf(k.id)}/">${esc(nice(k.name))}</a> <span class="n">${plural(sub.get(k.id).length, "climb", "climbs")}</span></li>`).join("")}</ul></section>`;

    const place = { "@context": "https://schema.org", "@type": a.area_type === "peak" ? "Mountain" : "Place", name, url: urlOf(a.id), ...(blurb ? { description: desc } : {}), ...(a.lat && a.lng ? { geo: { "@type": "GeoCoordinates", latitude: a.lat, longitude: a.lng, ...(elev ? { elevation: `${Math.round(elev * 0.3048)} m` } : {}) } } : {}), ...(up.length ? { containedInPlace: { "@type": "Place", name: nice(up[up.length - 1].name) } } : {}) };
    bytes += write(`areas/${slugOf(a.id)}/index.html`, page({ title, desc, canonical: urlOf(a.id), crumbs, body, jsonld: [crumbLd(crumbs.map((c, i) => (i === crumbs.length - 1 ? { name: c.name, url: urlOf(a.id) } : c)).filter((c) => c.url)), place] }));
    pages++; urls.push(urlOf(a.id));
    if (isState) stateCards.push({ name, id: a.id, n: all.length, country: (a.path || "").split(".")[0] === "canada" ? "Canada" : "United States" });
  }
}

if (!pages) { console.log("no areas read: nothing written"); process.exit(0); }
// The directory of states and provinces: the top of the browseable hierarchy.
{
  const total = stateCards.reduce((s, c) => s + c.n, 0);
  const group = (country) => { const list = stateCards.filter((c) => c.country === country); return list.length ? `<section class="card"><h2>${country}</h2><ul class="kids">${list.map((c) => `<li><a href="${urlOf(c.id)}">${esc(c.name)}</a> <span class="n">${plural(c.n, "climb", "climbs")}</span></li>`).join("")}</ul></section>` : ""; };
  const crumbs = [{ name: "Climbing areas", url: null }];
  const desc = `Browse ${num(total)} climbs across ${stateCards.length} states and provinces: crags, boulders, peaks and alpine routes, each with grades, rock, season and how to get there.`;
  bytes += write("areas/index.html", page({ title: "Climbing areas by state and province | ClimbMatch", desc, canonical: `${SITE}areas/`, crumbs, body: `<h1>Climbing areas</h1><p class="sum">${esc(desc)}</p>${group("United States")}${group("Canada")}`, jsonld: [] }));
  urls.unshift(`${SITE}areas/`);
}
write("areas/a.css", CSS);
// Sitemaps. No <lastmod>: Google uses it only when it is verifiably right, and the catalog keeps no
// per-area change date that is.
const files = [];
for (let i = 0; i < urls.length; i += SITEMAP_MAX) { const f = `sitemap-areas-${files.length + 1}.xml`; write(f, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.slice(i, i + SITEMAP_MAX).map((u) => `<url><loc>${esc(u)}</loc></url>`).join("\n")}\n</urlset>\n`); files.push(f); }
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<sitemap><loc>${SITE}sitemap-pages.xml</loc></sitemap>\n${files.map((f) => `<sitemap><loc>${SITE}${f}</loc></sitemap>`).join("\n")}\n</sitemapindex>\n`);
write("sitemap-pages.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${SITE}</loc></url>\n</urlset>\n`);
console.log(`area pages: ${num(pages)} written (${(bytes / 1048576).toFixed(1)} MB), ${num(skipped)} small areas folded into the page above them, ${files.length} sitemap file(s), ${num(urls.length)} URLs`);
