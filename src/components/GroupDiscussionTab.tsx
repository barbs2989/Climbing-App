import FirstFew from "./FirstFew.tsx";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import { SOLID_LEDGE } from "../../lib/buttonStyles.js";
import { GROUP_FEED_MAX, closeGroupReport, deleteGroupPost, removeGroupComment, uploadLogPhoto, createGroupPost } from "../../lib/db";
import { C, pubName, pubFirst, ME, mentionToken, photoAlt } from "../../ClimbMatchCore.jsx";
import { askConfirm } from "../../lib/ConfirmSheet.jsx";
import Av from "./Av.tsx";
import { clickable } from "../../lib/clickable";
import { POP_REMOVE_MEDIA } from "../../lib/popupChrome.js";
import PhotoAltField from "./PhotoAltField.tsx";
import { GROUP_TOPICS } from "../../lib/groupRules.js";
import ActionIcon from "./ActionIcon.tsx";
import LoadingRows from "./LoadingRows.tsx";
import { useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";

/** How many unpinned posts the Discussion draws before "Show more posts" (owner note 2026-11-26, "the screen
    freezes when I click on groups that I have joined"). Every post was drawn at once: at 150 posts the tab built
    ~5,000 elements and 729 buttons in one go and held the screen 1.5-2.9 s on a desktop
    (scripts/oneoff/probe-group-open-freeze.mjs). Facebook groups and Meetup's discussions both load a page at a time. */
export const GROUP_POSTS_PAGE = 10;

/** An id: a profile uuid on a stored group, a number on an example one. */
type GroupDiscussionTabId = string | number;
/** Someone who can be named in the feed. */
interface GroupDiscussionTabPerson { id: GroupDiscussionTabId; name: string; avatar?: string; [k: string]: unknown }
/** The group, as the Discussion tab reads it. */
interface GroupDiscussionTabGroup { id: string; _db?: boolean; ownerId?: GroupDiscussionTabId | null }
/** A post in the feed. */
interface GroupDiscussionTabPost {
  id: GroupDiscussionTabId;
  authorId?: GroupDiscussionTabId;
  text?: string;
  date?: string;
  createdAt?: string;
  photos?: string[];
  photoAlts?: Record<string, string>;
  reactions?: Record<string, unknown>;
  pinned?: boolean;
  pinnedAt?: string | null;
  edited?: boolean;
  topic?: string | null;
  [k: string]: unknown;
}
/** A report a member filed to the group's managers. */
interface GroupDiscussionTabReport {
  id: string;
  group_id: string;
  target_kind: string;
  target_id?: string | null;
  reported_user?: GroupDiscussionTabId | null;
  reason: string;
  snapshot?: string | null;
  detail?: string | null;
}
/** A topic chip. */
interface GroupDiscussionTabTopic { k: string | null; l: string }
/** The remove-member sheet's draft, opened from a report. */
interface GroupDiscussionTabAction { kind: string; groupId: string; userId: GroupDiscussionTabId | null | undefined; name: string; targetIsMod: boolean; db: boolean; ban: boolean; reason: string; reportId: string; busy: boolean }
/** A live read; only what this tab reads. */
interface GroupDiscussionTabQuery<T = unknown> { data?: T | null; isError?: boolean; refetch?: () => unknown }

/* _gpt==="discussion"? — the body of that branch of App, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from App is a prop of the same name. */
export interface GroupDiscussionTabProps {
  /** Today, as the example posts date themselves. */
  TODAY: string;
  /** Resolves a member id to the person to show, on a stored group. */
  _asMember: (id: GroupDiscussionTabId) => GroupDiscussionTabPerson | null | undefined;
  /** How many photos one post may carry. */
  _phMax: number;
  /** The topics that at least one post carries. */
  _presentTopics: GroupDiscussionTabTopic[];
  /** The posts after blocked authors are hidden. */
  _shown: GroupDiscussionTabPost[];
  /** The topic filter in force; null shows all. */
  _tf: string | null;
  cl: GroupDiscussionTabGroup;
  cmRefetch: (() => unknown) | undefined;
  /** The @-mention being typed at the end of the draft, with the people it could mean. */
  composerMention: { frag: string; matches: GroupDiscussionTabPerson[] } | null | undefined;
  groupAnyPerson: (id: GroupDiscussionTabId) => GroupDiscussionTabPerson | null | undefined;
  /** Alt text for each attached photo, keyed by its url. */
  groupComposerAlts: Record<string, string>;
  groupComposerPhotos: string[];
  groupDraft: string;
  groupDraftTopic: string | null;
  /** The posts are still being read: say so, never "No posts yet". */
  feedPending: boolean;
  /** A read these posts come from failed. */
  feedUnavailable: boolean;
  groupFeedQ: GroupDiscussionTabQuery;
  groupFeedSort: string;
  groupReportsQ: GroupDiscussionTabQuery<GroupDiscussionTabReport[]>;
  isCreator: boolean;
  isMod: boolean;
  joined: boolean;
  membObjs: GroupDiscussionTabPerson[];
  modIds: Array<GroupDiscussionTabId | null | undefined>;
  notifyMentions: (text: string, people: GroupDiscussionTabPerson[], ctx: { group: string }) => void;
  pinnedPosts: GroupDiscussionTabPost[];
  posts: GroupDiscussionTabPost[];
  renderPost: (po: GroupDiscussionTabPost) => ReactNode;
  restPosts: GroupDiscussionTabPost[];
  /** A shared post's id while the app is scrolling to it: the page grows to include it. */
  focusPostId?: GroupDiscussionTabId | null;
  setGroupComposerAlts: Dispatch<SetStateAction<Record<string, string>>>;
  setGroupComposerPhotos: Dispatch<SetStateAction<string[]>>;
  setGroupDraft: Dispatch<SetStateAction<string>>;
  setGroupDraftTopic: Dispatch<SetStateAction<string | null>>;
  setGroupFeedSort: Dispatch<SetStateAction<string>>;
  setGroupPosts: Dispatch<SetStateAction<Record<string, GroupDiscussionTabPost[]>>>;
  setGroupTopicFilter: Dispatch<SetStateAction<string | null>>;
  setMemberAction: Dispatch<SetStateAction<GroupDiscussionTabAction | null>>;
  showToast: (msg: string) => void;
  uid: string | null | undefined;
}

export default function GroupDiscussionTab({feedPending,feedUnavailable,focusPostId,TODAY,_asMember,_phMax,_presentTopics,_shown,_tf,cl,cmRefetch,composerMention,groupAnyPerson,groupComposerAlts,groupComposerPhotos,groupDraft,groupDraftTopic,groupFeedQ,groupFeedSort,groupReportsQ,isCreator,isMod,joined,membObjs,modIds,notifyMentions,pinnedPosts,posts,renderPost,restPosts,setGroupComposerAlts,setGroupComposerPhotos,setGroupDraft,setGroupDraftTopic,setGroupFeedSort,setGroupPosts,setGroupTopicFilter,setMemberAction,showToast,uid}: GroupDiscussionTabProps){
  // Posts on their way (photos upload first, which can take a while): the box empties on the tap, so this says where they went.
  const [sending,setSending]=useState<Record<string, number>>({});
  const bump=function(n: number){setSending(function(p){return Object.assign({},p,{[cl.id]:Math.max(0,(p[cl.id]||0)+n)});});};
  // Kept per group, so another group's Discussion starts at the first page again.
  const [page,setPage]=useState<{gid: string; n: number}>({gid:cl.id,n:GROUP_POSTS_PAGE});
  const _focusAt=focusPostId==null?-1:restPosts.findIndex(function(po){return String(po.id)===String(focusPostId);});
  const _limit=Math.max(page.gid===cl.id?page.n:GROUP_POSTS_PAGE,_focusAt+1);
  // A link to a PINNED post opens the pinned fold the same way: the third pin onward is not drawn until it is open,
  // so the link found nothing to scroll to and said the post could not be found.
  const [pinsOpen,setPinsOpen]=useState(false);
  if(!pinsOpen&&focusPostId!=null&&pinnedPosts.some(function(po){return String(po.id)===String(focusPostId);}))setPinsOpen(true);
  // ...and KEEPS it once the link is done, or the post would vanish from under the reader. React's own pattern
  // for state that follows a prop: set during render, guarded so it settles on the next pass.
  if(page.gid!==cl.id||page.n<_limit)setPage({gid:cl.id,n:_limit});
  const _restShown=restPosts.slice(0,_limit);const _restLeft=restPosts.length-_restShown.length;
  return <div>{isMod&&cl._db?(function(){/* REPORTED, for this group's organizer and moderators (0260): what members reported to THEM, with what they saw. The reporter is not shown. */const reps=((groupReportsQ.data)||[]).filter(function(r){return r.group_id===cl.id;});if(!reps.length&&!groupReportsQ.isError)return null;const close=function(r: GroupDiscussionTabReport,st: string,msg: string){closeGroupReport(r.id,st).then(function(){if(groupReportsQ.refetch)groupReportsQ.refetch();showToast(msg);}).catch(function(){showToast("Couldn’t update that report — try again.");});};return <div style={{marginBottom:16}}><div style={{fontFamily:FONT_DISPLAY,fontSize:18,lineHeight:1.15,fontWeight:600,color:C.text,textTransform:"uppercase",letterSpacing:0.7,marginBottom:8}}>{groupReportsQ.isError?"Reported":"Reported · "+reps.length}</div>{groupReportsQ.isError?<div style={{fontSize:12,color:C.textMuted}}>Couldn’t load reports just now — try again in a moment.</div>:<FirstFew items={reps} first={3} noun="reported posts">{function(r){const who=r.reported_user?(r.reported_user===uid?null:(groupAnyPerson(r.reported_user)||_asMember(r.reported_user))):null;/* "Already removed" only when the whole feed was read: a failed or unfinished read, or a post older than the newest the app loads, is not a removed one, and hiding Remove post would leave it up. */const _feedUnavailable=!!groupFeedQ.isError;const _feedWhole=Array.isArray(groupFeedQ.data)&&groupFeedQ.data.length<GROUP_FEED_MAX;const gone=r.target_kind==="post"&&!_feedUnavailable&&_feedWhole&&!posts.some(function(x){return x.id===r.target_id;});return <div key={r.id} style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 12px",marginBottom:8}}><div style={{fontSize:12,fontWeight:800,color:C.text}}>{(r.target_kind==="comment"?"Comment":r.target_kind==="member"?"Member":"Post")+" · "+r.reason}</div>{who?<div style={{fontSize:12,color:C.textMuted,marginTop:2}}>{"By "+pubName(who)}</div>:null}{r.snapshot?<div style={{fontSize:13,color:C.textSub,background:C.surface,borderRadius:8,padding:"8px 8px",marginTop:8,whiteSpace:"pre-wrap",wordBreak:"break-word"}}>{"“"+r.snapshot+"”"}</div>:null}{r.detail?<div style={{fontSize:12,color:C.textMuted,marginTop:8}}>{"Their note: "+r.detail}</div>:null}{gone?<div style={{fontSize:12,color:C.textMuted,marginTop:8}}>That post has already been removed.</div>:null}<div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}}>{r.target_kind==="post"&&!gone?<button onClick={function(){askConfirm({title:"Remove this post?",body:"It’s removed for everyone in the group, with its comments.",confirmLabel:"Remove post"}).then(function(ok){if(!ok)return;deleteGroupPost(r.target_id).then(function(){if(groupFeedQ.refetch)groupFeedQ.refetch();close(r,"resolved","Post removed — report closed");}).catch(function(){showToast("Couldn’t remove that post — try again.");});});}} style={{padding:"8px 12px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.text,fontSize:12,fontWeight:700,cursor:"pointer"}}>Remove post</button>:null}{r.target_kind==="comment"&&r.target_id?<button onClick={function(){askConfirm({title:"Remove this comment?",confirmLabel:"Remove comment"}).then(function(ok){if(!ok)return;removeGroupComment(r.target_id).then(function(){if(cmRefetch)cmRefetch();close(r,"resolved","Comment removed — report closed");}).catch(function(){showToast("Couldn’t remove that comment — try again.");});});}} style={{padding:"8px 12px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.text,fontSize:12,fontWeight:700,cursor:"pointer"}}>Remove comment</button>:null}{r.reported_user&&r.reported_user!==uid&&r.reported_user!==cl.ownerId&&(isCreator||modIds.indexOf(r.reported_user)<0)?<button onClick={function(){setMemberAction({kind:"remove",groupId:cl.id,userId:r.reported_user,name:who?pubFirst(who):"this member",targetIsMod:modIds.indexOf(r.reported_user)>=0,db:true,ban:true,reason:r.reason,reportId:r.id,busy:false});}} style={{padding:"8px 12px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.text,fontSize:12,fontWeight:700,cursor:"pointer"}}>Remove or ban</button>:null}<button onClick={function(){close(r,"dismissed","Report dismissed");}} style={{padding:"8px 12px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.text,fontSize:12,fontWeight:700,cursor:"pointer"}}>Dismiss</button></div></div>;}}</FirstFew>}</div>;})():null}{joined?<div style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,padding:"12px 16px",marginBottom:16}}>{/* TOPIC chips sit right above the text box and are always shown, so the box never jumps down as you start typing (owner, 2026-11-11). */}<div role="group" aria-label="Topic (optional)" className="cm-hscroll" style={{display:"flex",gap:8,overflowX:"auto",marginBottom:8,paddingBottom:2}}>{GROUP_TOPICS.map(function(t){const on=groupDraftTopic===t.k;return <button key={t.k} aria-pressed={on} onClick={function(){setGroupDraftTopic(on?null:t.k);}} style={{flexShrink:0,padding:"8px 12px",borderRadius:20,border:"1px solid "+(on?C.brand:C.border),background:on?"transparent":C.surface,color:on?C.text:C.textSub,fontSize:12,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>{t.l}</button>;})}</div><div style={{display:"flex",alignItems:"flex-start",gap:12}}><Av src={ME.avatar} size={36}/><textarea aria-label="Post to the group" value={groupDraft} onChange={e=>setGroupDraft(e.target.value)} placeholder="Write something…" rows={(groupDraft||groupComposerPhotos.length)?3:1} style={{flex:1,minWidth:0,boxSizing:"border-box",padding:"9px 16px",borderRadius:(groupDraft||groupComposerPhotos.length)?12:20,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:14,lineHeight:1.4,outline:"none",resize:"vertical",fontFamily:"inherit"}}/></div>{composerMention?<div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:8}}>{composerMention.matches.map(function(m){return <span key={m.id} {...clickable(()=>setGroupDraft(function(t){return t.slice(0,t.length-composerMention.frag.length)+"@"+mentionToken(m)+" ";}))} style={{fontSize:12,fontWeight:700,color:C.text,background:"transparent",border:"1px solid "+C.border,borderRadius:20,padding:"4px 12px",cursor:"pointer"}}>{m.name}</span>;})}</div>:null}{groupComposerPhotos.length?<div style={{marginTop:8}}>{groupComposerPhotos.map(function(u,i){return <div key={u} style={{display:"flex",gap:12,alignItems:"flex-start",marginBottom:8}}><div style={{position:"relative",width:56,height:56,flexShrink:0}}><img loading="lazy" decoding="async" src={u} alt={photoAlt(groupComposerAlts[u],"Photo "+(i+1)+" for this post")} style={{width:56,height:56,objectFit:"cover",borderRadius:8}}/><button onClick={()=>setGroupComposerPhotos(function(p){return p.filter(function(_,ix){return ix!==i;});})} aria-label={"Remove photo "+(i+1)} style={Object.assign({},POP_REMOVE_MEDIA,{position:"absolute",top:-8,right:-8})}>✕</button></div><div style={{flex:1,minWidth:0}}><PhotoAltField value={groupComposerAlts[u]} hint={i===0} label={groupComposerPhotos.length>1?"Describe photo "+(i+1)+" (optional)":undefined} onChange={function(v){setGroupComposerAlts(function(pa){return Object.assign({},pa,{[u]:v});});}}/></div></div>;})}</div>:null}<div style={{display:"flex",alignItems:"center",gap:12,marginTop:12,paddingTop:8,borderTop:"1px solid "+C.borderLight}}>{(function(){const room=_phMax-groupComposerPhotos.length;return <label style={{display:"flex",alignItems:"center",gap:8,fontSize:13,fontWeight:700,color:room>0?C.textSub:C.textMuted,cursor:room>0?"pointer":"default",padding:"8px 4px"}}><ActionIcon name="camera" size={18} color={room>0?C.textSub:C.textMuted}/><span>{groupComposerPhotos.length?("Photos · "+groupComposerPhotos.length+" of "+_phMax):"Photo"}</span><input type="file" accept="image/*" multiple disabled={room<=0} className="cm-file-input" onChange={function(e){let files=Array.from(e.target.files||[]);e.target.value="";if(files.length>room){showToast("A post can have up to "+_phMax+" photos"+(room>0?" — added the first "+room:""));files=files.slice(0,Math.max(0,room));}if(!files.length)return;setGroupComposerPhotos(function(p){return p.concat(files.map(function(f){return URL.createObjectURL(f);})).slice(0,_phMax);});}}/></label>;})()}<span style={{flex:1}}/><button disabled={!groupDraft.trim()} onClick={()=>{if(!groupDraft.trim())return;/* A REAL group: photos are uploaded first (a blob: URL opens in this tab only), then the post is written and the feed re-read. A failure puts the draft back. */if(cl._db){if(!uid){showToast("Sign in to post in this group.");return;}const _pb=groupDraft.trim(),_pd=groupDraft,_pp=groupComposerPhotos.slice(),_pa=groupComposerAlts,_pt=groupDraftTopic;setGroupDraft("");setGroupComposerPhotos([]);setGroupComposerAlts({});setGroupDraftTopic(null);bump(1);Promise.all(_pp.map(function(u,i){return /^blob:/.test(u)?fetch(u).then(function(r){return r.blob();}).then(function(b){return uploadLogPhoto(new File([b],"group-photo-"+i+".jpg",{type:b.type||"image/jpeg"}));}).then(function(url){return {from:u,to:url};}):Promise.resolve({from:u,to:u});})).then(function(m){const urls=m.map(function(x){return x.to;}).filter(function(u){return typeof u==="string"&&/^https?:/.test(u);});const alts: Record<string, string>={};m.forEach(function(x){const a=String(_pa[x.from]||"").trim();if(a&&x.to)alts[x.to]=a.slice(0,300);});return createGroupPost(cl.id,uid,_pb,urls,alts,_pt);}).then(function(){notifyMentions(_pd,membObjs,{group:cl.id});return groupFeedQ.refetch?groupFeedQ.refetch():undefined;}).catch(function(){/* back into THIS group’s box, ahead of anything typed since */setGroupDraft(function(t){return t.trim()?_pd+"\n\n"+t:_pd;});setGroupComposerPhotos(function(p){return _pp.concat(p).slice(0,_phMax);});setGroupComposerAlts(function(p){return Object.assign({},_pa,p);});setGroupDraftTopic(function(t){return t||_pt;});showToast("Couldn’t post that — it’s back in the box. Try again.");}).then(function(){bump(-1);});return;}const np: GroupDiscussionTabPost={id:"up"+Date.now(),authorId:0,text:groupDraft.trim(),date:TODAY,createdAt:new Date().toISOString(),photos:groupComposerPhotos.slice(),photoAlts:(function(){const o: Record<string, string>={};groupComposerPhotos.forEach(function(u){const a=String(groupComposerAlts[u]||"").trim();if(a)o[u]=a.slice(0,300);});return o;})(),reactions:{},pinned:false,pinnedAt:null,edited:false,topic:groupDraftTopic||null};setGroupDraftTopic(null);setGroupPosts(function(p){const o: Record<string, GroupDiscussionTabPost[]>={};Object.keys(p).forEach(function(k){o[k]=p[k];});o[cl.id]=[np].concat(p[cl.id]||[]);return o;});notifyMentions(groupDraft,membObjs,{group:cl.id});setGroupDraft("");setGroupComposerPhotos([]);setGroupComposerAlts({});}} style={{padding:"8px 16px",borderRadius:8,border:"none",background:groupDraft.trim()?C.actionSolid:C.surface,boxShadow:(groupDraft.trim())?SOLID_LEDGE(C):"none",color:groupDraft.trim()?C.onSolid:C.textMuted,fontSize:14,fontWeight:700,cursor:groupDraft.trim()?"pointer":"default"}}>Post</button></div>{(sending[cl.id]||0)>0?<div role="status" style={{fontSize:12,color:C.textMuted,marginTop:8}}>Posting…</div>:null}</div>:<div style={{fontSize:12,color:C.textMuted,marginBottom:16,fontStyle:"italic"}}>Join the group to post and reply.</div>}{_presentTopics.length?<div className="cm-hscroll" role="group" aria-label="Filter posts by topic" style={{display:"flex",gap:8,overflowX:"auto",marginBottom:8,paddingBottom:2}}>{[{k:null,l:"All topics"} as GroupDiscussionTabTopic].concat(_presentTopics).map(function(t){const on=_tf===t.k;return <button key={t.k||"all"} aria-pressed={on} onClick={function(){setGroupTopicFilter(t.k);}} style={{flexShrink:0,padding:"8px 12px",borderRadius:20,border:"1px solid "+(on?C.brand:C.border),background:on?"transparent":C.surface,color:on?C.text:C.textSub,fontSize:12,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>{t.l}</button>;})}</div>:null}{pinnedPosts.length?<div>{<FirstFew items={pinnedPosts} first={2} noun="pinned posts" open={pinsOpen} onOpen={setPinsOpen}>{renderPost}</FirstFew>}</div>:null}{restPosts.length>1?<div style={{display:"flex",justifyContent:"flex-end",marginBottom:12}}><select aria-label="Sort posts" value={groupFeedSort} onChange={e=>setGroupFeedSort(e.target.value)} style={{padding:"8px 12px",borderRadius:8,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:13,fontWeight:700,cursor:"pointer"}}>{[["relevant","Most relevant"],["activity","Recent activity"],["new","New posts"]].map(function(o){return <option key={o[0]} value={o[0]}>{o[1]}</option>;})}</select></div>:null}{restPosts.length?<>{_restShown.map(renderPost)}{_restLeft>0?<button type="button" onClick={function(){setPage({gid:cl.id,n:_limit+GROUP_POSTS_PAGE});}} style={{display:"block",width:"100%",minHeight:44,margin:"4px 0 12px",padding:"12px 12px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.text,fontSize:14,fontWeight:700,cursor:"pointer"}}>{"Show more posts ("+_restLeft+" more)"}</button>:null}</>:pinnedPosts.length?null:(feedPending&&!posts.length)?<LoadingRows C={C} label="Loading posts…"/>:<div style={{fontSize:12,color:C.textMuted,textAlign:"center",padding:"16px 0"}}>{(cl._db&&!joined)?"Only members can read the discussion — join to see what’s being posted.":(cl._db&&feedUnavailable)?"Couldn’t load the discussion just now.":(posts.length&&!_shown.length)?"Posts from climbers you’ve blocked are hidden.":_tf?"No posts with this topic yet.":"No posts yet. Start the conversation."}</div>}</div>;
}
