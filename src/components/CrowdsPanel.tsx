import EmptyPanel from "./EmptyPanel.tsx";
import Head from "./Head.tsx";
import { SOLITUDE_WORDS, solitudeOf } from "../../lib/crowds.js";
import type { C as Palette } from "../../ClimbMatchCore.jsx";
import type ActionIconType from "./ActionIcon.tsx";

export interface CrowdsPanelReported { value: string; n: number; of: number; when?: string | null; stale?: boolean;
  /** Every crowd answer on file, recent or not: they set the Solitude rating from SOLITUDE_MIN up. */
  answers?: string[] }
export interface CrowdsPanelProps {
  route: { crowds?: { estimatePerSeason?: number | string | null; peakTraffic?: string | null; solitudeRating?: number | string | null } | null };
  /** What climbers who logged it said about the crowds; null when no report says. */
  reported?: CrowdsPanelReported | null;
  /** Climbs logged per weekday, Sunday first (index = Date.getDay()); null when none carry a date. */
  dayCounts?: number[] | null;
  C: typeof Palette;
  ActionIcon: typeof ActionIconType;
  /** Opens the form to add what you know; absent hides the empty-state prompt. */
  onAdd?: () => void;
}

// `reported` is what climbers who logged it said about the crowds ({value, n, of, when, stale}),
// computed in App from every trip report. It renders even where the catalog has no crowd
// estimate at all -- that is most routes, and a real party's word is the better answer anyway.
export default function CrowdsPanel({route, reported, dayCounts, C, ActionIcon, onAdd}: CrowdsPanelProps) {
  const LBL={fontSize:10,fontWeight:800,color:C.label,textTransform:"uppercase",letterSpacing:0.6}; /* = core's SUB_LABEL, from this panel's own C prop */
  const dayTotal = dayCounts ? dayCounts.reduce((x, y) => x + y, 0) : 0;
  const {estimatePerSeason, peakTraffic, solitudeRating} = route.crowds || {};
  const sol = solitudeOf(reported?.answers || [], solitudeRating);
  /* What the body would DRAW, not whether the column is filled: an object of blanks, or under 5 dated climbs, drew a bare heading. */
  if (!estimatePerSeason && !peakTraffic && !sol && !reported && dayTotal < 5) return onAdd ? <EmptyPanel C={C} ActionIcon={ActionIcon} icon="user" title="CROWDS & SOLITUDE" what="No crowd reports for this climb yet" cta="Add what you know" onAdd={onAdd}/> : null;
  return <div style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 16px",marginBottom:13}}><Head C={C} style={{marginBottom:10}}><span style={{display:"inline-flex",alignItems:"center",gap:8}}><ActionIcon name="user" size={14} color={C.text}/>CROWDS & SOLITUDE</span></Head>{reported?<div style={{background:reported.stale?C.amberBg:C.blueBg,border:"1px solid "+(reported.stale?C.amber+"55":C.blueDim),borderRadius:8,padding:"8px 12px",marginBottom:10}}><div style={{fontSize:11.5,fontWeight:700,color:reported.stale?C.amber:C.blue,marginBottom:2}}>{reported.stale?"Last reported by climbers":"Climbers report"}</div><div style={{fontSize:13.5,fontWeight:700,color:C.text}}>{reported.value}</div><div style={{fontSize:11.5,color:C.textMuted,marginTop:2}}>{reported.n+" of "+reported.of+(reported.of===1?" report":" reports")+(reported.when?" · newest "+reported.when:"")}</div></div>:null}{estimatePerSeason?<div style={{marginBottom:10}}><div style={{...LBL,marginBottom:2}}>Parties per season</div><div style={{fontSize:typeof estimatePerSeason==="number"?14:13,fontWeight:typeof estimatePerSeason==="number"?700:400,color:typeof estimatePerSeason==="number"?C.text:C.textSub,lineHeight:1.5}}>{typeof estimatePerSeason==="number"?estimatePerSeason+"+":estimatePerSeason}</div></div>:null}{peakTraffic?<div style={{marginBottom:10}}><div style={{...LBL,marginBottom:2}}>Peak traffic</div><div style={{fontSize:13,color:C.textSub}}>{peakTraffic}</div></div>:null}{dayTotal>=5&&dayCounts?(()=>{const NAMES=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];const mx=Math.max(...dayCounts),mn=Math.min(...dayCounts);const busy=NAMES.filter((_,i)=>dayCounts[i]===mx),quiet=NAMES.filter((_,i)=>dayCounts[i]===mn);const flat=mx===mn;return <div style={{marginBottom:10}}><div style={{...LBL,marginBottom:4}}>Busiest days</div>{flat?null:<div style={{fontSize:13,color:C.textSub,marginBottom:6,lineHeight:1.5}}>{"Busiest "+busy.join(", ")+" · quietest "+quiet.join(", ")}</div>}<div style={{display:"flex",gap:4,alignItems:"flex-end",height:40}} role="img" aria-label={"Climbs logged by day of the week: "+NAMES.map((n,i)=>n+" "+dayCounts[i]).join(", ")}>{dayCounts.map((n,i)=><div key={i} style={{flex:1,height:Math.max(2,Math.round(36*n/(mx||1))),borderRadius:3,background:!flat&&n===mx?C.amber:!flat&&n===mn?C.green:C.blueDim}}/>)}</div><div style={{display:"flex",gap:4,marginTop:3}}>{NAMES.map((n,i)=><div key={i} style={{flex:1,textAlign:"center",fontSize:10,color:C.textMuted}}>{n[0]}</div>)}</div><div style={{fontSize:11.5,color:C.textMuted,marginTop:3}}>{"From "+dayTotal+" climbs logged on the day they happened"}</div></div>;})():null}{sol?<div><div style={{...LBL,marginBottom:3}}>Solitude</div><div style={{display:"flex",alignItems:"baseline",gap:8,flexWrap:"wrap"}}><span role="img" aria-label={sol.score+" out of 5"} style={{fontSize:16,color:C.text}}>{"★".repeat(sol.score)+"☆".repeat(5-sol.score)}</span><span style={{fontSize:13,color:C.textSub}}>{(SOLITUDE_WORDS as Record<number, string>)[sol.score]}</span></div>{sol.n?<div style={{fontSize:11.5,color:C.textMuted,marginTop:2}}>{"From "+sol.n+" reports, all seasons"}</div>:null}</div>:null}</div>;
}
