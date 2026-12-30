import { useState } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import { knotHead } from "../../lib/accents.js";
import { SOLID_LEDGE } from "../../lib/buttonStyles.js";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import PopupFrame from "./PopupFrame.tsx";

/** A question the group asks of everyone who wants in (0258). */
interface GroupJoinAskQuestion { prompt: string; type?: string; options?: string[]; required?: boolean }
export interface GroupJoinAskSheetProps {
  groupName: string;
  /** request: an organizer decides. join: the group is open. accept: you were invited. */
  mode: "request" | "join" | "accept";
  questions: GroupJoinAskQuestion[];
  rules: Array<{ title?: string; details?: string | null }>;
  /** Sends it; true once it went through. A refusal has already been said. */
  onSend: (answers: string[], agreedToRules: boolean) => Promise<boolean>;
  onClose: () => void;
}

/* ASKING TO JOIN, JOINING A GROUP WITH RULES, OR ACCEPTING AN INVITATION TO ONE. The questions (0258) are asked only of
   a request; the rules (0260) of all three, and agreeing is what the database records -- join_group() and the accept
   policy refuse the write without it, so this checkbox is a door, not decoration. */
export default function GroupJoinAskSheet({groupName,mode,questions,rules,onSend,onClose}: GroupJoinAskSheetProps){
  const [answers,setAnswers]=useState<string[]>([]);
  const [agreed,setAgreed]=useState(false);
  const [problem,setProblem]=useState("");
  const [busy,setBusy]=useState(false);
  const asking=mode==="request";
  const asked=asking?questions:[];
  const answerTo=(i: number)=>String(answers[i]||"");
  const answer=(i: number,text: string)=>{setAnswers(a=>{const next=a.slice();next[i]=text;return next;});setProblem("");};
  const close=()=>{if(!busy)onClose();};
  const send=()=>{
    const missing=asked.find((q,i)=>q.required&&!answerTo(i).trim());
    if(missing){setProblem("Please answer: "+missing.prompt);return;}
    if(rules.length&&!agreed){setProblem("Please agree to the group’s rules first.");return;}
    setBusy(true);setProblem("");
    void onSend(asked.map((_,i)=>answerTo(i).trim()),rules.length>0).then(ok=>{if(ok)onClose();else setBusy(false);});
  };

  return <PopupFrame C={C} kind="sheet" z={840} onClick={close} tabIndex={-1} onKeyDown={e=>{if(e.key==="Escape")close();}} role="dialog" aria-modal="true" aria-label={(asking?"Ask to join ":"Join ")+groupName}>
    <div onClick={e=>e.stopPropagation()} style={{background:C.bg,width:"100%",maxWidth:520,maxHeight:"90vh",borderRadius:"16px 16px 0 0",border:"1px solid "+C.border,display:"flex",flexDirection:"column"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:"16px 16px",borderBottom:"1px solid "+C.borderLight}}>
        <div style={{minWidth:0}}>
          <div style={{fontSize:16,fontWeight:700,...knotHead(C.brand)}}>{asking?"Ask to join":"Join the group"}</div>
          <div style={{fontSize:13,color:C.textMuted,marginTop:2,overflowWrap:"anywhere"}}>{groupName}</div>
        </div>
        <button onClick={close} aria-label="Close" style={POP_CLOSE}>✕</button>
      </div>
      <div style={{flex:"1 1 auto",minHeight:0,overflowY:"auto",overscrollBehavior:"contain",padding:"12px 16px 16px"}}>
        {asking?<div style={{fontSize:13,color:C.textSub,lineHeight:1.5,marginBottom:12}}>{asked.length?"The organizer reviews every request. Your answers help them know who you are — only they and the group’s moderators see them.":"The organizer reviews every request before you’re in."}</div>:null}

        {rules.length?<div style={{marginBottom:16}}>
          <div style={{fontSize:12,fontWeight:800,color:C.label,textTransform:"uppercase",letterSpacing:0.4,marginBottom:8}}>{"Group rules · "+rules.length}</div>
          <ol style={{margin:0,paddingLeft:20}}>
            {rules.map((r,i)=><li key={i} style={{fontSize:13,color:C.textSub,lineHeight:1.5,marginBottom:8}}>
              <span style={{fontWeight:700,color:C.text}}>{r.title}</span>
              {r.details?<div style={{fontSize:12,color:C.textMuted}}>{r.details}</div>:null}
            </li>)}
          </ol>
          <label style={{display:"flex",alignItems:"flex-start",gap:8,marginTop:8,fontSize:13,fontWeight:700,color:C.text,cursor:"pointer",lineHeight:1.4}}>
            <input type="checkbox" checked={agreed} onChange={e=>{setAgreed(e.target.checked);setProblem("");}} style={{marginTop:2}}/>
            <span>I agree to the group’s rules</span>
          </label>
        </div>:null}

        {asked.map((q,i)=>{
          const given=answerTo(i);
          return <div key={i} style={{marginBottom:16}}>
            <div style={{display:"flex",alignItems:"baseline",gap:8,marginBottom:8}}>
              <div style={{fontSize:14,fontWeight:700,color:C.text,lineHeight:1.4,flex:1,minWidth:0}}>{q.prompt}</div>
              <span style={{flexShrink:0,fontSize:11,fontWeight:700,color:q.required?C.amber:C.textMuted}}>{q.required?"Required":"Optional"}</span>
            </div>
            {q.type==="choice"?<div role="radiogroup" aria-label={q.prompt} style={{display:"flex",flexDirection:"column",gap:8}}>
              {(q.options||[]).map(option=>{
                const on=given===option;
                /* an optional question can be un-answered by tapping the choice again */
                return <button key={option} role="radio" aria-checked={on} onClick={()=>answer(i,on&&!q.required?"":option)} style={{textAlign:"left",padding:"12px 12px",borderRadius:8,border:"1.5px solid "+(on?C.brand:C.border),background:on?"transparent":C.surface,color:C.text,fontSize:14,fontWeight:on?700:600,cursor:"pointer"}}>{option}</button>;
              })}
            </div>:<textarea aria-label={q.prompt} value={given} maxLength={1000} onChange={e=>answer(i,e.target.value)} rows={3} placeholder="Your answer" style={{width:"100%",boxSizing:"border-box",padding:"12px 12px",borderRadius:8,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:14,outline:"none",resize:"vertical",fontFamily:"inherit"}}/>}
          </div>;
        })}

        {problem?<div role="alert" style={{fontSize:13,color:C.red,fontWeight:600,marginBottom:12,lineHeight:1.45}}>{problem}</div>:null}
        <button disabled={busy} onClick={send} style={{width:"100%",padding:"12px",borderRadius:8,border:"none",background:busy?C.surface:C.actionSolid,boxShadow:busy?"none":SOLID_LEDGE(C),color:busy?C.textMuted:C.onSolid,fontSize:16,fontWeight:700,cursor:busy?"default":"pointer"}}>{busy?"Sending…":asking?"Send request":"Agree and join"}</button>
      </div>
    </div>
  </PopupFrame>;
}
