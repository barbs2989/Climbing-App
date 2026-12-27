// Round 5: context files for a ranked id list (the saved texts the keyword tests of rounds 1-4 did not pick up).
// Reads [{id,...}] from <ranked.json>, skips ids already in lists/, takes <count> lists of <per>, reads the rows
// (service key), writes $PITCH_TEXT_DIR/<id>.txt + ctx/<id>.json exactly as build-worklist.mjs does, and lists/bNNN.txt.
// Usage (DB slot held): MPTEXT=/path/mptext.json node audits/pitch-gap/build-list-ctx.mjs ranked.json <fromList> <count> [per=25]
import fs from "fs";
import os from "os";
import path from "path";
import { requireServiceKey, SUPABASE_URL, headers } from "../../scripts/lib/supabase-env.mjs";
const DIR = process.env.PITCH_TEXT_DIR || path.join(os.homedir(), "dev/mp-data/_mp/_pitchtext");
const [file, from, count, per = "25"] = process.argv.slice(2);
const L = new URL("./lists/", import.meta.url);
const listed = new Set();
for (const f of fs.readdirSync(L)) for (const l of fs.readFileSync(new URL(f, L), "utf8").split("\n")) if (l.trim()) listed.add(l.trim().split(/\s/)[0]);
const texts = JSON.parse(fs.readFileSync(process.env.MPTEXT || path.join(DIR, "mptext.json"), "utf8"));
const want = JSON.parse(fs.readFileSync(file, "utf8")).filter((r) => !listed.has(r.id) && texts[r.id]).slice(0, +count * +per);
const key = requireServiceKey();
const SEL = "id,name,area_id,discipline,grade,pitches,length_m,pitch_detail,rappel_detail,rappels,descent_text";
const ok = [];
for (let i = 0; i < want.length; i += 100) {
  const chunk = want.slice(i, i + 100).map((x) => `"${x.id}"`).join(",");
  const res = await fetch(`${SUPABASE_URL}/rest/v1/routes?select=${SEL}&id=in.(${encodeURIComponent(chunk)})`, { headers: headers(key) });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
  const got = new Map((await res.json()).map((r) => [r.id, r]));
  for (const w of want.slice(i, i + 100)) {
    const row = got.get(w.id); if (!row) continue;
    // ~466 Washington rows hold a placeholder OBJECT ({ note: "... not recorded", pitches }) here, which the app reads as
    // no list. Its .length is undefined, so a bare length test dropped every one of them in rounds 1-5 without a word.
    if (!(row.pitches > (Array.isArray(row.pitch_detail) ? row.pitch_detail.length : 0))) continue; // filled since the census
    const t = texts[row.id], txtPath = path.join(DIR, `${row.id}.txt`);
    fs.writeFileSync(txtPath, ["Description", "Protection", "Location"].filter((k) => t[k]).map((k) => `${k}:\n${t[k]}`).join("\n\n"));
    fs.writeFileSync(path.join(DIR, "ctx", `${row.id}.json`), JSON.stringify({ row, source_url: t.mp ? `https://www.mountainproject.com/route/${t.mp}` : `local:${row.id}`, source_text_path: txtPath }, null, 1));
    ok.push(row.id);
  }
  await new Promise((r) => setTimeout(r, 1000));
}
let n = +from;
for (let i = 0; i < ok.length; i += +per, n++) fs.writeFileSync(new URL(`b${n}.txt`, L), ok.slice(i, i + +per).join("\n") + "\n");
console.log(`${ok.length} routes in lists b${from}..b${n - 1}`);
