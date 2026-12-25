// Areas pinned far from where their own page puts them (candidates to READ). Same inputs as census-averaged-parents.cjs.
const fs=require("fs"),T=process.env.CLAUDE_JOB_DIR+"/tmp/",F="audits/area-pages/regions/flag-fixes/";const A=JSON.parse(fs.readFileSync(T+"areas.json")),by=new Map(A.map(a=>[a[0],a]));
for(const f of["plan-2026-12-24-placeholder-pins-all.json","plan-2026-12-24-parent-pins.json"])for(const p of JSON.parse(fs.readFileSync(F+f)))if("lat" in p.set){const a=by.get(p.id);a[3]=p.set.lat;a[4]=p.set.lng;}
const parents=new Set(A.map(a=>a[2])),kids=new Map();for(const a of A)if(a[3]!=null)(kids.get(a[2])||kids.set(a[2],[]).get(a[2])).push(a);
const km=(a,b,c,d)=>{const r=Math.PI/180;return 6371*Math.hypot((d-b)*r*Math.cos((a+c)/2*r),(c-a)*r)},med=v=>v.sort((a,b)=>a-b)[v.length>>1];const o=[];
for(const [p,L] of kids){if(L.length<4)continue;const m=[med(L.map(x=>x[3])),med(L.map(x=>x[4]))];const d=L.map(x=>km(...m,x[3],x[4])).sort((a,b)=>a-b);const r=d[Math.floor(d.length*.6)];if(r>5)continue;for(const x of L){const k=km(...m,x[3],x[4]);if(k>50&&!parents.has(x[0]))o.push([Math.round(k),x[0],x[5],p]);}}
o.sort((a,b)=>b[0]-a[0]);console.log("areas >50 km from tightly grouped siblings:",o.length,"| >500 km:",o.filter(x=>x[0]>500).length,"| climbs in them:",o.reduce((s,x)=>s+x[2],0));console.log(o.slice(0,12).map(x=>x.join(" ")).join("\n"));
