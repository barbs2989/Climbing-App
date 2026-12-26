import { POP_BACK } from "../../lib/popupChrome.js";
import { C } from "../../ClimbMatchCore.jsx";
import { Suspense } from "react";
import ScreenSkeleton from "./ScreenSkeleton.tsx";
import { SafetyTab } from "../../lib/lazyScreens.js";
import { saveCrewSafetyAnswers } from "../../lib/db";
import type { Dispatch, SetStateAction } from "react";
import { knotHead } from "../../lib/accents.js";

/** A crew's id, as the crew list and the safety screen carry it. */
type CrewSafetyScreenCrewId = string | number;
/** The questionnaire answers: a map of question to chosen option. */
type CrewSafetyScreenAnswers = Record<string, unknown>;

export interface CrewSafetyScreenProps {
  /** The crew's stored alignment (or the climber's own answers) could not be read. */
  crewAlignmentUnavailable: boolean;
  /** The crew's settled day, already in the climber's date format; null while there is none. */
  safetyAgreedDay: string | null;
  crewMarkSafe: (crewId: CrewSafetyScreenCrewId | null) => void;
  fileCrewFloatPlan: (crewId: CrewSafetyScreenCrewId | null, form: Record<string, string> | null) => void;
  /** The id of the crew whose safety plan is open. */
  safetyCrew: CrewSafetyScreenCrewId | null;
  safetyCrewRoute: { name?: string };
  /** What the crew already knows (crewFloatFill), so the float plan tab starts filled in like the crew card's. */
  safetyFloatDefaults: Record<string, string>;
  /** The stored crew's database id; null for a demo crew. */
  safetyDbId: string | null;
  /** The signed-in climber's answers, or null while they have none. */
  safetyMeAnswers: CrewSafetyScreenAnswers | null;
  safetyMeReady: boolean;
  /** The climbers whose answers the alignment is computed over. */
  safetyMembers: unknown[];
  /** The group-level alignment the server computed, for a stored crew. */
  safetyServer: unknown;
  sendCrewMsg: (crewId: CrewSafetyScreenCrewId | null, text: string) => void;
  setMeAnswers: Dispatch<SetStateAction<CrewSafetyScreenAnswers | null>>;
  setSafetyCrew: Dispatch<SetStateAction<CrewSafetyScreenCrewId | null>>;
  showToast: (t: string, d?: number) => void;
  uid: string | null;
}

/* tab==="crew"&&safetyCrew&&safetyCrewObj? — the body of that branch of App, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from App is a prop of the same name. */
export default function CrewSafetyScreen({safetyAgreedDay,safetyFloatDefaults,crewAlignmentUnavailable,crewMarkSafe,fileCrewFloatPlan,safetyCrew,safetyCrewRoute,safetyDbId,safetyMeAnswers,safetyMeReady,safetyMembers,safetyServer,sendCrewMsg,setMeAnswers,setSafetyCrew,showToast,uid}: CrewSafetyScreenProps){
  return <div style={{padding:16}}>
        <button title="Back to crews" aria-label="Back to crews" onClick={()=>setSafetyCrew(null)} style={Object.assign({},POP_BACK,{marginBottom:12})}>{"←"}</button>{/* Only once you have answered: before that it was a greyed-out button restating the prompt below (walkthrough 2026-11-14). */}{safetyMeAnswers?<button onClick={()=>safetyMeAnswers&&!safetyMeReady&&crewMarkSafe(safetyCrew)} disabled={!safetyMeAnswers||safetyMeReady} title={safetyMeAnswers?undefined:"Complete your questionnaire below first"} style={{width:"100%",marginBottom:16,padding:"12px",borderRadius:8,border:"1px solid "+(safetyMeAnswers?C.green:C.border),background:safetyMeAnswers?C.greenBg:C.surface,color:safetyMeAnswers?C.green:C.textMuted,fontSize:14,fontWeight:800,cursor:safetyMeAnswers&&!safetyMeReady?"pointer":"default",opacity:safetyMeAnswers?1:0.6}}>{safetyMeReady?"✓ You’re marked safety-ready":safetyMeAnswers?"✓ I've reviewed this — mark me safety-ready":"Complete your questionnaire below to mark yourself ready"}</button>:null}
        <div style={{marginBottom:16}}><div style={{fontSize:18,fontWeight:800,color:C.text,marginBottom:3,...knotHead(C.brand)}}>Safety check — {safetyCrewRoute.name}</div><div style={{fontSize:13,color:C.textSub,lineHeight:1.55}}>Agree on risk and gear with your crew, and leave a float plan with someone at home.</div></div>
        <Suspense fallback={<ScreenSkeleton C={C} label="Loading safety plan…"/>}><SafetyTab agreedDay={safetyAgreedDay} floatDefaults={safetyFloatDefaults} who={uid} scope={safetyCrew?"crew:"+safetyCrew:null} onFiled={safetyCrew?(form: Record<string, string>)=>fileCrewFloatPlan(safetyCrew,form):undefined} onSendToCrew={safetyCrew?(text: string)=>sendCrewMsg(safetyCrew,text):undefined} members={safetyMembers} meAnswers={safetyMeAnswers} serverMode={!!safetyDbId} server={safetyServer} unavailable={crewAlignmentUnavailable} onComplete={(a: CrewSafetyScreenAnswers)=>{if(safetyDbId){saveCrewSafetyAnswers(safetyDbId,uid,a).then(function(){showToast("Questionnaire saved — your crew sees only group-level flags");}).catch(function(e: Error){showToast((e&&e.message)||"Your answers didn’t save — try again.");});return;}setMeAnswers(a);showToast("Questionnaire complete");}}/></Suspense>
        <div style={{fontSize:12,color:C.textMuted,textAlign:"center",marginTop:12,lineHeight:1.5,fontStyle:"italic"}}>{safetyDbId?"Only you can see your answers. Your crew sees group-level counts, never who answered what.":"Other crew members' answers shown here are simulated, not ones they entered."}</div>
      </div>;
}
