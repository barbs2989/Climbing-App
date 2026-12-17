// Unfilled trailhead groups within 300 m of a researched one: candidates for the SAME lot under
// another name. Printed for review; nothing is copied automatically.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const groups = JSON.parse(fs.readFileSync(path.join(HERE, "groups.json")));
const facts = new Map(fs.readdirSync(path.join(HERE, "batches")).filter((f) => f.endsWith(".out.json"))
  .flatMap((f) => JSON.parse(fs.readFileSync(path.join(HERE, "batches", f)))).map((x) => [x.key, x]));
const km = (a, b, c, d) => { const r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r * Math.cos((a + c) / 2 * r); return 6371 * Math.hypot(x, y); };
const filled = (g) => { const f = facts.get(g.key); return f && (f.pass || f.parking || f.facilities); };
const out = [];
for (const g of groups) {
  if (filled(g) || g.lat == null) continue;
  const near = groups.filter((h) => h !== g && filled(h) && h.lat != null).map((h) => ({ h, d: km(g.lat, g.lng, h.lat, h.lng) })).filter((x) => x.d < 0.3).sort((a, b) => a.d - b.d);
  if (near.length) out.push({ key: g.key, name: g.names[0], routes: g.routeCount, near: near.map((x) => ({ key: x.h.key, name: x.h.names[0], m: Math.round(x.d * 1000), facts: facts.get(x.h.key) })) });
}
fs.writeFileSync(path.join(HERE, "neighbours.json"), JSON.stringify(out, null, 1));
for (const o of out) console.log(`${o.key} ${o.name} (${o.routes}) -> ${o.near.map((n) => n.key + " " + n.name + " " + n.m + "m").join("; ")}`);
console.log(out.length, "candidates");
