// Build per-AREA research packets from census.json (read-only, no DB).
import fs from "node:fs";
const [,, censusPath, outDir] = process.argv;
const {rows,areas}=JSON.parse(fs.readFileSync(censusPath));
const A=new Map(areas.map(a=>[a.id,a]));
const D="research-data/trad-alpine-2026-11-11/";
const decided=new Set();
for(const n of ["decisions.json","pass2-decisions.json"])for(const d of JSON.parse(fs.readFileSync(D+n)))decided.add(d.id);
const sig=r=>/glacier|crampon|ice axe|\baxe\b|snow|couloir|crevasse|bivy|bivouac|ice screw|picket/i.test(JSON.stringify([r.gear,r.rack,r.descent_text,r.approach,r.rappels]))||r.ice_grade||(r.disciplines||[]).some(d=>["ice","mixed","mountaineering","scrambling"].includes(d));
const path=a=>{const o=[];let x=a,g=0;while(x&&g++<8){o.push(x.name);x=A.get(x.parent_id)}return o.join(" < ")};
const nameRe=/\b(peak|mount|mt\.?|spire|spires|tower|towers|needle|needles|pinnacle|horn|couloir|glacier|ridge|buttress|face|summit|dome|cirque|basin|lake|mountain)\b/i;
const by={};
const add=(r,why)=>{if(decided.has(r.id))return;const e=(by[r.area_id]??={routes:{},why:new Set()});e.routes[r.id]=r;e.why.add(why)};
const all=[...rows.alpine,...rows.trad];
const areaAlp={};for(const r of rows.alpine)(areaAlp[r.area_id]??=[]).push(r);
for(const [aid,v] of Object.entries(areaAlp)){const a=A.get(aid);if(a?.area_type==="peak")continue;
  const strong=v.some(r=>sig(r)||(r.pitches||0)>=3);
  const mixed=rows.trad.some(r=>r.area_id===aid);
  if(!strong||mixed)for(const r of v)add(r,strong?"alpine-in-mixed-area":"alpine-no-mountain-signal");}
const tradByArea={};for(const r of rows.trad)(tradByArea[r.area_id]??=[]).push(r);
for(const r of rows.trad){const a=A.get(r.area_id);if(a?.area_type==="peak")continue;
  if((r.disciplines||[]).includes("alpine"))add(r,"trad-lists-alpine");
  else if(areaAlp[r.area_id])add(r,"trad-beside-alpine");
  else if(nameRe.test(a?.name||"")&&(r.pitches||0)>=6)add(r,"trad-6p-mountain-named");}
const out=Object.entries(by).map(([aid,e])=>{const a=A.get(aid);const rs=Object.values(e.routes);
  return {area_id:aid,area:a.name,area_type:a.area_type,path:path(a),elevation_ft:a.elevation_ft,approach_min:a.approach_min,area_approach:(a.approach||"").slice(0,200),why:[...e.why],
   routes:rs.sort((x,y)=>(x.name>y.name?1:-1)).map(r=>({id:r.id,name:r.name,disc:r.discipline,list:r.disciplines,grade:r.grade,pitches:r.pitches,length_m:r.length_m,gain_ft:r.gain_ft,high_pt_ft:r.high_point_ft,approach:(r.approach||"").slice(0,160),descent:(r.descent_text||"").slice(0,120)}))}});
out.sort((x,y)=>x.path>y.path?1:-1);
fs.mkdirSync(outDir,{recursive:true});
const n=out.length;let routes=out.reduce((s,a)=>s+a.routes.length,0);
console.log("areas",n,"routes",routes);
const c={};for(const a of out)for(const w of a.why)c[w]=(c[w]||0)+1;console.log(c);
fs.writeFileSync(outDir+"/all-areas.json",JSON.stringify(out));
