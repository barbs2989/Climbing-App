// Climb-level parking pins judged against MP (2026-12-17). Drops a Trailhead waypoint that MP's text contradicts
// (Megadike North: MP parks ~1.1 mi past the Middle Point Ridge trailhead; East Face: "Black Systems Solar - Start"
// is a route start, not a lot). Guarded on the old waypoints, paced 2 s, rollback JSON first, re-read to reconcile.
import fs from 'fs';
import { requireServiceKey, selectAll, patchRow } from '../../lib/supabase-env.mjs';
const k=requireServiceKey();
const plan=[['wa_megadike_north','Middle Point Ridge Trailhead'],['wa_east_face','Black Systems Solar - Start']];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const targets=[];
for(const [area,nm] of plan){
  const rows=await selectAll('routes','id,area_id,waypoints',`area_id=eq.${area}`,{key:k,pageSize:100});
  for(const r of rows){const w=Array.isArray(r.waypoints)?r.waypoints:[]; if(w.some(x=>x.type==='Trailhead'&&x.name===nm)) targets.push({id:r.id,old:w,next:w.filter(x=>!(x.type==='Trailhead'&&x.name===nm))});}
}
fs.writeFileSync(`scripts/rollback-crag-parking-route-pins-${Date.now()}.json`,JSON.stringify(targets.map(t=>({id:t.id,waypoints:t.old}))));
console.log(targets.length,'routes');
if(process.argv[2]!=='--apply') process.exit(0);
for(const t of targets){ await patchRow('routes',t.id,{waypoints:t.next.length?t.next:null},{filter:'waypoints=not.is.null'}); await sleep(2000); }
for(const t of targets){ const [r]=await selectAll('routes','id,waypoints',`id=eq.${t.id}`,{key:k,pageSize:5}); const ok=JSON.stringify(r.waypoints)===JSON.stringify(t.next.length?t.next:null); if(!ok) console.log('DRIFT',t.id); }
console.log('reconciled');
