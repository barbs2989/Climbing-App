// Moved out of ClimbMatchCore.jsx verbatim so it can load lazily, off the first-paint
// bundle. It is rendered only from App (ClimbMatch.jsx) behind React.lazy + Suspense.
import PopupFrame from "../src/components/PopupFrame.tsx";
import { knotHead } from "./accents.js";
import { FONT_DISPLAY } from "./fonts.js";
import { SOLID_FILL, BTN_SECONDARY, BTN_QUIET } from "./buttonStyles.js";
import ListPage, { ListPageEmpty } from "../src/components/ListPage.tsx";
import { tx } from "./tapWords.js";
import { useState } from "react";
import { createPortal } from "react-dom";
import { C, ME, SKILLS, SKILL_GROUPS, VOUCH_RATINGS, VOUCH_RATINGS_RETIRED, shortDate, localYmd } from "../ClimbMatchCore.jsx";
import { POP_CLOSE } from "./popupChrome.js";

/* One shared climb, whichever kind it is. */
const climbKey=c=>c?(c.kind==="log"?"log:"+c.logId:"trip:"+c.crewId+"@"+c.date):"";

/* A VOUCH RESTS ON A CLIMB THE TWO DID TOGETHER (owner 2026-12-09, migration 0640): a climb YOU logged naming this
   climber as a partner, or a crew trip you were both on whose day has passed. `climbs` is that list, newest first,
   from the database for a signed-in climber ([{kind, logId, crewId, date, routeId, areaId, place}]); the sheet lists
   it and the vouch stores the one picked, so the card can print it and the database can check it. The catalog search
   this replaced let a vouch name any climb at all. `climbs` is undefined while the list loads (`climbsLoading`) or
   when its read failed (`climbsError`) -- never read as "none". With NO shared climb a new vouch cannot be given: the
   sheet says so and offers `onLogClimb`, which opens the log form with this climber already set as the partner.
   `prefer` ({routeId, date}) is the climb the sheet was opened from, when there is one. */
export default function GiveVouch({friend,onClose,onSave,initial,climbs,climbsLoading,climbsError,onLogClimb,prefer}){
  // `initial` is the vouch you already gave this climber: the form opens on YOUR earlier answers, so editing a one-tap vouch adds to it rather than starting over.
  const [pickKey,setPickKey]=useState("");
  // The list of shared climbs, open as a page (Change), and what is typed in its search box.
  const [picking,setPicking]=useState(false);
  const [pickQ,setPickQ]=useState("");
  // EMPTY, not five stars each: a default rating is a rating the voucher never gave, published as theirs.
  const [ratings,setRatings]=useState(initial?Object.assign({},initial.ratings):{});
  const [skills,setSkills]=useState(initial?(initial.skills||[]).slice():[]);
  const [text,setText]=useState(initial?initial.text||"":"");
  const [again,setAgain]=useState(!!(initial&&initial.wouldClimbAgain));
  /* "We practiced these together" (owner 2026-11-14, after the technique research): a vouch can record a PRACTICE SESSION -- when you two drilled the ticked skills -- which is evidence of practice, never a rating of competence. Hawley 2019: experienced climbers' confidence did not predict their rescue performance. */
  /* The climber's own day, not the UTC one: on a North American evening the UTC day is already tomorrow, so the date opened on a day that had not happened (vouch audit, 2026-12-25). */const _today=localYmd();
  const [practiced,setPracticed]=useState(!!(initial&&initial.practicedOn));
  const [practicedOn,setPracticedOn]=useState(initial&&initial.practicedOn?initial.practicedOn:_today);
  // An older vouch can hold stars for a category the form no longer asks (Punctuality, Gear prep, Belay). Show those rows when editing it, so the voucher can keep, change or clear them -- otherwise they would ride along unseen on every save. Fixed at open, so clearing one does not make its row vanish mid-edit.
  const [rows]=useState(()=>VOUCH_RATINGS.concat(VOUCH_RATINGS_RETIRED.filter(r=>initial&&initial.ratings&&initial.ratings[r.k]).map(r=>Object.assign({},r,{hint:"No longer asked. Left blank, it comes off this vouch"}))));
  /* WHAT TO CALL THEM, as their profile does: the first name when they show it, else their @username. The sheet read "Vouch for Climber" for a climber who hides their real name (their `name` arrives as a placeholder), opened from a profile headed @robin_x. The first word of the name stays the fallback for a climber with neither (an example climber). */
  const fn=(friend.showName&&friend.name)?friend.name.split(" ")[0]:friend.username?"@"+friend.username:String(friend.name||"them").split(" ")[0];
  const toggle=k=>setSkills(pp=>pp.indexOf(k)>=0?pp.filter(x=>x!==k):[...pp,k]);
  // Tapping the star that is already the rating clears it, so a category can be put back to unrated.
  const rate=(k,n)=>setRatings(r=>{const o=Object.assign({},r);if(o[k]===n)delete o[k];else o[k]=n;return o;});
  const H=(t,m)=><div style={{fontFamily:FONT_DISPLAY,fontSize:18,lineHeight:1.15,fontWeight:600,color:C.text,textTransform:"uppercase",letterSpacing:0.7,margin:m||"0 0 8px"}}>{t}</div>;
  const sub={fontSize:12,color:C.textSub,lineHeight:1.45,marginBottom:12};
  /* The climb the vouch rests on: the one tapped, else the one it already rests on, else the newest. Derived, not
     stored, because the list arrives after the sheet opens. */
  /* Editing a vouch that still rests on its climb: that climb is ALWAYS in the list, first, whatever the shared list
     holds. The list can miss it (its crew was disbanded, it is past the 50 the read returns, or the list came back
     empty for another reason), and without it the pick fell to the newest climb, so saving a reworded vouch moved it
     to a different climb; with an empty list the sheet said the climb was gone, which only needsClimb says. */
  const _own=initial&&initial.climb&&!initial.needsClimb?initial.climb:null;
  const _cur=initial&&initial.climb?climbKey(initial.climb):"";
  const _all=Array.isArray(climbs)?(_own&&!climbs.some(c=>climbKey(c)===climbKey(_own))?[_own].concat(climbs):climbs):[];
  /* ONE ROW PER DAY OUT (walk 2026-12-25): a crew trip you logged came back twice, as your log and as the crew's trip, so the sheet
     asked which of two identical climbs it was. The log is kept; the trip stays when it is the one this vouch already rests on. */
  const list=_all.filter(c=>c.kind!=="trip"||climbKey(c)===_cur||!_all.some(l=>l.kind==="log"&&l.date===c.date&&(l.routeId&&c.routeId?l.routeId===c.routeId:l.place===c.place)));
  /* OPENED FROM A CLIMB (a past crew's card, the sheet after a shared climb): `prefer` is that climb, and a new vouch opens on it. It used to open on the newest climb the two share, so a vouch tapped on last month's crew was posted on last week's climb unless the climber noticed (vouch audit, 2026-12-25). */
  const _pref=prefer&&prefer.routeId!=null?(list.find(c=>c.routeId===String(prefer.routeId)&&!!prefer.date&&c.date===prefer.date)||list.find(c=>c.routeId===String(prefer.routeId))):null;
  const picked=list.find(c=>climbKey(c)===pickKey)||list.find(c=>climbKey(c)===_cur)||_pref||list[0]||null;
  const ready=Array.isArray(climbs);
  /* A shared climb as two lines: its name, then how you share it and the day. The search reads the same two lines. */
  const climbSub=c=>(c.kind==="trip"?"Crew trip":"You logged it with "+fn)+(c.date?" · "+shortDate(c.date):"");
  const climbLines=(c,on)=><><span style={{display:"block",fontSize:14,fontWeight:700,overflowWrap:"anywhere"}}>{c.place||"A climb you did together"}</span><span style={{display:"block",fontSize:12,color:on?C.text:C.textMuted,marginTop:1}}>{climbSub(c)}</span></>;
  const _q=pickQ.trim().toLowerCase();
  const shown=_q?list.filter(c=>((c.place||"")+" "+climbSub(c)+" "+(c.date||"")).toLowerCase().indexOf(_q)>=0):list;
  /* A vouch says at least one thing (the database refuses an empty one, 0640). */
  const says=again||!!text.trim()||skills.length>0||Object.keys(ratings).some(k=>Number(ratings[k])>=1);
  /* Editing a vouch whose climb is gone, with no other shared climb: the words can still be saved; it stays not shown. */
  const canPost=says&&(picked||(initial&&ready));
  const shell=body=>createPortal(<PopupFrame C={C} kind="sheet" z={9850} onClick={onClose} role="dialog" aria-label={initial?"Edit your vouch":"Vouch for a climber"} aria-modal="true"><div onClick={e=>e.stopPropagation()} style={{background:C.bg,width:"100%",maxWidth:440,borderRadius:"16px 16px 0 0",padding:16,maxHeight:"88vh",overflowY:"auto",overscrollBehavior:"contain",border:"1px solid "+C.borderHi,borderBottom:"none",boxShadow:"0 -12px 40px rgba(0,0,0,0.55)",boxSizing:"border-box"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,position:"sticky",top:-18,zIndex:2,background:C.bg,margin:"-16px -16px 8px",padding:"16px 16px 8px"}}><div style={{color:C.text,fontSize:18,fontWeight:700,...knotHead(C.brand)}}>{initial?"Edit your vouch for "+fn:"Vouch for "+fn}</div><button onClick={onClose} style={POP_CLOSE} aria-label="Close">✕</button></div>
    {body}
  </div></PopupFrame>,document.body);
  const logBtn=onLogClimb?<button onClick={onLogClimb} style={{width:"100%",padding:12,...SOLID_FILL(C),color:C.onSolid,border:"1px solid rgba(0,0,0,0.22)",boxSizing:"border-box",borderRadius:12,fontSize:16,fontWeight:700,cursor:"pointer"}}>{"Log a climb with "+fn}</button>:null;
  /* Portalled, and ABOVE a climber's profile (9800), which stays open underneath: the sheet was drawn at
     z 220, under the profile, the résumé (9900) and most overlays, so every caller had to close what it was
     opened from first. Closing the sheet now returns you to the profile you vouched from. The header STICKS,
     so the ✕ is in reach wherever the long form is scrolled to. */
  /* NO SHARED CLIMB YET, and no vouch to edit: the rule, and the next step. */
  if(!initial&&ready&&!list.length)return shell(<>
    <div style={{fontSize:16,fontWeight:700,color:C.text,lineHeight:1.4,marginBottom:8}}>{"You can vouch for "+fn+" once you’ve climbed together."}</div>
    <div style={{fontSize:13,color:C.textSub,lineHeight:1.55,marginBottom:16}}>{"A vouch rests on a climb you two share: one you logged with "+fn+" as a partner, or a crew trip you were both on. Signed-in climbers reading it see which climb, and the month. Tag "+fn+"’s ClimbMatch account under Climbed with: a typed name doesn’t count."}</div>
    {logBtn}
    <button onClick={onClose} style={{...BTN_SECONDARY(C),width:"100%",marginTop:8,boxSizing:"border-box"}}>Not now</button>
  </>);
  return shell(<>
    <div style={{fontSize:13,color:C.textSub,marginBottom:16,lineHeight:1.5}}>A vouch is a reference for someone you’ve actually climbed with, shown with the climb you did together. Say at least one thing, and only what you saw.</div>

    {H("Climb you did together")}
    {!ready?<div role="status" style={{padding:"12px 2px",color:climbsError?C.amber:C.textMuted,fontSize:13,lineHeight:1.45}}>{climbsError&&!climbsLoading?"Couldn’t load the climbs you share. Check your connection, then close this and try again.":"Loading the climbs you share…"}</div>
    :list.length?<>{/* ONE ROW, WHATEVER THE LOGBOOK HOLDS (owner note, 2026-12-25: "what if your logbook is very long. That would fill up the screen"). The sheet used to draw every shared climb here, in a small box that scrolled inside the scrolling sheet, and dropped the ones past 30 without a word. It now shows the ONE the vouch rests on (the newest, until another is picked), and Change opens the rest as a page with a search box. */}<div style={sub}>{list.length>1?"This shows on the vouch. It’s your latest climb together unless you change it.":"This shows on the vouch."}</div><div data-cm-vouch-climb style={{display:"flex",alignItems:"center",gap:12,minHeight:48,padding:"8px 12px",border:"1px solid "+C.border,borderRadius:12,marginBottom:8,boxSizing:"border-box"}}><span style={{flex:1,minWidth:0}}>{climbLines(picked,false)}</span>{list.length>1?<button type="button" onClick={()=>{setPickQ("");setPicking(true);}} aria-haspopup="dialog" aria-label={"Change the climb: "+list.length+" climbs together"} style={{...BTN_QUIET(C),flexShrink:0,padding:"0 16px"}}>Change</button>:null}</div>{list.length>1?<div style={{fontSize:12,color:C.textMuted,margin:"0 2px 8px"}}>{list.length+" climbs together"}</div>:null}
    {picking?<ListPage title="Climb you did together" zIndex={9860} onClose={()=>setPicking(false)} search={list.length>8?{value:pickQ,onChange:setPickQ,label:"Search the climbs you did together",placeholder:"Search by climb or date"}:undefined} intro={"Pick the one this vouch rests on. Newest first."}>{shown.length?<div role="radiogroup" aria-label="Climb you did together" style={{border:"1px solid "+C.border,borderRadius:12}}>{shown.map((c,ix)=>{const on=picked===c;return <button type="button" key={climbKey(c)} role="radio" aria-checked={on} onClick={()=>{setPickKey(climbKey(c));setPicking(false);}} style={{display:"flex",alignItems:"center",gap:12,width:"100%",minHeight:48,padding:"8px 12px",border:"none",borderTop:ix?"1px solid "+C.borderLight:"none",background:"transparent",color:C.text,textAlign:"left",cursor:"pointer",boxSizing:"border-box",fontFamily:"inherit"}}><span aria-hidden="true" style={{flexShrink:0,width:18,height:18,borderRadius:9,border:"2px solid "+(on?C.blue:C.field),background:on?C.blue:"transparent",boxSizing:"border-box"}}/><span style={{flex:1,minWidth:0}}>{climbLines(c,on)}</span></button>;})}</div>:<ListPageEmpty>{"No climb together matches “"+pickQ.trim()+"”."}</ListPageEmpty>}</ListPage>:null}</>
    :<div style={{padding:"12px 12px",borderRadius:12,border:"1px solid "+C.amber,background:C.surface,marginBottom:8}}><div style={{fontSize:13,fontWeight:700,color:C.text,lineHeight:1.45,marginBottom:8}}>The climb this vouch rested on no longer counts, so it isn’t showing.</div><div style={{fontSize:13,color:C.textSub,lineHeight:1.5,marginBottom:logBtn?12:0}}>{"Log a climb with "+fn+" as a partner and it can rest on that. Your words and stars are kept."}</div>{logBtn}</div>}

    {H("How were they?","22px 0 4px")}
    <div style={sub}>{tx("Tap a star to rate — tap it again to clear. Leave blank anything you didn’t see.")}</div>
    {rows.map(({k,label,hint})=>{const v=ratings[k]||0;return <div key={k} role="radiogroup" aria-label={label} style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}><div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:600,color:C.text}}>{label}</div><div style={{fontSize:11,color:v?C.amber:C.textMuted,marginTop:1,lineHeight:1.35}}>{v?(["","Poor","Fair","Good","Great","Excellent"][v]):hint}</div></div><div style={{display:"flex",gap:1,flexShrink:0}}>{[1,2,3,4,5].map(n=><button key={n} role="radio" aria-checked={v===n} aria-label={label+": "+n+" of 5"} onClick={()=>rate(k,n)} style={{background:"transparent",border:"none",padding:"2px 3px",cursor:"pointer",fontSize:24,lineHeight:1,color:n<=v?C.amber:C.textMuted}}>{n<=v?"★":"☆"}</button>)}</div></div>;})}

    {H("Skills they’re solid on","22px 0 4px")}
    <div style={sub}>Only what you’ve watched {fn} do.</div>
    {SKILL_GROUPS.map(g=><div key={g.label} style={{marginBottom:12}}><div style={{fontSize:12,fontWeight:700,color:C.label,letterSpacing:0.4,marginBottom:8,textTransform:"uppercase"}}>{g.label}</div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{g.keys.map(k=>{const on=skills.indexOf(k)>=0;return <button key={k} onClick={()=>toggle(k)} aria-pressed={on} style={{padding:"8px 12px",borderRadius:20,border:`1.5px solid ${on?C.brand:C.border}`,background:on?"transparent":C.surface,color:on?C.text:C.textSub,fontSize:13,fontWeight:600,cursor:"pointer"}}>{(on?"✓ ":"+ ")+SKILLS[k].label}</button>;})}</div></div>)}

    {skills.length?<div style={{margin:"2px 0 12px"}}><label style={{display:"flex",alignItems:"center",gap:12,cursor:"pointer",fontSize:14,fontWeight:700,color:practiced?C.green:C.text,background:practiced?C.greenBg:C.surface,border:"1px solid "+(practiced?C.green:C.border),borderRadius:12,padding:"12px 16px"}}><input type="checkbox" checked={practiced} onChange={e=>setPracticed(e.target.checked)} style={{width:20,height:20,accentColor:C.green,cursor:"pointer",flexShrink:0}}/><span>We practiced these together</span></label>{practiced?<label style={{display:"flex",alignItems:"center",gap:12,marginTop:8,fontSize:13,color:C.textSub}}><span>On</span><input type="date" max={_today} value={practicedOn} onChange={e=>setPracticedOn(e.target.value)} aria-label="Date you practiced together" style={{minHeight:40,padding:"8px 8px",borderRadius:8,border:"1px solid "+C.field,background:C.bg,color:C.text,fontSize:13,colorScheme:"dark"}}/></label>:null}<div style={sub}>A record that you drilled them together, not a rating of how good {fn} is.</div></div>:null}
    {H("A few words","18px 0 8px")}
    <textarea aria-label="A few words (optional)" value={text} onChange={e=>setText(e.target.value)} placeholder={"What was it like climbing with "+fn+"?"} style={{width:"100%",minHeight:62,padding:"12px 12px",borderRadius:8,border:`1px solid ${C.field}`,background:C.surface,color:C.text,fontSize:13,marginBottom:12,boxSizing:"border-box",resize:"vertical",fontFamily:"inherit"}}/>
    <label style={{display:"flex",alignItems:"center",gap:12,marginBottom:16,cursor:"pointer",fontSize:16,fontWeight:700,color:again?C.green:C.text,background:again?C.greenBg:C.surface,border:"1px solid "+(again?C.green:C.border),borderRadius:12,padding:"12px 16px"}}><input type="checkbox" checked={again} onChange={e=>setAgain(e.target.checked)} style={{width:20,height:20,accentColor:C.green,cursor:"pointer",flexShrink:0}}/><span>I&rsquo;d climb with {fn} again</span></label>
    {!says?<div role="status" style={{fontSize:13,color:C.textSub,lineHeight:1.45,marginBottom:12}}>Say at least one thing to post: a star, a skill, a few words, or that you’d climb with them again.</div>:null}
    <button disabled={!canPost} onClick={()=>{if(!canPost)return;onSave({_targetId:friend.id,from:ME.name,avatar:ME.avatar,climb:picked||null,route:picked?picked.place||"":"",routeId:picked&&typeof picked.routeId==="string"&&picked.routeId?picked.routeId:undefined,date:initial&&initial.date?initial.date:"Today",ratings:ratings,skills:skills,text:text||"",wouldClimbAgain:again,practicedOn:practiced&&skills.length&&/^\d{4}-\d{2}-\d{2}$/.test(practicedOn)?practicedOn:undefined});}} style={{width:"100%",padding:12,...SOLID_FILL(C),color:C.onSolid,border:"1px solid rgba(0,0,0,0.22)",boxSizing:"border-box",borderRadius:12,fontSize:16,fontWeight:700,cursor:canPost?"pointer":"not-allowed",opacity:canPost?1:0.5}}>{initial?"Save changes":"Post vouch"}</button>
  </>);
}
