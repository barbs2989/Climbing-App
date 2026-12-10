// node gearfix.mjs <repo> [--apply] — wrap every plain-text routes.gear in a one-item array (owner go 2026-12-09).
// Dry by default: lists rows + any ledger rows on (route, gear). --apply writes rollback.json first, then patches.
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const repo = process.argv[2]; const APPLY = process.argv.includes("--apply");
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const { SUPABASE_URL, requireServiceKey, patchRow } = await import(pathToFileURL(path.join(repo, "scripts/lib/supabase-env.mjs")).href);
const k = requireServiceKey(); const H = { apikey: k, Authorization: "Bearer " + k };
const all = []; for (let o = 0; ; o += 1000) { const pg = await (await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,gear&gear=not.is.null&order=id&offset=${o}&limit=1000`, { headers: H })).json(); all.push(...pg); if (pg.length < 1000) break; }
const str = all.filter(r => typeof r.gear === "string");
const ids = str.map(r => r.id);
const ev = ids.length ? await (await fetch(`${SUPABASE_URL}/rest/v1/route_field_evidence?select=route_id,field,value,level&field=eq.gear&route_id=in.(${ids.join(",")})`, { headers: H })).json() : [];
console.log("plain-text gear rows:", str.length, "| ledger rows on them:", ev.length); ev.forEach(e => console.log("  LEDGER", e.route_id, e.level, JSON.stringify(e.value)));
if (!APPLY) process.exit(0);
const rb = path.join(here, "rollback-gear.json"); fs.writeFileSync(rb, JSON.stringify(str, null, 1)); console.log("rollback ->", rb, str.length);
let ok = 0; const bad = [];
for (const r of str) { try { await patchRow("routes", r.id, { gear: [r.gear] }); ok++; } catch (e) { bad.push(r.id + ": " + e.message.slice(0, 160)); } }
for (const e of ev) { if (typeof e.value !== "string") continue; const old = str.find(r => r.id === e.route_id); if (!old || e.value !== old.gear) { bad.push("ledger value differs from row, left alone: " + e.route_id); continue; }
  const res = await fetch(`${SUPABASE_URL}/rest/v1/route_field_evidence?route_id=eq.${encodeURIComponent(e.route_id)}&field=eq.gear`, { method: "PATCH", headers: { ...H, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ value: [old.gear] }) });
  const j = await res.json(); if (!res.ok || j.length !== 1) bad.push("ledger patch " + e.route_id + " -> " + res.status + " " + JSON.stringify(j).slice(0, 160)); }
// verify
const back = await (await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,gear&id=in.(${ids.join(",")})`, { headers: H })).json();
const hold = back.filter(b => { const o = str.find(r => r.id === b.id); return Array.isArray(b.gear) && b.gear.length === 1 && b.gear[0] === o.gear; }).length;
console.log("patched", ok, "| verified holding", hold, "of", str.length, "| problems:", bad.length); bad.forEach(x => console.log("  !!", x));
