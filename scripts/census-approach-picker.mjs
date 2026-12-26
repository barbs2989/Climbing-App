#!/usr/bin/env node
// Does every way in on file have a START the picker can show? (owner note 2026-12-25)
// The route page draws only the way in picked under HOW YOU GET THERE, so a way in with no trailhead of
// its own, no linked route and no sameStart mark shows the MAIN way in's trailhead with a note saying so.
// This counts those, from the public nightly snapshot: no database, no key.
//   node scripts/census-approach-picker.mjs [--list]
import zlib from "node:zlib";
import { approachOptions } from "../lib/approaches.js";
const base = "https://barbs2989.github.io/Climbing-App/states/";
const idx = await (await fetch(base + "index.json")).json();
const c = { routes: 0, withWaysIn: 0, several: 0, linked: 0, stored: 0, sameStart: 0, unplaced: 0, routesUnplaced: 0 }, list = [];
for (const s of Object.values(idx.states)) for (const p of s.parts) {
  const buf = Buffer.from(await (await fetch(base + p.file)).arrayBuffer());
  let txt; try { txt = zlib.gunzipSync(buf).toString(); } catch { txt = buf.toString(); }
  for (const r of JSON.parse(txt).routes || []) {
    c.routes++;
    const vars = (Array.isArray(r.approach_variants) ? r.approach_variants : []).filter(Boolean);
    if (!vars.length) continue;
    c.withWaysIn++; if (vars.length > 1) c.several++;
    let un = 0;
    for (const o of approachOptions({ approachVariants: vars })) { if (o.stored) c.stored++; else if (!o.described) c.linked++; else if (o.sameStart) c.sameStart++; else { c.unplaced++; un++; } }
    if (un) { c.routesUnplaced++; list.push(r.id); }
  }
}
console.log(`census:approach-picker (snapshot of ${new Date(idx.generatedAt).toISOString().slice(0, 10)})`, c);
if (process.argv.includes("--list")) list.forEach((id) => console.log("  " + id));
