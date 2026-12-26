import { ME, C } from "../../ClimbMatchCore.jsx";
import CardHead from "./CardHead.tsx";
import Bar from "./Bar.tsx";
import Chevron from "./Chevron.tsx";
import { useState } from "react";

/* ProvenancePanel (the DATA CONFIDENCE box) was removed with its only call site: it and
   DATA QUALITY both answered "how complete is this route's data" at the top of Overview,
   and per-section GapNotes answer it where it is actionable instead. Its 'Confirm accurate'
   action went with it — nothing else called onConfirmData, so that wiring is gone from
   ClimbMatch.jsx too. */
function axBlurb(key: string,disc?: string | null){
  const D: Record<string, Record<string, string>>={
    physical:{_:"How hard your body has to work — power, stamina, and endurance.",bouldering:"Raw power and body tension — how hard you pull and squeeze on each move.",sport:"Sustained pump and power held over the whole pitch.",trad:"Strenuous climbing over the whole pitch.",ice:"Calf and forearm endurance from swinging tools and kicking crampons.",mixed:"Power and core tension on steep tooling with little rest.",aid:"Less raw power, more grind — hauling, jugging, and long hours on the wall.",alpine:"Whole-day endurance: vertical gain, pack weight, altitude, and distance.",mountaineering:"Whole-day endurance: vertical gain, pack weight, altitude, and distance.",scrambling:"Aerobic effort — distance, elevation gain, and time on your feet.",hiking:"Aerobic effort — distance, elevation gain, and time on your feet."},
    technical:{_:"How skilled and precise the movement and technique need to be.",bouldering:"Intricate, precise movement — balance, heel hooks, exact body positions.",sport:"Movement difficulty — how technical the hardest sequences are.",trad:"How hard and intricate the moves are: jams, stems, laybacks and footwork.",ice:"Tool and crampon technique: reading the ice and placing tools cleanly.",mixed:"Dry-tooling precision and linking moves from rock to ice.",aid:"Aid craft — placing and trusting marginal gear and running the systems.",alpine:"Mixed skills — snow, rock, and route management while moving.",mountaineering:"Mixed skills — snow, rock, and route management while moving.",scrambling:"Hands-on moves and careful footwork on steep, exposed ground.",hiking:"Footing and balance on rough or steep trail."},
    exposure:{_:"How airy the position feels and how consequential a fall would be.",bouldering:"Usually low — you are close to the pads, though highballs raise the stakes.",ice:"Airy positions, plus the danger of falling onto tools and ice.",mixed:"Airy positions, plus the danger of falling onto tools and ice.",aid:"How airy the wall feels and how serious a fall or gear failure would be.",alpine:"Big-mountain exposure — drop-offs where a slip has real consequences.",mountaineering:"Big-mountain exposure — drop-offs where a slip has real consequences.",scrambling:"Big drop-offs with no rope — a slip can be serious.",hiking:"Generally low; any notable drop-offs are flagged."},
    commitment:{_:"How committing the route is and how hard it is to back off once started.",bouldering:"Low — you can step or down-climb off most problems anytime.",sport:"Moderate — retreat usually just means lowering off.",trad:"How hard it is to retreat once committed, and how much gear it takes.",ice:"Retreat can mean cold V-thread rappels; weather closes the window.",mixed:"Retreat can mean cold V-thread rappels; weather closes the window.",aid:"High — a wall commits you to the route and a planned descent.",alpine:"How much of a full day (or more) it demands, and how hard it is to turn back.",mountaineering:"How much of a full day (or more) it demands, and how hard it is to turn back.",scrambling:"Committing ground where reversing can be harder than going up.",hiking:"Mostly distance and daylight — turning back is usually straightforward."},
    routefinding:{_:"How hard it is to find and follow the correct line.",bouldering:"Minimal — the problem and its holds are right in front of you.",sport:"Usually straightforward — follow the bolts.",trad:"Reading the line and the right gear placements as you go.",ice:"Picking and protecting a line through the ice features.",mixed:"Picking and protecting a line through ice and rock features.",aid:"Following the crack systems and the topo.",alpine:"Real navigation — glaciers, couloirs, and finding the way in changing conditions.",mountaineering:"Real navigation — glaciers, couloirs, and finding the way in changing conditions.",scrambling:"Easy to wander off the safe line; staying on route is a skill.",hiking:"Following the trail and any junctions or off-trail sections."},
    power:{_:"How much raw strength the hardest moves demand.",bouldering:"Raw power and body tension — how hard you pull and squeeze on each move.",sport:"Big, strenuous moves — how much pull the crux needs."},
    endurance:{_:"How long the pump lasts — many hard moves in a row, with little rest.",sport:"How long the pump lasts — many hard moves in a row, with little rest."},
    fingery:{_:"How much the holds demand small edges, crimps and pinches.",bouldering:"How much the holds demand small edges, crimps and pinches.",sport:"How much the holds demand small edges, crimps and pinches."},
    mental:{_:"How much headspace the route asks for.",sport:"How much headspace the route asks for — run-outs, fluttery moves or a big fall."},
    prot_good:{_:"How well the climb is protected: how close together the gear is and how safe a fall would be. Higher means better protected; a low number means bold climbing with long runouts.",ice:"How well screws and other gear protect it: how solid the ice is for a screw and how far apart they go. Higher means better protected; a low number means thin or rotten ice and long runouts.",mixed:"How well bolts, rock gear and screws protect it, and how far apart they are. Higher means better protected; a low number means bold climbing with long runouts.",aid:"How well the gear would hold a fall. Higher means solid pieces all the way; a low number means long strings of placements that hold body weight only."},
    gear_good:{_:"How easy the gear is to place and how solidly it sits. Plentiful, obvious placements score high; fiddly, awkward or hard-to-find ones score low."},
    sustained:{_:"How long the difficulty lasts with few rests.",trad:"How long the difficulty lasts with few rests, from the first move to the anchor."},
    strenuous:{_:"How hard the body works overall.",trad:"How hard the body works overall — pulling, jamming and stemming across the whole pitch."},
    height:{_:"How high the problem is, so how far a fall would be. Higher means taller."},
    landing_good:{_:"How good the landing is. Flat and clear scores high; rocky, sloping or hard to pad scores low."}
  };
  const m=D[key]||{};return m[disc as string]||m._;
}
/* Chart labels spell the FULL axis word (owner, 2026-12-17): the short third entry is no longer drawn, and labels sit outside the rings, anchored away from the chart so none overlaps it. */
/* The radar's axes are per discipline (migration 0374 widened the stored axis list; 0690 added the
   higher-is-better ones). ONE RULE for every axis (owner, 2026-12-25): the number counts how much of
   the thing the WORD names, so a lower number is always less of it or worse. Protection, Gear
   placements and Landing name something good, so 5 is the best there and a bold, runout climb scores
   LOW on Protection. Their keys end in _good and are new keys on purpose: the reads stored under the
   old `protection` and `landing` keys ran the other way (5 = boldest, 5 = worst landing) and 0690
   turned each one over (6 - rating) into the new key, so no stored read changed its meaning.
   Trad has no Commitment (single-pitch cragging has none worth rating; a long route's commitment grade
   is a route fact) and has Gear placements as its own axis. Ice, mixed and aid rate Protection where
   they used to rate Route-finding. Top-rope asks only about the climbing. */
const DIFF_PROT=["prot_good","Protection"],DIFF_TECH=["technical","Technical"];
const DIFF_STEEP=[["physical","Physical"],DIFF_TECH,DIFF_PROT,["exposure","Exposure"],["commitment","Commitment"]];
const DIFF_AXES_BY_DISC: Record<string, string[][]>={
  sport:[["power","Power"],DIFF_TECH,["endurance","Endurance"],["fingery","Fingery"],["mental","Mental"]],
  trad:[DIFF_PROT,["gear_good","Gear placements"],DIFF_TECH,["sustained","Sustained"],["strenuous","Strenuous"]],
  toprope:[["power","Power"],DIFF_TECH,["endurance","Endurance"],["fingery","Fingery"]],
  bouldering:[["power","Power"],DIFF_TECH,["fingery","Fingery"],["height","Height"],["landing_good","Landing"]],
  ice:DIFF_STEEP,mixed:DIFF_STEEP,aid:DIFF_STEEP
};
const DIFF_AXES_DEFAULT: string[][]=[["physical","Physical"],DIFF_TECH,["exposure","Exposure"],["commitment","Commitment"],["routefinding","Route-finding"]];
function diffAxesFor(disc?: string | null){return DIFF_AXES_BY_DISC[String(disc||"").toLowerCase().replace(/[^a-z]/g,"")]||DIFF_AXES_DEFAULT;}
/* An axis that names something GOOD: 5 is the best, so its colours run the other way. */
function diffHighIsGood(key: string){return /_good$/.test(key);}
/* What 1 and 5 mean on each axis, drawn under its name so nobody has to guess which way it runs. */
const DIFF_ENDS: Record<string, string[]>={physical:["easy on the body","exhausting"],technical:["simple moves","intricate moves"],exposure:["sheltered","very airy"],commitment:["easy to back off","hard to back off"],routefinding:["obvious line","hard to follow"],power:["light pulling","very powerful"],endurance:["short effort","long pump"],fingery:["big holds","tiny holds"],mental:["relaxed","heady"],prot_good:["runout, bold","well protected"],gear_good:["fiddly, hard to find","easy, solid"],sustained:["plenty of rests","no rests"],strenuous:["easy on the body","very strenuous"],height:["low","highball"],landing_good:["bad landing","flat, clear landing"]};
export interface DiffRadarProps {
  /** The route's discipline category; picks the axes. */
  disc?: string | null;
  /** Climbers' 1-5 reads: axis -> climber id -> rating. */
  ratings?: Record<string, Record<string, number>> | null;
  /** Records the viewer's read of one axis; the buttons do nothing without it. */
  onRate?: ((axis: string, value: number) => void) | null;
  meta?: {
    /** Whose read is "yours"; defaults to the signed-in climber. */
    myId?: string | number | null;
    /** The ratings could not be loaded. */
    unavailable?: boolean;
    loading?: boolean;
    /** The viewer's read is shared (signed in), not kept on this device. */
    shared?: boolean;
  } | null;
}

/* Moved verbatim from RouteDetail.jsx; only the types were added.
   DIFFICULTY BREAKDOWN is the CLIMBERS' read, and only theirs. It used to blend in a seeded
   base profile (`route.difficulty`, written by enrichment on ~8k routes) at the weight of six
   votes, so a route nobody had rated still printed a confident 4/5 and the first real climber's
   read barely moved it. The owner reset it on 2026-09-30: every route starts unrated and the
   score is the plain average of climbers' own reads, so it fills in as the app grows. The column
   is still in the DB and deliberately unread here — check:field-renders records that in KNOWN.
   Every axis NAME is a subheader in orange C.label (owner, 2026-11-24, #3868), in the explainer
   list under the rule too: that list coloured its names by the score, so on an unrated route, which
   is nearly every route, all five read grey and the change looked missing (owner, 2026-11-26). The
   score keeps its green/amber/red, on the number beside the name. */
export default function DiffRadar({disc,ratings,onRate,meta}: DiffRadarProps){
  /* WHAT EACH RATING MEANS is a dropdown, closed to start (owner, 2026-12-09): the radar and the rate buttons say the scores; the list under the rule is reference, read once. */
  const [explainOpen,setExplainOpen]=useState(false);
  const rt=ratings||{};const mt=meta||{};const myId=mt.myId!=null?mt.myId:ME.id;const votesOf=(k: string)=>Object.keys(rt[k]||{}).map(function(uid){return rt[k][uid];});const dv=(k: string)=>{const votes=votesOf(k);if(!votes.length)return null;return Math.round((votes.reduce(function(s,v){return s+v;},0)/votes.length)*10)/10;};
  const ax=diffAxesFor(disc),N=ax.length,R=50,cx=70,cy=62,pt=(i: number,r: number)=>{const a=-Math.PI/2+i*2*Math.PI/N;return [cx+Math.cos(a)*r,cy+Math.sin(a)*r];},anyRated=ax.some(x=>dv(x[0])!=null),/* how many climbers: the most votes any one part has. The votes arrive without their voter (0685), so the keys are made up per part and counting distinct keys across parts read one climber as several */raters=Math.max(0,...ax.map(x=>votesOf(x[0]).length)),poly=ax.map((x,i)=>pt(i,((dv(x[0])||0)/5)*R).join(",")).join(" "),grid=[1,2,3,4,5].map(g=>ax.map((_,i)=>pt(i,(g/5)*R).join(",")).join(" "));
  const col=(v: number | null,good?: boolean)=>v==null?C.textMuted:good?(v<=2?C.red:v<=3?C.amber:C.green):v>=4?C.red:v>=3?C.amber:C.green;const goodNames=ax.filter(x=>diffHighIsGood(x[0])).map(x=>x[1]);const ruleLine=goodNames.length?" Higher means more of what the word names, so on "+goodNames.join(" and ")+" 5 is the best.":"";
  return <div style={{background:C.card,borderRadius:12,padding:"12px 16px"}}><CardHead style={{marginBottom:2}}>DIFFICULTY BREAKDOWN</CardHead><div style={{fontSize:12,color:C.textMuted,marginBottom:8,lineHeight:1.5}}>{anyRated?<>{raters===1?"One climber's rating, 1–5.":"Average of "+raters+" climbers' ratings, 1–5."}{ruleLine}</>:mt.unavailable?<>Couldn’t load climbers' ratings for this route — try again in a moment.</>:mt.loading?<>Loading climbers' ratings…</>:<>Nobody has rated this one yet. Climbed it? Add your 1–5 read on each part below.{ruleLine}</>}</div><div style={{marginBottom:8}}><svg width="280" height="182" viewBox="-30 -6 200 130" style={{display:"block",margin:"0 auto 12px",maxWidth:"100%"}}>{grid.map((g,i)=><polygon key={i} points={g} fill="none" stroke={C.border} strokeWidth="1"/>)}{ax.map((_x,i)=>{const[ex,ey]=pt(i,R);return <line key={i} x1={cx} y1={cy} x2={ex} y2={ey} stroke={C.border} strokeWidth="1"/>;})}{anyRated?<polygon points={poly} fill={`${C.blue}33`} stroke={C.blue} strokeWidth="2"/>:null}{ax.map((x,i)=>{const[lx,ly]=pt(i,R+7);const dx=lx-cx;return <text key={i} x={lx} y={ly} fontSize="7.5" fill={C.label} textAnchor={dx>8?"start":dx<-8?"end":"middle"} dominantBaseline="middle">{x[1]}</text>;})}</svg><div>{ax.map(x=>{const cur=dv(x[0]);const mine=(rt[x[0]]||{})[myId];const nRated=votesOf(x[0]).length;return <div key={x[0]} style={{marginBottom:8}}><div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}><span style={{fontSize:12,fontWeight:700,color:C.label,width:74,flexShrink:0,lineHeight:1.2}}>{x[1]}</span><div style={{flex:1}}><Bar val={cur||0} max={5} color={col(cur,diffHighIsGood(x[0]))} h={5}/></div><span style={{fontSize:13,fontWeight:600,color:cur==null?C.textMuted:C.textSub,width:34,textAlign:"right"}}>{cur==null?"—":cur+"/5"}</span></div>{DIFF_ENDS[x[0]]?<div style={{fontSize:12,color:C.textMuted,paddingLeft:82,lineHeight:1.4}}>{"1 "+DIFF_ENDS[x[0]][0]+" · 5 "+DIFF_ENDS[x[0]][1]}</div>:null}<div style={{display:"flex",alignItems:"center",gap:8,paddingLeft:80,flexWrap:"wrap",marginTop:4}}><span style={{fontSize:12,color:C.textSub,marginRight:2}}>your read</span>{[1,2,3,4,5].map(v=><button key={v} onClick={()=>onRate&&onRate(x[0],v)} aria-pressed={mine===v} aria-label={x[1]+": rate "+v+" of 5"+(DIFF_ENDS[x[0]]&&(v===1||v===5)?", "+DIFF_ENDS[x[0]][v===1?0:1]:"")} style={{width:44,height:44,margin:-7,display:"flex",alignItems:"center",justifyContent:"center",border:"none",background:"transparent",cursor:"pointer",padding:0,flexShrink:0}}><span style={{width:30,height:30,boxSizing:"border-box",borderRadius:"50%",border:"1.5px solid "+(mine===v?C.blue:C.border),background:mine===v?C.actionSolid:"transparent",color:mine===v?C.onSolid:C.textMuted,fontSize:14,fontWeight:700,lineHeight:1,display:"flex",alignItems:"center",justifyContent:"center"}}>{v}</span></button>)}{mine!=null?<span style={{fontSize:12,color:C.blue,marginLeft:3}}>{mt.shared?("✓ counted · "+(nRated>1?nRated+" climbers rated":"the first read")):"only you see this — sign in to share it"}</span>:(nRated?<span style={{fontSize:12,color:C.textMuted,marginLeft:3}}>{nRated+" climber"+(nRated!==1?"s":"")+" rated"}</span>:anyRated?<span style={{fontSize:12,color:C.textMuted,marginLeft:3}}>no reads yet</span>:null)}</div></div>;})}</div></div><div style={{marginTop:8,borderTop:`1px solid ${C.borderLight}`}}><button onClick={function(){setExplainOpen(!explainOpen);}} aria-expanded={explainOpen} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,width:"100%",minHeight:44,padding:0,background:"transparent",border:"none",cursor:"pointer",fontFamily:"inherit",fontSize:13,fontWeight:700,color:C.blue,textAlign:"left"}}>What each rating means<Chevron open={explainOpen} size={16} color={C.textMuted}/></button>{explainOpen?<div style={{paddingTop:2}}>{ax.map(x=><div key={x[0]} style={{marginBottom:8}}><div style={{display:"flex",alignItems:"baseline",gap:8}}><span style={{fontSize:12,fontWeight:700,color:C.label}}>{x[1]}</span><span style={{fontSize:12,color:C.textMuted}}>{dv(x[0])==null?"not rated yet":<><span style={{fontWeight:700,color:col(dv(x[0]),diffHighIsGood(x[0]))}}>{dv(x[0])+"/5"}</span>{" · "+votesOf(x[0]).length+" rated"}</>}</span></div><div style={{fontSize:12,color:C.textSub,lineHeight:1.5,marginTop:1}}>{axBlurb(x[0],disc)}</div></div>)}</div>:null}</div></div>;
}
