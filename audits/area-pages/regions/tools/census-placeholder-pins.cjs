const z=require("zlib"),fs=require("fs"),S="audits/area-pages/regions/tools/snap/";const idx=JSON.parse(fs.readFileSync(S+"index.json"));const A=[];
for(const s of Object.values(idx.states))for(const p of s.parts){const j=JSON.parse(z.gunzipSync(fs.readFileSync(S+p.file)));A.push(...(j.areas||[]));}
const g={};for(const a of A)if(a.lat!=null){const k=a.lat+","+a.lng;(g[k]=g[k]||[]).push(a);}
for(const k of["33.4314,-112.0715","33.7609,-86.8799","43.0046,-107.842"])console.log("##",k,(g[k]||[]).length,(g[k]||[]).map(a=>a.name+"{"+a.path.split(".").slice(-2,-1)+"}"+a.route_count).join("; ").slice(0,1800));
// same exact point, spread over several different parents = placeholder
const o=Object.entries(g).map(([k,v])=>[k,v.length,new Set(v.map(a=>a.path.split(".").slice(1,4).join("."))).size,v[0].region]).filter(x=>x[2]>=4).sort((a,b)=>b[1]-a[1]);
console.log("placeholder-like points",o.length,"areas",o.reduce((s,x)=>s+x[1],0));console.log(o.slice(0,50).map(x=>x.join(" ")).join("\n"));
