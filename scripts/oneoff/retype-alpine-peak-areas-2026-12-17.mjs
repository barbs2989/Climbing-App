// Peaks filed as `crag` draw a Crag pin on an alpine route's map (owner note 2026-12-17, Merriam Peak).
// Retypes areas named as a peak whose EVERY route is alpine/mountaineering/scrambling. Rollback JSON first; one write per second.
import fs from 'fs';
import {patchRow, SUPABASE_URL, anonKey, headers, requireServiceKey} from '../lib/supabase-env.mjs';
const ids = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const dry = process.argv.includes('--dry');
const k = requireServiceKey();
const roll = [];
for (let i = 0; i < ids.length; i += 40) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/areas?id=in.(${ids.slice(i, i + 40).map(x => '"' + x + '"').join(',')})&select=id,area_type`, {headers: headers(k)});
  roll.push(...(await r.json()));
}
fs.writeFileSync(`scripts/rollback-retype-peaks-${Date.now()}.json`, JSON.stringify(roll));
const todo = roll.filter(a => a.area_type === 'crag');
console.log('to retype', todo.length, 'of', ids.length);
if (dry) process.exit(0);
let n = 0;
for (const a of todo) { await patchRow('areas', a.id, {area_type: 'peak'}); n++; await new Promise(s => setTimeout(s, 1000)); if (n % 50 === 0) console.log(n); }
console.log('done', n);
