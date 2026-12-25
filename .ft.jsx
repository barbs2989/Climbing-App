import React from "react";
import {createRoot} from "react-dom/client";
import {QueryClient,QueryClientProvider} from "@tanstack/react-query";
import PS from "/Users/nathanbarber/dev/Climbing-App/.claude/worktrees/cleanup-group1/lib/PartnerSearch.jsx";
import SC from "/Users/nathanbarber/dev/Climbing-App/.claude/worktrees/cleanup-group1/lib/StartCrewSheet.jsx";
import CC from "/Users/nathanbarber/dev/Climbing-App/.claude/worktrees/cleanup-group1/lib/CrewCard.jsx";
import {partySizeHint} from "/Users/nathanbarber/dev/Climbing-App/.claude/worktrees/cleanup-group1/lib/partySize.js";
import * as core from "/Users/nathanbarber/dev/Climbing-App/.claude/worktrees/cleanup-group1/ClimbMatchCore.jsx";
const U="00000000-0000-4000-8000-00000000000";
Object.values(core).forEach(()=>{});core.__set_DB_UID(U+"0");
const errs=[];window.addEventListener("error",e=>errs.push(e.message));
const mk=(n,name,d)=>({id:U+n,name,show_name:true,disciplines:d,availability:["weekends"],listed_area_ids:["ar"],listed_area_names:["Index"],listed_disciplines:d,resume_public:true});
const people=[mk(1,"Ana A",["trad","ice"]),mk(2,"Ben B",["trad"]),mk(3,"Cy C",["trad"])];
const SK={[U+1]:["Trad lead","anchors","Crevasse rescue"],[U+2]:["tradlead"],[U+3]:null};
let skillMode="ok";const J=(x,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{"content-type":"application/json"}});
window.fetch=async(u)=>{const s=decodeURIComponent(String(u.url||u));if(/rpc\/partners_in_area/.test(s))return J(people);if(/profiles\?select=id,skills/.test(s)){if(skillMode==="bad")return J({message:"no"},403);if(skillMode==="hang")return new Promise(()=>{});return J(people.map(p=>({id:p.id,skills:SK[p.id]})));}return J([]);};
const qc=()=>new QueryClient({defaultOptions:{queries:{retry:false}}});
const noop=()=>{};
let root;const mount=(el)=>{if(root)root.unmount();const h=document.getElementById("r");h.innerHTML="";root=createRoot(h);root.render(<QueryClientProvider client={qc()}>{el}</QueryClientProvider>);};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const R=document.getElementById("r");
const btn=t=>[...document.querySelectorAll("button")].find(b=>b.textContent.trim()===t||b.textContent.trim().startsWith(t));
const names=()=>["Ana A","Ben B","Cy C"].filter(n=>R.textContent.includes(n)).join("|");
const grp=()=>{const g=document.querySelector("[data-skill-filter]");return g?g.textContent:"NONE";};
const pick=async v=>{const s=document.querySelector('select[aria-label="Filter by discipline"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(s,v);s.dispatchEvent(new Event("change",{bubbles:true}));await wait(500);};
const click=async t=>{const g=document.querySelector("[data-skill-filter]");const b=[...g.querySelectorAll("button")].find(x=>x.textContent===t);b.click();await wait(300);};
const out=[];const log=(k,v)=>out.push(k+": "+v);
const find=<PS place={{mode:"area",area:{id:"ar",name:"Index",areaType:"crag"}}} myAreas={[]} crews={[]} savedAreaIds={[]} friendIds={[]} objDates={{}} blocked={[]} friendState={()=>"none"} routeById={()=>null} notify={noop} onViewProfile={noop} onConnect={noop} onListMe={noop}/>;
(async()=>{try{
 const h=()=>{const e=document.querySelector("[data-party-size]");return e?e.textContent:"(none)";};
 if(location.hash!=="#crew"){
 mount(find);await wait(1500);log("start",names());
 btn("Filters").click();await wait(300);log("any disc",grp());
 await pick("trad");log("trad",grp()+" -> "+names());
 await click("Building anchors");log("+anchors",names()+" / "+btn("Hide filters").textContent);
 await window.snap("filter");log("Ana card order",[...document.querySelectorAll("[data-discipline-skills] span")].map(s=>s.textContent).join(","));
 await click("Trad lead");log("+trad lead",names());
 await click("Crack climbing");log("+crack (none)",names()+" note="+/No climbers here list all of these skills/.test(R.textContent));
 await click("Crack climbing");await click("Building anchors");log("only trad lead",names());
 await pick("ice");log("switch to ice",grp()+" -> "+names());
 await click("Ice lead");log("ice lead",names()+" note="+/No climbers here list this skill/.test(R.textContent));
 btn("Clear filters").click();await wait(400);log("cleared",names()+" "+grp());
 skillMode="bad";mount(find);await wait(1000);btn("Filters").click();await wait(200);await pick("trad");await wait(500);await click("Trad lead");log("failed read",names()+" note="+/Couldn’t check skills right now/.test(R.textContent));
 skillMode="hang";mount(find);await wait(1000);btn("Filters").click();await wait(200);await pick("trad");await click("Trad lead");log("loading",names()+" note="+/Checking skills/.test(R.textContent));
 mount(<SC payload={{area:{id:"ar",name:"Index",areaType:"crag",disciplines:["trad"]}}} uid="x" onClose={noop} onStart={noop} notify={noop}/>);await wait(500);
 for(const d of ["Trad","Sport","Bouldering","Aid"]){const b=[...document.querySelectorAll('[aria-label="Session type"] button')].find(x=>x.textContent===d);b.click();await wait(150);log("session "+d,h());if(d==="Sport")await window.snap("session");}}
 const crew=(cap,mine)=>({id:"c",_dbId:"c",routeId:"rt",organizerId:mine?0:U+1,members:[{climberId:U+1,status:"confirmed"}],dates:[],dayAcks:{},cap});
 for(const [d,g,cap,mine] of [["mountaineering","yes",2,1],["mountaineering","yes",4,1],["ice","no",3,1],["alpine","no",3,1],["scrambling","no",4,1],["mountaineering","yes",2,0]]){const rt={id:"rt",name:"R",discipline:d,glacierTravel:g,hazards:[],waypoints:[],mountainId:"m",overview:"x"};
  mount(<CC meOrganizer={!!mine} meRisk={null} openSheet="crew" crew={crew(cap,mine)} routeById={()=>rt} connections={[]} joinReqs={[]} blocked={[]} logged={{}} onUpdateCrew={noop} onSheetTaken={noop}/>);await wait(500);if(g==="yes"&&cap===2&&mine)await window.snap("crew");log("crew "+[d,g,cap,mine?"organizer":"member"],h()+" / sizebox="+/Crew size/.test(document.body.textContent));}
 for(const a of [["mountaineering","likely",2],["sport","likely",2],["hiking","yes",0],[null,null,0]])log("hint "+a,partySizeHint(a[0],{glacier:a[1],size:a[2]}));
}catch(e){log("THREW",e.stack);}
 log("errors",JSON.stringify(errs));const p=document.createElement("pre");p.id="out";p.textContent=out.join("\n");document.body.append(p);window.__out=out.join("\n");
})();
