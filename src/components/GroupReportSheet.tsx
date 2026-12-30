import { useState } from "react";
import type { ReactNode } from "react";
import { C, pubName } from "../../ClimbMatchCore.jsx";
import { knotHead } from "../../lib/accents.js";
import { fileGroupReport, reportContent, submitReport } from "../../lib/db";
import { isUid } from "../../lib/isUid.js";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import { isDbRowId } from "../../lib/reportBus";
import PopupFrame from "./PopupFrame.tsx";

type GroupReportId = string | number;
/** What is being reported. The two contents carry the words the reporter saw. `authorId` is a uid, yours included. */
export type GroupReportTarget =
  | { kind: "group" }
  | { kind: "post" | "comment"; id: GroupReportId; text: string; authorId: GroupReportId | null | undefined; author: { name?: string; username?: string } | null };

export interface GroupReportSheetProps {
  group: { id: string; name: string; _db?: boolean };
  target: GroupReportTarget;
  joined: boolean;
  /** Everyone who runs the group: its owner and moderators. */
  managerIds: Array<GroupReportId | null | undefined>;
  uid: string | null | undefined;
  /** At least one copy was filed, so the group's own report list has changed. */
  onFiled: () => void;
  showToast: (text: string, ms?: number) => void;
  onClose: () => void;
}

const GROUP_REPORT_REASONS={
  group:["Spam or scam","Harassment or abuse","Fake or misleading group","Unsafe or dangerous activity","Other"],
  content:["Spam or scam","Harassment or abuse","Unsafe or dangerous advice","Inappropriate content","Other"],
};
/** Who a report can go to, as the sheet and the toast name them. */
type GroupReportDesk = "mods" | "app";
const GROUP_REPORT_DESK: Record<GroupReportDesk, string>={mods:"the group’s moderators",app:"ClimbMatch"};
const GROUP_REPORT_CONTENT_KIND={group:"group",post:"group_post",comment:"comment"} as const;

/* REPORTING A GROUP, A POST OR A COMMENT. A group report goes to ClimbMatch's safety queue. A post or comment in a real
   group you belong to can ALSO go to that group's own moderators (group_reports, 0260) with a snapshot of what you
   saw; you choose either or both. Each destination is its own write, and the toast says which ones landed. */
export default function GroupReportSheet({group,target,joined,managerIds,uid,onFiled,showToast,onClose}: GroupReportSheetProps){
  const [reason,setReason]=useState<string | null>(null);
  const [detail,setDetail]=useState("");
  const [wantMods,setWantMods]=useState(true);
  const [wantApp,setWantApp]=useState(false);
  const [busy,setBusy]=useState(false);

  const content=target.kind==="group"?null:target;
  const inGroup=!!content&&!!group._db&&joined;
  /* NOBODY HANDLES A REPORT ABOUT THEMSELVES (0679): the person reported never sees it. Where they are the group's only
     manager, nobody else there could act, so it goes to ClimbMatch. */
  const othersRun=inGroup&&managerIds.some(id=>id!=null&&id!==content.authorId);
  const toMods=othersRun&&wantMods;
  const toApp=!othersRun||wantApp;
  const ready=!!reason&&(toMods||toApp)&&!busy;
  const close=()=>{if(!busy)onClose();};

  const note=detail.trim();
  const snapshot=(content?content.text:"").slice(0,2000);

  const fileWithMods=(why: string)=>content?fileGroupReport({group_id:group.id,target_kind:content.kind,target_id:content.id,reported_user:isUid(content.authorId)?content.authorId:null,reason:why,detail:note||null,snapshot:snapshot||null}):Promise.reject(new Error("a group is reported to ClimbMatch"));
  /* ClimbMatch's copy of something in the database is filed AS CONTENT (0263): the server takes its own snapshot. Anything
     else is a report about the person, or about the group as `group:` plus its id. */
  const fileWithApp=(why: string)=>{
    if(uid&&group._db&&(!content||isDbRowId(content.id)))return reportContent(GROUP_REPORT_CONTENT_KIND[target.kind],content?content.id:group.id,why,note);
    if(!content)return submitReport({reported_id:"group:"+group.id,reported_name:"Group: "+group.name,reason:why,detail:note||null});
    const what=(content.kind==="post"?"Post":"Comment")+" in group “"+group.name+"”: “"+snapshot.slice(0,280)+"”";
    return submitReport({reported_id:String(content.authorId||"unknown"),reported_name:content.author?pubName(content.author):"A group member",reason:why,detail:what+(note?"\n\n"+note:"")});
  };

  const send=async()=>{
    if(!ready||!reason)return;
    const desks: GroupReportDesk[]=[];
    if(toMods)desks.push("mods");
    if(toApp)desks.push("app");
    setBusy(true);
    const results=await Promise.allSettled(desks.map(desk=>desk==="mods"?fileWithMods(reason):Promise.resolve(fileWithApp(reason)).then((ok: unknown)=>{if(!ok)throw new Error("not filed");})));
    setBusy(false);
    const landed=desks.filter((_,i)=>results[i].status==="fulfilled");
    const missed=desks.filter(desk=>landed.indexOf(desk)<0);
    const names=(list: GroupReportDesk[],word: string)=>list.map(desk=>GROUP_REPORT_DESK[desk]).join(word);
    if(!landed.length){showToast("Couldn’t send that report — check your connection and try again.",3600);return;}
    onFiled();
    if(missed.length){
      /* the button now sends only the copy that did not land */
      setWantMods(missed.indexOf("mods")>=0);setWantApp(missed.indexOf("app")>=0);
      showToast("Sent to "+names(landed," and ")+", but not to "+names(missed," or ")+" — try that again.",4200);
      return;
    }
    onClose();
    showToast(content?"Reported to "+names(landed," and ")+" — thanks.":"Group reported — thanks. It’s in our review queue.",3200);
  };

  const desk=(on: boolean,set: (on: boolean) => void,title: string,line: string): ReactNode=><label style={{display:"flex",alignItems:"flex-start",gap:8,fontSize:13,color:C.text,cursor:"pointer",lineHeight:1.4}}>
    <input type="checkbox" checked={on} onChange={e=>set(e.target.checked)} style={{marginTop:2}}/>
    <span><span style={{fontWeight:700}}>{title}</span><span style={{display:"block",fontSize:12,color:C.textMuted}}>{line}</span></span>
  </label>;

  return <PopupFrame C={C} kind="sheet" z={850} onClick={close} tabIndex={-1} onKeyDown={e=>{if(e.key==="Escape")close();}} role="dialog" aria-modal="true" aria-label={"Report "+target.kind}>
    <div onClick={e=>e.stopPropagation()} style={{background:C.bg,width:"100%",maxWidth:520,maxHeight:"90vh",borderRadius:"16px 16px 0 0",border:"1px solid "+C.border,display:"flex",flexDirection:"column"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:"16px 16px",borderBottom:"1px solid "+C.borderLight}}>
        <div style={{minWidth:0}}>
          <div style={{fontSize:16,fontWeight:700,...knotHead(C.brand)}}>{"Report this "+target.kind}</div>
          <div style={{fontSize:12,color:C.textMuted,marginTop:2}}>Reports are confidential — nobody is told who sent one.</div>
        </div>
        <button onClick={close} aria-label="Close" style={POP_CLOSE}>✕</button>
      </div>
      <div style={{flex:"1 1 auto",minHeight:0,overflowY:"auto",overscrollBehavior:"contain",padding:"12px 16px 16px"}}>
        <div style={{fontSize:12,color:C.label,fontWeight:700,marginBottom:8}}>WHAT’S WRONG?</div>
        <div role="radiogroup" aria-label="Reason" style={{display:"flex",flexDirection:"column",gap:8,marginBottom:12}}>
          {GROUP_REPORT_REASONS[content?"content":"group"].map(r=>{const on=reason===r;return <button key={r} role="radio" aria-checked={on} onClick={()=>setReason(r)} style={{textAlign:"left",padding:"12px 12px",borderRadius:8,border:"1.5px solid "+(on?C.red:C.border),background:on?C.redBg:C.surface,color:on?C.red:C.text,fontSize:14,fontWeight:on?700:600,cursor:"pointer"}}>{r}</button>;})}
        </div>
        {inGroup&&!othersRun?<div style={{fontSize:13,color:C.textSub,lineHeight:1.45,marginBottom:12}}>They’re the only one running this group, so this goes to ClimbMatch’s safety team.</div>:null}
        {othersRun?<div style={{marginBottom:12}}>
          <div style={{fontSize:12,color:C.label,fontWeight:700,marginBottom:8}}>SEND IT TO</div>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {desk(toMods,setWantMods,"This group’s moderators","They can take it down and remove the member.")}
            {desk(toApp,setWantApp,"ClimbMatch’s safety team","For harassment, threats, or anything unsafe.")}
          </div>
          {!toMods&&!toApp?<div role="alert" style={{fontSize:12,color:C.red,marginTop:8}}>Pick at least one.</div>:null}
        </div>:null}
        <textarea aria-label="Anything else we should know? (optional)" value={detail} maxLength={1000} onChange={e=>setDetail(e.target.value)} rows={3} placeholder="Anything else we should know? (optional)" style={{width:"100%",boxSizing:"border-box",padding:"12px 12px",borderRadius:8,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:14,outline:"none",resize:"vertical",fontFamily:"inherit"}}/>
        <button disabled={!ready} onClick={()=>{void send();}} style={{width:"100%",marginTop:12,padding:"12px",borderRadius:8,border:"none",background:ready?C.redSolid:C.surface,color:ready?C.onSolid:C.textMuted,fontSize:16,fontWeight:700,cursor:ready?"pointer":"default"}}>{busy?"Sending…":"Send report"}</button>
      </div>
    </div>
  </PopupFrame>;
}
