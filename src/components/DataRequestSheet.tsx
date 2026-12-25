import { knotHead } from "../../lib/accents.js";
import { useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { SOLID_LEDGE, BTN_LG, SOLID_FILL } from "../../lib/buttonStyles.js";
import { C } from "../../ClimbMatchCore.jsx";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import { raiseDataRequest } from "../../lib/db";
import { downloadMyData } from "../../lib/dataExport.js";

/* dataReq? — the body of that branch of App, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from App is a prop of the same name. */
export interface DataRequestSheetProps {
  /** Which request is open: "export" or an opt-out. */
  dataReq: string | null;
  dataReqBusy: boolean;
  dataReqNote: string;
  setDataReq: Dispatch<SetStateAction<string | null>>;
  setDataReqBusy: Dispatch<SetStateAction<boolean>>;
  setDataReqNote: Dispatch<SetStateAction<string>>;
  showToast: (msg: string, ms?: number) => void;
  uid: string | null;
  /** The sign-in address, printed in the downloaded copy. */
  email?: string | null;
}
export default function DataRequestSheet({dataReq,dataReqBusy,dataReqNote,setDataReq,setDataReqBusy,setDataReqNote,showToast,uid,email}: DataRequestSheetProps){
  /* A COPY YOU DOWNLOAD (privacy audit, 2026-12-25). This was only a request, promised by hand, and no screen showed one to anybody. A failed read downloads nothing, and says so. */
  const [making,setMaking]=useState(false),[failed,setFailed]=useState(false);
  const download=()=>{if(making)return;setMaking(true);setFailed(false);downloadMyData(uid,email).then(()=>showToast("Your data was downloaded.",3000),()=>setFailed(true)).finally(()=>setMaking(false));};
  return <div role="dialog" aria-label="Data request" style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.72)",zIndex:1400,display:"flex",alignItems:"center",justifyContent:"center",padding:16,boxSizing:"border-box"}}><div style={{background:C.surface,width:"100%",maxWidth:420,borderRadius:16,border:"1px solid "+C.borderHi,boxShadow:"0 20px 60px rgba(0,0,0,0.65)",padding:18,maxHeight:"85vh",overflowY:"auto",overscrollBehavior:"contain",boxSizing:"border-box"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}><div style={{color:C.text,fontSize:17,fontWeight:700,...knotHead(C.brand)}}>{dataReq==="export"?"Export my data":"Opt out of non-essential processing"}</div><button aria-label="Close data request" onClick={()=>setDataReq(null)} style={POP_CLOSE}>✕</button></div><div style={{fontSize:13,color:C.textSub,lineHeight:1.6,marginBottom:12}}>{uid?(dataReq==="export"?"Download a copy of what your account holds: your profile, climbs, trip reports, lists, crews, groups, messages and settings, as one file. Photos and videos are listed in it, not included.":"Tell us what you'd rather we didn't use your data for. A person answers, by email, so it isn't instant."):"You're not signed in, so there's no account to raise a request against. Sign in first."}</div>{uid&&dataReq==="export"?<><button disabled={making} onClick={download} style={{...BTN_LG,...SOLID_FILL(C),width:"100%",border:"none",color:C.onSolid,cursor:making?"default":"pointer"}}>{making?"Collecting your data…":"Download my data"}</button>{failed?<div role="alert" style={{fontSize:12.5,color:C.amber,lineHeight:1.5,marginTop:8}}>Couldn’t read all of your data, so nothing was downloaded. Check your connection and try again.</div>:null}<div style={{fontSize:13,color:C.textSub,lineHeight:1.5,margin:"16px 0 8px"}}>Need something that isn’t in it? Ask us. A person answers, by email.</div></>:null}{uid?<><textarea aria-label={dataReq==="export"?"What you need that is not in the download":"What you want to opt out of"} value={dataReqNote} onChange={e=>setDataReqNote(e.target.value)} placeholder={dataReq==="export"?"What is missing":"Anything you want to add (optional)"} rows={3} style={{width:"100%",boxSizing:"border-box",background:C.card,border:"1px solid "+C.field,borderRadius:8,padding:"12px 12px",color:C.text,fontSize:13.5,resize:"vertical",fontFamily:"inherit",marginBottom:12}}/><button disabled={dataReqBusy||(dataReq==="export"&&!dataReqNote.trim())} onClick={async()=>{setDataReqBusy(true);let r=null;try{r=await raiseDataRequest(uid,dataReq,dataReqNote);}catch(_e){r="failed";}setDataReqBusy(false);setDataReq(null);setDataReqNote("");
      /* Three outcomes, three messages. "unavailable" is the migration not having run yet, which
         is NOT the same as a failure and must not read as one — and neither may be dressed up as
         success, which is the whole reason this control exists. */
      showToast(r==="recorded"?"Request sent. We’ll reply by email.":r==="unavailable"?"Couldn't send that request right now — nothing was sent. Please try again later.":"Couldn't record that request. Please try again.",4000);}} style={{width:"100%",padding:12,background:dataReqBusy?C.surface:C.actionSolid,boxShadow:(dataReqBusy)?"none":SOLID_LEDGE(C),color:dataReqBusy?C.textMuted:C.onSolid,border:"none",borderRadius:8,fontSize:14,fontWeight:700,cursor:dataReqBusy?"default":"pointer"}}>{dataReqBusy?"Sending…":"Send request"}</button></>:null}</div></div>;
}
