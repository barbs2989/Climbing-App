import path from "path";import fs from "fs";
const {SUPABASE_URL,headers,requireServiceKey,patchRow}=await import(path.resolve("scripts/lib/supabase-env.mjs"));const h=headers(requireServiceKey());
const J=[["az_tam_o_shanter",33.4314,-112.0715,33.09729,-110.8123],["az_burn_zone_the",33.4314,-112.0715,33.09729,-110.8123],["az_red_wall_the",33.4314,-112.0715,33.09729,-110.8123],
["al_bankhead_forest_thompson_creek_trail",33.7609,-86.8799,34.32689,-87.46018],["al_journey_area_the",33.7609,-86.8799,34.32689,-87.46018],["al_will_robinson_area",33.7609,-86.8799,34.32971,-87.46598],
["wy_granite_creek_towers",43.0046,-107.842,44.59071,-107.55541],["wy_snafflehound_the",43.0046,-107.842,44.59071,-107.55541],["wy_whistlepig_the",43.0046,-107.842,44.59071,-107.55541]];
const get=async()=>Object.fromEntries((await(await fetch(`${SUPABASE_URL}/rest/v1/areas?select=*&id=in.(${J.map(j=>j[0])})`,{headers:h})).json()).map(x=>[x.id,x]));
const b=await get();const f="audits/area-pages/regions/flag-fixes/before-2026-12-24-placeholder-pins.json";
const pick=x=>Object.fromEntries(Object.entries(x).filter(([k])=>/^(id|name|parent_id|lat|lng|parking_.*|elevation_ft)$/.test(k)));
fs.writeFileSync(f,JSON.stringify(Object.values(b).map(pick),null,1)+"\n");
const near=(a,c)=>Math.abs(a-c)<1e-4;
for(const [id,ol,og,nl,ng] of J){const x=b[id];if(!x||!near(x.lat,ol)||!near(x.lng,og)){console.log("SKIP",id,x&&[x.lat,x.lng]);continue}
 if(x.parking_lat!=null)console.log("note parking",id,x.parking_lat,x.parking_lng);await patchRow("areas",id,{lat:nl,lng:ng});}
const a=await get();let ok=0;for(const [id,,,nl,ng] of J)near(a[id].lat,nl)&&near(a[id].lng,ng)?ok++:console.log("DIFF",id,a[id].lat,a[id].lng);
console.log("verified",ok,"of",J.length);
for(const p of [...new Set(Object.values(a).map(x=>x.parent_id))])if(!a[p])console.log("parent",p);
