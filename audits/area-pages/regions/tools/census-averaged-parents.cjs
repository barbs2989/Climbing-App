// Parents pinned at an average of the areas inside them, against (1) the page's own pin and (2) the corrected pins inside.
// Needs $CLAUDE_JOB_DIR/tmp/{areas,tree0,tree1}.json; applies the 2026-12-24 pin plan on top of the snapshot.
const fs=require("fs"),T=process.env.CLAUDE_JOB_DIR+"/tmp/";const A=JSON.parse(fs.readFileSync(T+"areas.json"));const by=new Map(A.map(a=>[a[0],a]));
const raw=new Map(A.map(a=>[a[0],[a[3],a[4]]]));
for(const p of JSON.parse(fs.readFileSync("audits/area-pages/regions/flag-fixes/plan-2026-12-24-placeholder-pins-all.json"))){const a=by.get(p.id);if("lat" in p.set){a[3]=p.set.lat;a[4]=p.set.lng;}}
for(const [i,la,lo] of [["az_tam_o_shanter",33.09729,-110.8123],["az_burn_zone_the",33.09729,-110.8123],["az_red_wall_the",33.09729,-110.8123],["wy_granite_creek_towers",44.59071,-107.55541],["wy_snafflehound_the",44.59071,-107.55541],["wy_whistlepig_the",44.59071,-107.55541]]){const a=by.get(i);a[3]=la;a[4]=lo;}
const kids=new Map();for(const a of A)if(a[2])(kids.get(a[2])||kids.set(a[2],[]).get(a[2])).push(a);
const M=new Map();for(const h of[0,1])for(const [id,name,lat,lng,k] of JSON.parse(fs.readFileSync(T+"tree"+h+".json")))M.set(String(id),{id:String(id),name,lat,lng,k});for(const m of M.values())for(const k of m.k){const c=M.get(String(k));if(c)c.p=m;}
const n=s=>s.toLowerCase().replace(/^(.*),\s*the\b/,"$1").replace(/\bthe\b/g," ").replace(/[^a-z0-9]+/g," ").trim(),km=(a,b,c,d)=>{const r=Math.PI/180;return 6371*Math.hypot((d-b)*r*Math.cos((a+c)/2*r),(c-a)*r)};
const chain=(x,p,f)=>{const o=[];let q=p(x),i=0;while(q&&i++<15){o.push(n(f(q)));q=p(q)}return o};
const nm=new Map();for(const m of M.values()){const k=n(m.name);(nm.get(k)||nm.set(k,[]).get(k)).push(m);}
const leaves=id=>{const o=[],s=[...(kids.get(id)||[])];while(s.length){const a=s.pop(),k=kids.get(a[0]);if(k)s.push(...k);else if(a[3]!=null)o.push([a[3],a[4],a[0]]);}return o};
const med=v=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)];
const out=[];let tested=0;for(const a of A){if(!kids.has(a[0])||a[3]==null)continue;const c=chain(a,x=>by.get(x[2]),x=>x[1]);const ST=c.filter(x=>!/^(united states|usa|canada|north america)$/.test(x)).pop();if(!ST)continue;if(String(a[3]).replace(/^.*\./,"").length<9)continue;tested++;
 const L=leaves(a[0]);if(!L.length)continue;const mi=[med(L.map(x=>x[0])),med(L.map(x=>x[1]))];const dl=L.map(x=>km(mi[0],mi[1],x[0],x[1])).sort((x,y)=>x-y);const r80=dl[Math.floor(dl.length*.8)];const near=Math.min(...L.map(x=>km(a[3],a[4],x[0],x[1])));const dm=km(a[3],a[4],mi[0],mi[1]);
 const st=ST;const h=(nm.get(n(a[1]))||[]).filter(m=>{const mc=chain(m,x=>x.p,x=>x.name);return m.lat!=null&&(mc.includes(st))});
 const best=h.filter(m=>m.k.length).sort((p,q)=>km(p.lat,p.lng,...mi)-km(q.lat,q.lng,...mi))[0];const inh=best&&best.p&&km(best.lat,best.lng,best.p.lat,best.p.lng)<.1;
 const dp=best?km(a[3],a[4],best.lat,best.lng):null;out.push({id:a[0],par:a[2],rc:a[5],n:L.length,lat:a[3],lng:a[4],mid:mi,r80,near,dm,mp:best&&best.id,mlat:best&&best.lat,mlng:best&&best.lng,inh,dp,pm:best?km(best.lat,best.lng,...mi):null});}
fs.writeFileSync(T+"parents.json",JSON.stringify(out));
// suspicious: sits outside the cluster it holds, or far from its page's pin
const sus=out.filter(o=>o.dm>Math.max(5,1.5*o.r80)||o.dp>10).sort((x,y)=>y.dm-x.dm);const f=x=>x==null?"-":x.toFixed(0);
console.log("averaged parents",tested,"suspects",sus.length);
for(const o of sus)console.log([o.id,"rc"+o.rc,"n"+o.n,"toMid",f(o.dm),"r80",f(o.r80),"nearest",f(o.near),"| page",o.inh?"INHERITED":"","toPin",f(o.dp),"toMid",f(o.pm)].join(" "));
// CLEARLY WRONG: outside its own contents, while the page's own pin (or, with none, the contents' middle) sits inside them.
const mv=[],mid=[],hold=[];for(const o of out){const lim=Math.max(5,1.5*o.r80);if(o.dm<=lim)continue;
 if(o.mp&&!o.inh&&o.dp>5&&o.pm<=Math.max(3,1.2*o.r80))mv.push(o);else if(o.n>=3&&o.r80<=6&&o.near>3&&(!o.mp||o.inh||o.pm>Math.max(3,1.2*o.r80)))mid.push(o);else hold.push(o);}
fs.writeFileSync(T+"pmoves.json",JSON.stringify({mv,mid,hold}));const l=o=>`${o.id} rc${o.rc} n${o.n} dm${f(o.dm)} r80 ${f(o.r80)} near${f(o.near)} dp${f(o.dp)} pm${f(o.pm)}${o.inh?" INH":""}`;
console.log("## MOVE to page pin",mv.length);mv.forEach(o=>console.log(l(o)));console.log("## NO USABLE PAGE PIN, tight contents",mid.length);mid.forEach(o=>console.log(l(o)));console.log("## HOLD",hold.length);hold.forEach(o=>console.log(l(o)));
