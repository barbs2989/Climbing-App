#!/usr/bin/env node
// What every map shares, and has got wrong: see docs/guards (check:map-kit).
import { readFileSync, readdirSync } from "node:fs";
import { snapBox } from "../lib/geo.js";
const root = new URL("..", import.meta.url), read = (f) => readFileSync(new URL(f, root), "utf8");
let bad = 0;
const ok = (c, m) => { console.log((c ? "  ok   " : "  FAIL ") + m); if (!c) bad++; };

// 1. A box read is asked for the box it is KEYED on, and that box holds the whole view.
const key = (b) => [b.minLat, b.maxLat, b.minLng, b.maxLng].map((n) => n.toFixed(2)).join();
const view = (la, ln, h) => ({ minLat: la - h, maxLat: la + h, minLng: ln - 2 * h, maxLng: ln + 2 * h });
let holds = true, stable = true, exact = true;
for (let i = 0; i < 4000; i++) {
  const v = view(20 + (i * 0.7919) % 50, -170 + (i * 1.3757) % 115, [0.0005, 0.002, 0.03, 6][i % 4]), s = snapBox(v);
  if (!(s.minLat <= v.minLat + 1e-9 && s.maxLat >= v.maxLat - 1e-9 && s.minLng <= v.minLng + 1e-9 && s.maxLng >= v.maxLng - 1e-9)) holds = false;
  if (key(snapBox(s)) !== key(s)) stable = false;
  if ([s.minLat, s.maxLat, s.minLng, s.maxLng].some((n) => Math.abs(n - +n.toFixed(2)) > 1e-9)) exact = false;
}
ok(holds, "snapBox holds the whole view");
ok(stable && exact, "a snapped box IS its key (nothing is lost when it is rounded)");
const near = read("lib/db-catalog-more.js"), hook = near.slice(near.indexOf("export function useNearbyAreas"), near.indexOf("export function useAreaFootprint"));
ok(/snapBox\(view\)/.test(hook), "useNearbyAreas reads the snapped box");
const fire = read("lib/fire.js");
ok((fire.match(/bboxKey\(bbox\)/g) || []).length === (fire.match(/const bbox = view && snapBox\(view\)/g) || []).length, "every Fire map read keyed on bboxKey reads the snapped box");

// 2. Every map file: full screen clears the notch, and a tooltip's text is escaped.
const files = [...readdirSync(new URL("lib/", root)).map((f) => "lib/" + f), ...readdirSync(new URL("src/components/", root)).map((f) => "src/components/" + f)].filter((f) => /\.(jsx|tsx)$/.test(f));
const maps = files.filter((f) => /loadLeaflet\(|loadMaplibre\(/.test(read(f)) && f !== "lib/mapKit.jsx");
ok(maps.length >= 8, maps.length + " files draw a map");
for (const f of maps) {
  const src = read(f);
  if (/position: ?"fixed", ?inset: ?0/.test(src)) ok(/FULL_PAD|safe-area-inset-top/.test(src) && !/background: ?C\.bg, ?padding: ?\d/.test(src), f + ": full screen clears the notch");
  const raw = [...src.matchAll(/bindTooltip\(([^,]*)/g)].map((m) => m[1]).filter((a) => !/tipText|escPinHtml|^"[^"]*"/.test(a.trim()));
  ok(!raw.length, f + ": tooltip text is escaped" + (raw.length ? " (" + raw.join("; ") + ")" : ""));
}
// 3. One failed download does not end every map until a reload.
const kit = read("lib/mapKit.jsx"), ll = kit.slice(kit.indexOf("export function loadLeaflet"), kit.indexOf("export const tipText"));
ok(/dataset\.state !== "loading"/.test(ll) && /old\.remove\(\)/.test(ll), "loadLeaflet tries again after a failed load");
if (bad) { console.error("\ncheck:map-kit: " + bad + " failure(s)"); process.exit(1); }
console.log("\ncheck:map-kit ok");
