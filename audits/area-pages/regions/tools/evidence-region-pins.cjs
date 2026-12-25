const fs=require("fs"),T=process.env.CLAUDE_JOB_DIR+"/tmp/",F="audits/area-pages/regions/flag-fixes/",H=process.env.HOME+"/dev/mp-data/_mp/_text/";
const A=JSON.parse(fs.readFileSync(T+"areas.json")),by=new Map(A.map(a=>[a[0],a]));const done=new Set();
for(const f of["placeholder-pins-all","parent-pins","far-pins","far-pins-parents"])for(const p of JSON.parse(fs.readFileSync(F+"plan-2026-12-24-"+f+".json"))){done.add(p.id);if("lat" in p.set){const a=by.get(p.id);a[3]=p.set.lat;a[4]=p.set.lng}}
const cj=JSON.parse(fs.readFileSync(T+"class.json"));const rev=new Set((Array.isArray(cj)?cj:Object.values(cj)).map(x=>x&&(x.id||(Array.isArray(x)&&x[0]))).filter(Boolean));for(const c of Object.keys(cj))rev.add(c);
const N=new Map();for(const f of["tree0.json","tree1.json"])for(const n of JSON.parse(fs.readFileSync(T+f)))N.set(n[0],n);
const km=(a,b,c,d)=>{const r=Math.PI/180;return 6371*Math.hypot((d-b)*r*Math.cos((a+c)/2*r),(c-a)*r)};
const par=new Map();for(const n of N.values())for(const c of n[4]||[])par.set(c,n[0]);
const dep=i=>{let d=0;while(par.get(i)){d++;i=par.get(i)}return d};
const top=[];for(const n of N.values())if(n[2]!=null&&dep(n[0])<=1)top.push(n);
const desc=i=>{const o=[],q=[i];while(q.length){const n=N.get(q.pop());if(!n)continue;if(n[2]!=null)o.push(n);for(const c of n[4]||[])q.push(c)}return o};
const wideC=new Map();const wide=n=>{if(!wideC.has(n[0])){const D=desc(n[0]).map(x=>km(n[2],n[3],x[2],x[3])).filter(x=>x>.2).sort((a,b)=>a-b);wideC.set(n[0],D.length>0&&D[D.length>>1]>10)}return wideC.get(n[0])};
const nz=s=>String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/&/g," and ").replace(/\bthe\b/g," ").replace(/[^a-z0-9]+/g,"");
const bn=new Map();for(const n of N.values()){const k=nz(n[1]);(bn.get(k)||bn.set(k,[]).get(k)).push(n)}
const chain=i=>{const c=[];let p=par.get(i);while(p&&N.get(p)){c.push(N.get(p));p=par.get(p)}return c};
const parents=new Set(A.map(a=>a[2])),kids=new Map();for(const a of A)(kids.get(a[2])||kids.set(a[2],[]).get(a[2])).push(a);
const out=[];
for(const a of A){if(a[3]==null||parents.has(a[0])||done.has(a[0])||rev.has(a[0]))continue;const w=top.find(n=>Math.abs(n[2]-a[3])<.001&&Math.abs(n[3]-a[4])<.001&&km(a[3],a[4],n[2],n[3])<.05&&wide(n));if(!w)continue;
 const anc=[];let p=by.get(a[2]);while(p&&anc.length<12){anc.push(p);p=by.get(p[2])}const an=anc.map(q=>nz(q[1]));
 const c=(bn.get(nz(a[1]))||[]).map(m=>{const ch=chain(m[0]),cn=ch.map(q=>nz(q[1]));return{m,ch,s:an.filter(q=>q&&cn.includes(q)).length+(cn[0]===an[0]?2:0)}}).filter(q=>q.s>0).sort((x,y)=>y.s-x.s);
 const b=c[0];const r={id:a[0],name:a[1],rc:a[5],lat:a[3],lng:a[4],wide:w[1],par:anc[0]&&anc[0].slice(0,5),anc:anc.map(q=>q[1])};
 const off=n=>n[2]!=null&&km(n[2],n[3],w[2],w[3])>.2;
 if(b){r.page=b.m[0];r.tie=!!(c[1]&&c[1].s===b.s);r.pin=[b.m[2],b.m[3]];r.pageOwn=off(b.m);const g=b.ch.find(off);const direct=b.ch[0];r.group=g&&{id:g[0],name:g[1],lat:g[2],lng:g[3],step:b.ch.indexOf(g)};r.chain=b.ch.map(q=>q[1]);
  r.sibs=(direct[4]||[]).map(i=>N.get(i)).filter(s=>s&&s[0]!==b.m[0]&&off(s)).slice(0,6).map(s=>[s[1],s[2],s[3]]);
  const f=H+b.m[0]+".json";r.text=fs.existsSync(f)?JSON.parse(fs.readFileSync(f)):null;const pf=H+direct[0]+".json";r.ptext=fs.existsSync(pf)?JSON.parse(fs.readFileSync(pf)):null}
 r.oursibs=(kids.get(a[2])||[]).filter(s=>s[0]!==a[0]&&s[3]!=null&&km(s[3],s[4],w[2],w[3])>.2).slice(0,6).map(s=>[s[0],s[3],s[4]]);
 out.push(r)}
fs.writeFileSync(T+"reg.json",JSON.stringify(out,null,1));
const k={};for(const r of out){const t=!r.page?"no page":r.tie?"tie":r.pageOwn?"page has own pin":r.group&&r.group.step===0?"direct group has pin":r.group?"higher group pin":"nothing above";(k[t]=k[t]||[]).push(r)}
console.log(out.length);for(const [t,v] of Object.entries(k))console.log(t,v.length,v.reduce((s,x)=>s+x.rc,0));
const pp={};for(const r of out)pp[r.par[0]+" < "+r.wide]=(pp[r.par[0]+" < "+r.wide]||0)+1;console.log(Object.entries(pp).sort((a,b)=>b[1]-a[1]).map(x=>x.join(" ")).slice(0,25).join("\n"));
