// Parents whose pin is the average of the areas inside it, against the page's own pin. Needs $CLAUDE_JOB_DIR/tmp/{areas,tree0,tree1}.json
const fs=require("fs"),T=process.env.CLAUDE_JOB_DIR+"/tmp/";const A=JSON.parse(fs.readFileSync(T+"areas.json"));const by=new Map(A.map(a=>[a[0],a])),kid=new Set(A.map(a=>a[2]));
const M=new Map();for(const h of[0,1])for(const [id,name,lat,lng,k] of JSON.parse(fs.readFileSync(T+"tree"+h+".json")))M.set(String(id),{name,lat,lng,k});for(const m of M.values())for(const k of m.k){const c=M.get(String(k));if(c)c.p=m;}
const n=s=>s.toLowerCase().replace(/^(.*),\s*the\b/,"$1").replace(/\bthe\b/g," ").replace(/[^a-z0-9]+/g," ").trim(),km=(a,b,c,d)=>{const r=Math.PI/180;return 6371*Math.hypot((d-b)*r*Math.cos(a*r),(c-a)*r)};
const chain=(x,p,f)=>{const o=[];let q=p(x),i=0;while(q&&i++<15){o.push(n(f(q)));q=p(q)}return o};
const nm=new Map();for(const m of M.values()){const k=n(m.name);(nm.get(k)||nm.set(k,[]).get(k)).push(m);}
let tested=0;const bad=[];for(const a of A){if(!kid.has(a[0])||a[3]==null||String(a[3]).replace(/^.*\./,"").length<9)continue;const c=chain(a,x=>by.get(x[2]),x=>x[1]);if(c.length<2)continue;
 const h=(nm.get(n(a[1]))||[]).filter(m=>{const mc=chain(m,x=>x.p,x=>x.name);return m.lat!=null&&mc[0]===c[0]&&mc.includes(c[c.length-2]);});if(h.length!==1)continue;tested++;const m=h[0];if(m.p.lat!=null&&km(m.lat,m.lng,m.p.lat,m.p.lng)<.1)continue;const d=km(a[3],a[4],m.lat,m.lng);if(d>10)bad.push([+d.toFixed(0),a[0],a[5]]);}
bad.sort((x,y)=>y[0]-x[0]);console.log("averaged parents matched",tested,"| off by >10km",bad.length,"| >25km",bad.filter(b=>b[0]>25).length,"| >50km",bad.filter(b=>b[0]>50).length);console.log(bad.slice(0,45).map(b=>b.join(" ")).join("\n"));
