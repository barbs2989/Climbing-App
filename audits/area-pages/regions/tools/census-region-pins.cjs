const fs=require("fs"),T=process.env.CLAUDE_JOB_DIR+"/tmp/",F="audits/area-pages/regions/flag-fixes/";
const A=JSON.parse(fs.readFileSync(T+"areas.json")),by=new Map(A.map(a=>[a[0],a]));const done=new Set();
for(const f of["plan-2026-12-24-placeholder-pins-all.json","plan-2026-12-24-parent-pins.json"])for(const p of JSON.parse(fs.readFileSync(F+f))){done.add(p.id);if("lat" in p.set){const a=by.get(p.id);a[3]=p.set.lat;a[4]=p.set.lng}}
const cls=new Set(Object.keys(JSON.parse(fs.readFileSync(T+"class.json"))));const cj=JSON.parse(fs.readFileSync(T+"class.json"));const reviewed=new Set((Array.isArray(cj)?cj:Object.values(cj)).map(x=>x&&(x.id||(Array.isArray(x)&&x[0]))).filter(Boolean));for(const c of cls)reviewed.add(c);
const N=new Map();for(const f of["tree0.json","tree1.json"])for(const n of JSON.parse(fs.readFileSync(T+f)))N.set(n[0],n);
const km=(a,b,c,d)=>{const r=Math.PI/180;return 6371*Math.hypot((d-b)*r*Math.cos((a+c)/2*r),(c-a)*r)};
const par=new Map();for(const n of N.values())for(const c of n[4]||[])par.set(c,n[0]);
const wide=[];for(const n of N.values()){if(n[2]==null)continue;let sz=0;for(const c of n[4]||[]){const q=N.get(c);if((q&&q[4]||[]).length)sz++}let d=0,i=n[0];while(par.get(i)){d++;i=par.get(i)}if(d<=2||sz>=3)wide.push([n,d]);}
const g=new Map();for(const [n,d] of wide){for(const dx of[-1,0,1])for(const dy of[-1,0,1]){const k=(Math.round(n[2]*1000)+dx)+"_"+(Math.round(n[3]*1000)+dy);(g.get(k)||g.set(k,[]).get(k)).push([n,d])}}
const parents=new Set(A.map(a=>a[2]));const hit=[];const st=["Alaska"];
for(const a of A){if(a[3]==null||parents.has(a[0])||done.has(a[0]))continue;const c=(g.get(Math.round(a[3]*1000)+"_"+Math.round(a[4]*1000))||[]).filter(([n,d])=>d<=1&&km(a[3],a[4],n[2],n[3])<.05);if(c.length)hit.push([a[0],a[5],reviewed.has(a[0]),c[0][0][1],c[0][1],a[2]])}
console.log("inner areas on a state or top-region pin, not changed so far:",hit.length,"| reviewed already:",hit.filter(h=>h[2]).length,"| climbs:",hit.reduce((s,h)=>s+h[1],0));
const u=hit.filter(h=>!h[2]);const m={};for(const h of u)(m[h[3]+" d"+h[4]]=m[h[3]+" d"+h[4]]||[]).push(h[0]+":"+h[1]);for(const [k,v] of Object.entries(m).sort((a,b)=>b[1].length-a[1].length))console.log(k,v.length,v.slice(0,5).join(" "));
const desc=i=>{const o=[],q=[i];while(q.length){const n=N.get(q.pop());if(!n)continue;if(n[2]!=null)o.push(n);for(const c of n[4]||[])q.push(c)}return o};const nm=new Map();for(const [n,d] of wide)if(d<=1&&!nm.has(n[1]))nm.set(n[1],n);
let tot=0,cl=0;const rows=[];for(const [k,v] of Object.entries(m)){const n=nm.get(k.replace(/ d\d$/,""));if(!n)continue;const D=desc(n[0]).map(x=>km(n[2],n[3],x[2],x[3])).filter(x=>x>.2).sort((a,b)=>a-b);if(D.length&&D[D.length>>1]>10){tot+=v.length;cl+=v.reduce((s,x)=>s+ +x.split(":")[1],0);rows.push(k+" "+v.length)}}
console.log("\nWIDE regions only:",tot,"areas",cl,"climbs |",rows.join("; "));
