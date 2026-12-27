// Round 5 (web research): the gap routes whose SAVED text does not go pitch by pitch need a page of their own.
// Ranks them (classic, guide stars, stars, most pitches), reads each row and its area path (service key), and writes
//   $PITCH_WEB_DIR/ctx/<id>.json  { row, area_path, mp_url, mp_text_path }   (outside the repo: licensed text paths)
//   audits/pitch-gap/lists/wNNN.txt   PER routes each, from wFROM
// Usage (DB slot held): node audits/pitch-gap/build-web-worklist.mjs <ranked-remainder.json> <fromList> <count> [PER=8]
// ALLOW_LISTED=1 keeps routes a saved-text list already read and skipped (round 6: that is where the classics are).
import fs from "fs";
import os from "os";
import path from "path";
import { requireServiceKey, SUPABASE_URL, headers } from "../../scripts/lib/supabase-env.mjs";
const DIR = process.env.PITCH_WEB_DIR || path.join(os.homedir(), "dev/mp-data/_mp/_pitchweb");
const MPT = path.join(os.homedir(), "dev/mp-data/_mp/_pitchtext");
fs.mkdirSync(path.join(DIR, "ctx"), { recursive: true });
const [file, from, count, per = "8"] = process.argv.slice(2);
const PER = +per, L = new URL("./lists/", import.meta.url);
const listed = new Set();
for (const f of fs.readdirSync(L)) for (const l of fs.readFileSync(new URL(f, L), "utf8").split("\n")) if (l.trim()) listed.add(l.trim().split(/\s/)[0]);
const texts = JSON.parse(fs.readFileSync(path.join(MPT, "mptext.json"), "utf8"));
const want = JSON.parse(fs.readFileSync(file, "utf8")).filter((r) => process.env.ALLOW_LISTED || !listed.has(r.id)).slice(0, +count * PER);
const key = requireServiceKey(), H = headers(key);
const get = async (q) => { const r = await fetch(`${SUPABASE_URL}/rest/v1/${q}`, { headers: H }); if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`); return r.json(); };
const SEL = "id,name,area_id,discipline,grade,pitches,length_m,pitch_detail,rappel_detail,rappels,descent_text,fa";
const rows = new Map(), areas = new Map();
for (let i = 0; i < want.length; i += 80) {
  const ids = want.slice(i, i + 80).map((x) => `"${x.id}"`).join(",");
  for (const r of await get(`routes?select=${SEL}&id=in.(${encodeURIComponent(ids)})`)) rows.set(r.id, r);
  await new Promise((r) => setTimeout(r, 500));
}
let need = [...new Set([...rows.values()].map((r) => r.area_id))];
while (need.length) {
  const next = new Set();
  for (let i = 0; i < need.length; i += 80) {
    const ids = need.slice(i, i + 80).map((x) => `"${x}"`).join(",");
    for (const a of await get(`areas?select=id,name,parent_id&id=in.(${encodeURIComponent(ids)})`)) { areas.set(a.id, a); if (a.parent_id && !areas.has(a.parent_id)) next.add(a.parent_id); }
    await new Promise((r) => setTimeout(r, 500));
  }
  need = [...next];
}
const pathOf = (id) => { const out = []; for (let a = areas.get(id), n = 0; a && n < 12; a = areas.get(a.parent_id), n++) out.unshift(a.name); return out; };
const ok = [];
for (const w of want) {
  const row = rows.get(w.id); if (!row) continue;
  const t = texts[w.id]; let mpText = null;
  if (t) { mpText = path.join(DIR, `${w.id}.mp.txt`); fs.writeFileSync(mpText, ["Description", "Protection", "Location"].filter((k) => t[k]).map((k) => `${k}:\n${t[k]}`).join("\n\n")); }
  fs.writeFileSync(path.join(DIR, "ctx", `${w.id}.json`), JSON.stringify({ row, area_path: pathOf(row.area_id), mp_url: w.mp && w.mp[0] ? `https://www.mountainproject.com/route/${w.mp[0]}` : null, mp_text_path: mpText, classic: !!w.classic }, null, 1));
  ok.push(w.id);
}
let n = +from;
for (let i = 0; i < ok.length; i += PER, n++) fs.writeFileSync(new URL(`w${String(n).padStart(3, "0")}.txt`, L), ok.slice(i, i + PER).join("\n") + "\n");
console.log(`${ok.length} routes in lists w${String(from).padStart(3, "0")}..w${String(n - 1).padStart(3, "0")}, contexts in ${DIR}/ctx`);
