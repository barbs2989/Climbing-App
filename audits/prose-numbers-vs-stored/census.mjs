import fs from "fs"; import zlib from "zlib";
const ix=JSON.parse(fs.readFileSync((process.env.SNAP || "snap") + "/index.json","utf8"));
const W={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
const num=s=>W[s.toLowerCase()]??+s.replace(/,/g,"");
const out={pitches:[],gain:[],high:[],total:[]};const den={pitches:0,gain:0,high:0,total:0};
const COLS=["overview","description","beta","approach","descent_text"];
for(const v of Object.values(ix.states))for(const p of v.parts){const j=JSON.parse(zlib.gunzipSync(fs.readFileSync((process.env.SNAP || "snap") + "/"+p.file)));
 for(const r of j.routes){
  const texts=COLS.map(k=>[k,typeof r[k]==="string"?r[k]:(k==="approach"&&r[k]&&typeof r[k]==="object"?JSON.stringify(r[k]):"")]).filter(x=>x[1]);
  if(!texts.length)continue;
  // pitches: only overview/description/beta
  if(r.pitches>0){let seen=false;for(const [k,t] of texts){if(k==="approach"||k==="descent_text")continue;
    const re=/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?:\s*(?:-|to|or|–)\s*(\d{1,2}))?[\s-]+(?:long\s+|short\s+|full\s+|roped\s+)?pitch(?:es)?\b/gi;let m;const vals=[];
    while((m=re.exec(t))){const ctx=t.slice(Math.max(0,m.index-40),m.index+m[0].length+40);if(/first|last|final|next|top|upper|lower|another|more|after|additional|of the|rappel|simul|link|variation|in \d|then/i.test(ctx.slice(0,40)+" "+ctx.slice(40+m[0].length)))continue;vals.push([num(m[1]),m[2]?+m[2]:null,ctx])}
    if(vals.length){seen=true;const ok=vals.some(([a,b])=>a===r.pitches||(b&&r.pitches>=a&&r.pitches<=b));if(!ok&&vals.length===1)out.pitches.push({id:r.id,col:k,stored:r.pitches,said:vals[0][0],ctx:vals[0][2]})}}
   if(seen)den.pitches++}
  if(r.gain_ft>0){let seen=false;for(const [k,t] of texts){const re=/\b(\d{1,2},?\d{3})\s*(?:ft|feet|')\s*(?:of\s+)?(?:elevation\s+|vertical\s+|total\s+)*gain\b/gi;let m;const vals=[];while((m=re.exec(t)))vals.push([num(m[1]),t.slice(Math.max(0,m.index-60),m.index+m[0].length+40)]);
    if(vals.length){seen=true;const best=Math.min(...vals.map(([a])=>Math.abs(a-r.gain_ft)/r.gain_ft));if(best>0.15)out.gain.push({id:r.id,col:k,stored:r.gain_ft,said:vals.map(v=>v[0]).join("/"),ctx:vals[0][1]})}}
   if(seen)den.gain++}
  if(r.timing&&r.timing.totalHrs>0){let seen=false;for(const [k,t] of texts){const re=/\b(\d{1,2})(?:\s*(?:-|to|–)\s*(\d{1,2}))?\s*(?:hours?|hrs?)\s*(?:car[- ]to[- ]car|round[- ]trip|c2c|total)\b/gi;let m;while((m=re.exec(t))){seen=true;const a=+m[1],b=m[2]?+m[2]:a,T=r.timing.totalHrs;if(T<a*0.75||T>b*1.25)out.total.push({id:r.id,col:k,stored:T,said:m[0],ctx:t.slice(Math.max(0,m.index-60),m.index+m[0].length+30)})}}
   if(seen)den.total++}
 }}
console.log("denominators",den);for(const k of Object.keys(out))console.log(k,out[k].length);
fs.writeFileSync((process.env.OUT || "prose-num.json"),JSON.stringify(out,null,1));
for(const k of Object.keys(out))for(const x of out[k].slice(0,8))console.log(k,x.id,x.col,"stored",x.stored,"said",x.said,"|",x.ctx.replace(/\s+/g," "));
