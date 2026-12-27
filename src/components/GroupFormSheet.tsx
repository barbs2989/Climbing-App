import { useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { C, pubNameRow } from "../../ClimbMatchCore.jsx";
import { knotHead } from "../../lib/accents.js";
import { SOLID_LEDGE } from "../../lib/buttonStyles.js";
import { removeUnusedPhotoFiles } from "../../lib/db";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import { POP_CLOSE, POP_REMOVE } from "../../lib/popupChrome.js";
import useGroupFormActions from "../../lib/useGroupFormActions.js";
import GroupCustomizeFields from "./GroupCustomizeFields.tsx";
import type { GroupCustomizeDraft } from "./GroupCustomizeFields.tsx";
import GroupJoinQuestionsEditor from "./GroupJoinQuestionsEditor.tsx";
import type { GroupJoinQuestionsEditorProps } from "./GroupJoinQuestionsEditor.tsx";
import GroupPhotoFields from "./GroupPhotoFields.tsx";
import GroupPlaceFields from "./GroupPlaceFields.tsx";
import type { GroupPlaceDraft } from "./GroupPlaceFields.tsx";
import PopupFrame from "./PopupFrame.tsx";

type GroupFormQuestion = GroupJoinQuestionsEditorProps["qs"][number];
interface GroupFormRule { title?: string; details?: string }
/** The form as typed. The place and the "Make it yours" sections own their parts of it. */
export interface GroupFormDraft extends GroupPlaceDraft, GroupCustomizeDraft {
  /** Set: the form edits this group's settings instead of creating one. */
  editId?: string;
  name: string;
  disciplines?: string[];
  blurb?: string;
  visibility?: string;
  policy?: string;
  eventPolicy?: string;
  invitePolicy?: string;
  questions?: GroupFormQuestion[];
  rules?: GroupFormRule[];
  avatarUrl?: string;
  coverUrl?: string;
  /** Why it could not be saved; anything typed clears it. */
  err?: string;
  busy?: boolean;
  /** A picture is on its way up: Save waits for it. */
  photoBusy?: boolean;
  [k: string]: unknown;
}
interface GroupFormGroup { id: string; name: string; _db?: boolean; ownerId?: string | number | null; memberIds?: string[] }
type GroupFormActions = Parameters<typeof useGroupFormActions>[0];
export interface GroupFormSheetProps extends Pick<GroupFormActions, "setCreatedGroups" | "setJoinedGroups" | "setGroupVis" | "myGroupsQ" | "closeGroupPage" | "showToast" | "save" | "uid"> {
  draft: GroupFormDraft;
  setGroupForm: (next: GroupFormDraft | null | ((f: GroupFormDraft | null) => GroupFormDraft | null)) => void;
  /** The group being edited; null for a new one. */
  group: GroupFormGroup | null;
  /** The members' profiles where they are to hand: who the group can be handed over to, by name. */
  memberProfiles: Array<{ id: string }>;
}

const GROUP_FORM_DISCIPLINES=["Sport","Trad","Bouldering","Alpine","Ice","Mixed","Scrambling","Mountaineering"];
const GROUP_FORM_RULES_MAX=10;
interface GroupFormChoice { value: string; label: string; line?: string }
const GROUP_FORM_VISIBILITY: GroupFormChoice[]=[
  {value:"public",label:"Public",line:"Listed in Discover. Anyone can see how many members it has; only members read the discussion."},
  {value:"private",label:"Private",line:"Hidden from search. Only people you or a moderator invite can find it or join."},
];
const GROUP_FORM_JOINING: GroupFormChoice[]=[
  {value:"open",label:"Open to all",line:"Anyone can join instantly."},
  {value:"approval",label:"Approval required",line:"You and your moderators review every request — with your questions, if you add any — before they’re in."},
];
const GROUP_FORM_INVITERS: GroupFormChoice[]=[{value:"members",label:"Any member"},{value:"mods",label:"Moderators only"}];
const GROUP_FORM_EVENT_MAKERS: GroupFormChoice[]=[{value:"anyone",label:"Any member"},{value:"mods",label:"Moderators only"}];

/** A section's heading. 24px between sections, 8px from a label to its own field: a label sits closer to what it names than
 *  to the section above, or the form reads as one run of fields. The first section opens at 12, under the sheet's header. */
const groupFormHeading=(title: string,sub?: string,first?: boolean): ReactNode=><div>
  <div style={{fontFamily:FONT_DISPLAY,fontSize:18,lineHeight:1.15,fontWeight:600,color:C.text,textTransform:"uppercase",letterSpacing:0.7,marginBottom:sub?4:8,marginTop:first?12:24}}>{title}</div>
  {sub?<div style={{fontSize:12,color:C.textMuted,marginBottom:8,lineHeight:1.45}}>{sub}</div>:null}
</div>;

/* CREATE A GROUP, and since 0258 also its SETTINGS: the same fields. Who can find it is asked up front -- a private group
   had to be created public and flipped, a window in which it was listed for everybody. */
export default function GroupFormSheet({draft,setGroupForm,group,memberProfiles,uid,setCreatedGroups,setJoinedGroups,setGroupVis,myGroupsQ,closeGroupPage,showToast,save}: GroupFormSheetProps){
  const {submit,deleteGroup,handOver}=useGroupFormActions({uid,draft,group,setGroupForm,setCreatedGroups,setJoinedGroups,setGroupVis,myGroupsQ,closeGroupPage,showToast,save});
  /* an upload can finish after the form closed: a closed form stays closed */
  const change=(patch: Partial<GroupFormDraft>)=>setGroupForm(f=>f?{...f,...patch}:f);
  const edit=(patch: Partial<GroupFormDraft>)=>change({...patch,err:""});

  const isOwner=!!group&&(group._db?!!uid&&group.ownerId===uid:group.ownerId===0);
  const isPrivate=(draft.visibility||"public")==="private";
  const disciplines=draft.disciplines||[];
  const rules=draft.rules||[];
  const changeRule=(i: number,patch: GroupFormRule)=>edit({rules:rules.map((r,j)=>j===i?{...r,...patch}:r)});
  const questions=draft.questions||[];
  const ready=!!draft.name.trim()&&!draft.busy&&!draft.photoBusy;
  const close=()=>{
    /* closed without saving: photos uploaded into this draft go; the group's own are kept (0688) */
    if(!draft.busy)void removeUnusedPhotoFiles([draft.avatarUrl,draft.coverUrl]);
    setGroupForm(null);
  };

  const input: CSSProperties={width:"100%",boxSizing:"border-box",padding:"12px 12px",borderRadius:12,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:14,outline:"none"};
  const longInput: CSSProperties={...input,resize:"vertical",fontFamily:"inherit"};
  const pill=(on: boolean): CSSProperties=>({flex:1,padding:"8px 12px",borderRadius:8,border:"1.5px solid "+(on?C.brand:C.border),background:on?"transparent":C.card,color:on?C.text:C.textSub,fontSize:12,fontWeight:700,cursor:"pointer"});
  /* choices with a line under each, one per row */
  const choices=(list: GroupFormChoice[],picked: string,pick: (value: string) => void)=><div style={{display:"flex",flexDirection:"column",gap:8}}>
    {list.map(c=>{const on=picked===c.value;return <button key={c.value} onClick={()=>pick(c.value)} aria-current={on?"true":undefined} style={{textAlign:"left",padding:"12px 12px",borderRadius:12,border:"1.5px solid "+(on?C.brand:C.border),background:on?"transparent":C.surface,cursor:"pointer"}}>
      <div style={{fontSize:14,fontWeight:700,color:on?C.onSolid:C.text}}>{c.label}</div>
      <div style={{fontSize:12,color:C.textMuted,marginTop:2,lineHeight:1.4}}>{c.line}</div>
    </button>;})}
  </div>;
  /* two short choices, side by side */
  const eitherOr=(list: GroupFormChoice[],picked: string,pick: (value: string) => void)=><div style={{display:"flex",gap:8}}>
    {list.map(c=>{const on=picked===c.value;return <button key={c.value} onClick={()=>pick(c.value)} aria-current={on?"true":undefined} style={{flex:1,textAlign:"center",padding:"12px",borderRadius:8,border:"1.5px solid "+(on?C.brand:C.border),background:on?"transparent":C.surface,color:C.text,fontSize:13,fontWeight:700,cursor:"pointer"}}>{c.label}</button>;})}
  </div>;
  const H=groupFormHeading;

  return <PopupFrame C={C} kind="sheet" z={830} onClick={close} role="dialog" aria-modal="true" aria-label={group?"Group settings":"Group details"}>
    <div onClick={e=>e.stopPropagation()} style={{background:C.bg,width:"100%",maxWidth:520,maxHeight:"90vh",borderRadius:"16px 16px 0 0",border:"1px solid "+C.border,display:"flex",flexDirection:"column"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 16px",borderBottom:"1px solid "+C.borderLight}}>
        <div style={{fontSize:16,fontWeight:700,...knotHead(C.brand)}}>{group?"Group settings":"Create a group"}</div>
        <button onClick={close} aria-label="Close" style={POP_CLOSE}>✕</button>
      </div>
      <div style={{flex:"1 1 auto",minHeight:0,overflowY:"auto",overscrollBehavior:"contain",padding:"4px 16px 16px"}}>
        {H("Group name",undefined,true)}
        <input aria-label="Group name" value={draft.name} onChange={e=>change({name:e.target.value})} placeholder="e.g. Cottonwood Dawn Patrol" style={input}/>
        <GroupPlaceFields H={H} INP={input} draft={draft} onChange={change}/>

        {H("Photos","Optional. Without them the group is drawn from its name.")}
        <GroupPhotoFields name={draft.name} avatarUrl={draft.avatarUrl||""} coverUrl={draft.coverUrl||""} uid={uid||null} showToast={showToast} onBusy={photoBusy=>change({photoBusy})} onChange={change}/>

        {H("Make it yours","Optional. A colour, a banner, a welcome note, links and what to call moderators.")}
        <GroupCustomizeFields draft={draft} onChange={patch=>edit({...patch})}/>

        {H("Disciplines","Pick any your group climbs — no single focus required.")}
        <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
          {GROUP_FORM_DISCIPLINES.map(d=>{const on=disciplines.indexOf(d)>=0;return <button key={d} onClick={()=>change({disciplines:on?disciplines.filter(x=>x!==d):disciplines.concat([d])})} aria-pressed={on} style={{padding:"8px 12px",borderRadius:20,border:"1.5px solid "+(on?C.brand:C.border),background:on?"transparent":C.surface,color:C.text,fontSize:13,fontWeight:700,cursor:"pointer"}}>{d}</button>;})}
        </div>

        {H("About")}
        <textarea aria-label="What is this group about? Who is it for?" value={draft.blurb||""} onChange={e=>change({blurb:e.target.value})} rows={3} placeholder="What is this group about? Who is it for?" style={{...longInput,display:"block"}}/>

        {H("Who can find it?")}
        {choices(GROUP_FORM_VISIBILITY,isPrivate?"private":"public",visibility=>edit({visibility}))}
        {isPrivate?<div style={{fontSize:12,color:C.textMuted,lineHeight:1.5,marginTop:8}}>A private group is invite only, so there is no join request to approve — invite people from the group’s page.</div>:<div>
          {H("Who can join?")}
          {choices(GROUP_FORM_JOINING,draft.policy||"open",policy=>edit({policy}))}
        </div>}
        {/* MEMBERSHIP QUESTIONS (0258), for a group that approves its members; read only by its organizer and moderators. */}
        {!isPrivate&&draft.policy==="approval"?<GroupJoinQuestionsEditor H={H} INP={input} pill={pill} qs={questions} setGroupForm={setGroupForm as GroupJoinQuestionsEditorProps["setGroupForm"]} setQ={(i,patch)=>edit({questions:questions.map((q,j)=>j===i?{...q,...patch}:q)})}/>:null}

        {H("Group rules","Optional, up to 10. Everyone joining sees them and has to agree first.")}
        {rules.map((r,i)=><div key={i} style={{background:C.surface,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginBottom:8}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
            <span style={{fontSize:12,fontWeight:800,color:C.label,textTransform:"uppercase",letterSpacing:0.3}}>{"Rule "+(i+1)}</span>
            <button onClick={()=>edit({rules:rules.filter((_,j)=>j!==i)})} aria-label={"Remove rule "+(i+1)} style={POP_REMOVE}>✕</button>
          </div>
          <input aria-label={"Rule "+(i+1)} value={r.title||""} maxLength={100} onChange={e=>changeRule(i,{title:e.target.value})} placeholder="e.g. Helmets on, always" style={input}/>
          <textarea aria-label={"Details for rule "+(i+1)+" (optional)"} value={r.details||""} maxLength={600} onChange={e=>changeRule(i,{details:e.target.value})} rows={2} placeholder="Details (optional)" style={{...longInput,marginTop:8}}/>
        </div>)}
        {rules.length<GROUP_FORM_RULES_MAX?<button onClick={()=>edit({rules:rules.concat([{title:"",details:""}])})} style={{width:"100%",padding:"12px",borderRadius:8,border:"1.5px dashed "+C.border,background:"transparent",color:C.blue,fontSize:13,fontWeight:700,cursor:"pointer"}}>+ Add a rule</button>:null}

        {H("Who can invite people?")}
        {eitherOr(GROUP_FORM_INVITERS,draft.invitePolicy||"members",invitePolicy=>change({invitePolicy}))}
        {H("Who can create events?")}
        {eitherOr(GROUP_FORM_EVENT_MAKERS,draft.eventPolicy||"anyone",eventPolicy=>change({eventPolicy}))}
        <div style={{fontSize:12,color:C.textMuted,marginTop:8,lineHeight:1.4}}>{(draft.eventPolicy||"anyone")==="mods"?"Only you and your moderators can put a meetup on the group’s calendar.":"Any member can put a meetup on the group’s calendar, and you can cancel one."}</div>

        {group?null:<div style={{fontSize:12,color:C.textSub,lineHeight:1.5,padding:"12px 0 16px",marginTop:24,borderBottom:"1px solid "+C.borderLight}}>Every member stays visible, and group activity is group-visible — ClimbMatch never hides a group behind private one-to-one contact. You can remove or report members at any time.</div>}
        {draft.err?<div role="alert" style={{fontSize:13,color:C.red,fontWeight:600,marginTop:12,lineHeight:1.45}}>{draft.err}</div>:null}
        <button disabled={!ready} onClick={submit} style={{width:"100%",marginTop:16,padding:"12px",borderRadius:8,border:"none",background:ready?C.actionSolid:C.surface,boxShadow:ready?SOLID_LEDGE(C):"none",color:ready?C.onSolid:C.textMuted,fontSize:16,fontWeight:700,cursor:ready?"pointer":"default"}}>{draft.busy?"Creating…":draft.photoBusy?"Uploading photo…":group?"Save settings":"Create group"}</button>

        {group&&group._db&&isOwner?<GroupHandOver members={(group.memberIds||[]).filter(id=>id!==uid)} profiles={memberProfiles} input={input} onHandOver={handOver}/>:null}
        {isOwner?<button onClick={deleteGroup} style={{width:"100%",marginTop:12,padding:"12px",borderRadius:8,border:"1px solid "+C.red,background:"transparent",color:C.red,fontSize:14,fontWeight:700,cursor:"pointer"}}>Delete this group</button>:null}
      </div>
    </div>
  </PopupFrame>;
}

interface GroupHandOverProps { members: string[]; profiles: Array<{ id: string }>; input: CSSProperties; onHandOver: (member: { id: string; name: string }) => void }
/* The owner's way out of a group they do not want to delete: pick the member who takes it over. */
function GroupHandOver({members,profiles,input,onHandOver}: GroupHandOverProps){
  const [picked,setPicked]=useState("");
  if(!members.length)return null;
  const people=members.map(id=>{const profile=profiles.find(x=>x.id===id);return {id,name:(profile&&pubNameRow(profile))||"A member"};});
  const chosen=people.find(x=>x.id===picked);
  return <div style={{marginTop:16,paddingTop:16,borderTop:"1px solid "+C.borderLight}}>
    <div style={{fontSize:13,fontWeight:800,color:C.text,marginBottom:4}}>Hand the group over</div>
    <div style={{fontSize:12,color:C.textMuted,lineHeight:1.45,marginBottom:8}}>They become the owner; you stay on as a moderator.</div>
    <div style={{display:"flex",gap:8}}>
      <select aria-label="Member to make the owner" value={picked} onChange={e=>setPicked(e.target.value)} style={{...input,flex:1}}>
        <option value="">Choose a member…</option>
        {people.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      <button disabled={!chosen} onClick={()=>{if(chosen)onHandOver(chosen);}} style={{flexShrink:0,padding:"12px 16px",borderRadius:8,border:"1px solid "+C.border,background:chosen?C.surface:C.card,color:chosen?C.text:C.textMuted,fontSize:14,fontWeight:700,cursor:chosen?"pointer":"default"}}>Hand over</button>
    </div>
  </div>;
}
