import { foldKeepingPlace } from "../../lib/keepPlace.js";
import { SOLID_FILL, SOLID_LEDGE } from "../../lib/buttonStyles.js";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import { useState, type CSSProperties } from "react";
import { C, CLIMBERS, FALLBACK_COVER, ME, REACTIONS, commentWhen, groupMentionMatch, mentionName, mentionToken, onImgErr, reactionCounts, reactionEmoji, renderMD } from "../../ClimbMatchCore.jsx";
import { askConfirm } from "../../lib/ConfirmSheet.jsx";
import { photoThumb } from "../../lib/photoThumb";
import { canAppeal, canReportContent, isDbRowId, openAppeal, openContentReport } from "../../lib/reportBus";
import { clickable } from "../../lib/clickable";
import ActionIcon from "./ActionIcon.tsx";
import CommentMenu, { type CommentMenuItem } from "./CommentMenu.tsx";
import ReactionPicker, { reactionTrigger } from "./ReactionPicker.tsx";
import RichEditor from "./RichEditor.tsx";
import { POP_CHIP_X } from "../../lib/popupChrome.js";

/** One comment or reply as the thread's caller hands them: a seed row (`userId` 0 is you) or a stored row (uuid), `myReaction`/`likedByMe`/`mine` resolved by the caller. */
export interface ThreadComment {
  id: string | number;
  targetId: string | number;
  parentId?: string | number | null;
  userId?: string | number | null;
  name?: string | null;
  avatar?: string | null;
  text?: string | null;
  ts: string | number;
  edited?: boolean;
  deleted?: boolean;
  mine?: boolean;
  likes?: number | null;
  likedByMe?: boolean;
  /** { "<climber>": "<reaction key>" } */
  reactions?: Record<string, string> | null;
  myReaction?: string | null;
  moderation?: string | null;
  /** Sent and drawn at once, not yet stored: reads "Sending…" and offers no menu until it has a real id. */
  pending?: boolean;
}
/** The person behind a comment: ME, a seed climber, or the stored author (id, name, avatar). */
export interface CommentAuthor {
  id?: string | number | null;
  name?: string | null;
  avatar?: string | null;
}
/** A group member offered for an @mention; `mentionName`/`mentionToken` read the naming fields. */
export interface MentionCandidate {
  id: string | number;
  name?: string | null;
  username?: string | null;
  showName?: boolean | null;
}
/** What `groupMentionMatch` returns while an @name is being typed. */
interface MentionMatch { matches: MentionCandidate[]; frag: string }
export interface CommentsProps {
  /** Which thread: a route, an area, a trip report, a photo or a group post. */
  targetId: string | number;
  comments: ReadonlyArray<ThreadComment>;
  onAdd: (targetId: string | number, text: string) => void;
  onViewProfile?: (author: CommentAuthor) => void;
  onEdit?: (id: string | number, text: string) => void;
  onDelete?: (id: string | number) => void;
  onLike?: (id: string | number) => void;
  onReact?: (id: string | number, key: string) => void;
  onReply?: (parentId: string | number, targetId: string | number, text: string) => void;
  /** Group members, when the thread is a group post's: enables @mentions. */
  mentionCandidates?: ReadonlyArray<MentionCandidate> | null;
  /** A moderator's remove, when the mount has one (a group). */
  onModRemove?: (id: string | number) => void;
  /** The mount's own report sheet; absent, a stored comment reports through the app-wide one (0263). */
  onReport?: (c: ThreadComment) => void;
  blockedIds?: ReadonlyArray<string | number> | null;
  onBlock?: (author: CommentAuthor) => void;
  /** Other targets whose top-level comments belong to THIS thread: a route's old per-tab threads (lib/routeThread.js). New comments still go to `targetId`. */
  alsoTargets?: ReadonlyArray<string | number> | null;
  /** The heading (default "Discussion"); the count follows it in brackets. */
  title?: string;
  /** Said when the thread is empty, so an empty box reads as an invitation and not as nothing. */
  emptyText?: string;
  /** false: draw no composer, and say `signedOutText` instead (a guest's comment was kept in that tab only, then lost). */
  canPost?: boolean;
  signedOutText?: string;
  /** Show only this many comments until "Show N more comments" (a pitch's thread, owner 2026-10-25). */
  maxShown?: number;
  /** The comments read FAILED: an empty thread then says so, never "no one has posted" (a failed read is not an empty one). */
  unavailable?: boolean;
  /** What a failed read says (default: a general line). */
  unavailableText?: string;
  /** The comments read has not answered yet: an empty thread says nothing until it does. */
  loading?: boolean;
}

/* ONE THREAD COMPONENT for every discussion in the app -- routes (ONE per route since 2026-12-02), pitches and legs, areas, trip reports, photos and group posts --
   drawn the way Facebook draws one: a grey bubble holding the name and the words, a small line under it (time · Like · Reply ·
   React), the reactions as a pill at the bubble's edge, and everything else (edit, delete, report, remove, block) behind ⋯.
   Replies stay one level deep and fold behind "View N more replies" past two. */
export default function Comments({targetId,comments,onAdd,onViewProfile,onEdit,onDelete,onLike,onReact,onReply,mentionCandidates,onModRemove,onReport,blockedIds,onBlock,alsoTargets,title="Discussion",emptyText,canPost=true,signedOutText="Sign in to add a comment.",maxShown,unavailable,unavailableText="Couldn’t load the comments — there may already be some here. Check your connection and try again.",loading}: CommentsProps){
  const [text,setText]=useState("");const [reactFor,setReactFor]=useState<{id: string | number; el: HTMLElement; hover: boolean} | null>(null);const openReact=(id: string | number,el: HTMLElement,hover?: boolean)=>setReactFor(function(cur){return cur&&cur.id===id&&cur.hover===!!hover?cur:{id,el,hover:!!hover};});const [open,setOpen]=useState<Record<string, boolean>>({});const [sort,setSort]=useState("relevant");const [editId,setEditId]=useState<string | number | null>(null);const [editText,setEditText]=useState("");const [replyOpen,setReplyOpen]=useState<string | number | null>(null);const [replyTxt,setReplyTxt]=useState("");const [replyQuote,setReplyQuote]=useState("");const [menuFor,setMenuFor]=useState<{ id: string | number; reply: boolean } | null>(null);const [allReplies,setAllReplies]=useState<Record<string, boolean>>({});const [fullAt,setFullAt]=useState<string | number | null>(null);const [showAllTop,setShowAllTop]=useState(false);
  /* BLOCKED AUTHORS leave the thread for the climber who blocked them (Apple 1.2), as their group posts already do, and so do the
     replies under a comment of theirs. The thread says how many of theirs it hid, so a gap is not a mystery. */
  const isBlocked=(c: ThreadComment)=>!!(blockedIds&&blockedIds.length&&c&&c.userId!=null&&blockedIds.some(b=>String(b)===String(c.userId)));
  /* A DELETED comment is not drawn, and says nothing in its place (owner, 2026-11-19: no "Comment deleted" line). One that had
     replies is kept in the table as an emptied row so THE REPLIES STAY (owner, 2026-11-23): they are drawn where the comment
     was, with nothing above them. Once the last reply is gone, so is the row's place in the thread. */
  const repliesAll=(pid: string | number)=>comments.filter(c=>c.parentId===pid&&!c.deleted).slice().sort((a,b)=>new Date(a.ts).getTime()-new Date(b.ts).getTime());
  const inThread=(t: string | number)=>t===targetId||!!(alsoTargets&&alsoTargets.some(x=>x===t));
  const all=comments.filter(c=>inThread(c.targetId)&&!c.parentId&&(!c.deleted||repliesAll(c.id).some(r=>!isBlocked(r))));
  const repliesFor=(pid: string | number)=>repliesAll(pid).filter(r=>!isBlocked(r));
  const visible=all.filter(c=>!isBlocked(c));
  const hiddenN=(all.length-visible.length)+visible.reduce((s,c)=>s+repliesAll(c.id).filter(isBlocked).length,0);
  const _t=(c: ThreadComment)=>{const t=new Date(c.ts).getTime();return isNaN(t)?0:t;};
  /* MOST RELEVANT, as Facebook orders a thread: what people answered and reacted to first, newest breaking ties. */
  const _score=(c: ThreadComment)=>reactionCounts(c.reactions).reduce((s,x)=>s+x.n,0)+(c.likes||0)+2*repliesFor(c.id).length;
  const list=visible.slice().sort((a,b)=>sort==="relevant"?((_score(b)-_score(a))||(_t(b)-_t(a))):sort==="new"?_t(b)-_t(a):_t(a)-_t(b));
  const capped=!!maxShown&&!showAllTop&&list.length>maxShown;const drawn=capped&&maxShown?list.slice(0,maxShown):list;
  const submit=()=>{const v=text.trim();if(!v)return;onAdd(targetId,v);setText("");};
  const initial=(n?: string | null)=>(((n||"?").trim()[0])||"?").toUpperCase();
  const author=(c: ThreadComment): CommentAuthor=>c.userId===0?ME:(CLIMBERS.find(x=>x.id===c.userId)||{id:c.userId,name:c.name||"Climber",avatar:c.avatar});
  const saveEdit=()=>{const v=editText.trim();if(v&&onEdit&&editId!=null)onEdit(editId,v);setEditId(null);setEditText("");};
  const CAP=420;
  const avatarEl=(p: CommentAuthor,sz: number,go: () => void)=><div {...clickable(go)} title={"View "+p.name+"'s profile"} style={{flexShrink:0,width:sz,height:sz,borderRadius:"50%",overflow:"hidden",cursor:"pointer",background:C.surface,display:"flex",alignItems:"center",justifyContent:"center",fontSize:sz>28?13:10.5,fontWeight:800,color:C.textSub,border:"1px solid "+C.border}}>{p.avatar?<img decoding="async" src={photoThumb(p.avatar,sz)} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}} onError={onImgErr(FALLBACK_COVER)}/>:initial(p.name)}</div>;
  const meAvatar=(sz: number)=><div aria-hidden="true" style={{flexShrink:0,width:sz,height:sz,borderRadius:"50%",overflow:"hidden",background:C.surface,display:"flex",alignItems:"center",justifyContent:"center",fontSize:sz>28?13:10.5,fontWeight:800,color:C.textSub,border:"1px solid "+C.border}}>{ME.avatar?<img decoding="async" src={photoThumb(ME.avatar,sz)} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}} onError={onImgErr(FALLBACK_COVER)}/>:initial(ME.name)}</div>;
  const bubble: CSSProperties={display:"inline-block",maxWidth:"100%",boxSizing:"border-box",background:C.surface,borderRadius:16,padding:"7px 12px"};
  /* ONE LINE, always (owner, 2026-12-16): inside a pitch's box on a phone the row had ~210px, and at gap 16 with wrap on,
     React dropped onto a line of its own. So it never wraps; the gap is 12, every link keeps its words together, and only
     the time may give way (it ellipsizes) on the narrowest screen. */
  const meta: CSSProperties={display:"flex",alignItems:"center",gap:12,flexWrap:"nowrap",minWidth:0,marginTop:3,paddingLeft:12};
  const lnk: CSSProperties={background:"none",border:"none",padding:"8px 2px",margin:"-6px -2px",fontSize:11.5,fontWeight:700,cursor:"pointer",color:C.textMuted,whiteSpace:"nowrap",flexShrink:0};
  // `c.reactions` is { "<climber>": "<key>" } and `c.myReaction` is resolved by the caller, which is the only place that knows
  // whether "me" is a uuid (DB) or seed id 0 (demo). The pill shows the top three and the total; it opens the picker.
  // The pill is Facebook's: the top emoji stacked on discs with the total, at the bubble's lower edge. It opens the bar.
  const reactPill=(c: ThreadComment)=>{const counts=reactionCounts(c.reactions);const n=counts.reduce((s,x)=>s+x.n,0);if(!n)return null;if(!canPost)return <span role="img" aria-label={n+(n===1?" reaction":" reactions")} style={{flexShrink:0,display:"inline-flex",alignItems:"center",gap:4,padding:"2px 8px 2px 3px",marginBottom:2,borderRadius:12,border:"1px solid "+C.border,background:C.card,color:C.textSub,fontSize:11.5,fontWeight:700,lineHeight:1.4}}><span aria-hidden="true" style={{display:"inline-flex"}}>{reactionEmoji(counts,14)}</span><span>{n}</span></span>;return <button onClick={(e)=>openReact(c.id,e.currentTarget)} aria-label={n+(n===1?" reaction":" reactions")+" — choose yours"} style={{flexShrink:0,display:"inline-flex",alignItems:"center",gap:4,padding:"2px 8px 2px 3px",marginBottom:2,borderRadius:12,border:"1px solid "+C.border,background:C.card,color:C.textSub,fontSize:11.5,fontWeight:700,cursor:"pointer",lineHeight:1.4}}><span aria-hidden="true" style={{display:"inline-flex"}}>{reactionEmoji(counts,14)}</span><span>{n}</span></button>;};
  /* The reaction picker’s entry point stays a real, named button (check:clickable records it was once inert on Enter). */
  /* Your reaction shows as its emoji alone (owner, 2026-11-18: no word describing it), and the button always carries the
     add-reaction face, so it reads as "pick from more" whether or not you have reacted. The word is in the accessible name. */
  const reactBtn=(c: ThreadComment)=>{const mr=c.myReaction?REACTIONS.find(x=>x.k===c.myReaction):null;return <button onClick={(e)=>openReact(c.id,e.currentTarget)} aria-label={mr?"Your reaction: "+mr.l+". Choose a different reaction":"Add a reaction"} title={mr?"Choose a different reaction":"Add a reaction"} style={Object.assign({},lnk,{color:mr?C.blue:C.textMuted,display:"inline-flex",alignItems:"center",gap:4})}>{mr?<span aria-hidden="true" style={{fontSize:15,lineHeight:1}}>{mr.e}</span>:null}<ActionIcon name="smile-plus" size={15} color={mr?C.textMuted:"currentColor"}/>{mr?null:<span>React</span>}</button>;};
  /* Like is Facebook's: a tap likes, resting the mouse on it, holding it or right-clicking opens the bar over it. */
  const likeTrigger=(c: ThreadComment)=>reactionTrigger((el,byHover)=>openReact(c.id,el,byHover),()=>{setReactFor(null);if(onLike)onLike(c.id);});
  const whenBtn=(c: ThreadComment)=>{if(c.pending)return <span role="status" style={Object.assign({},lnk,{fontWeight:600,cursor:"default"})}>Sending…</span>;const f=fullAt===c.id;return <button onClick={()=>setFullAt(f?null:c.id)} aria-label={commentWhen(c.ts,true)+(c.edited?", edited":"")} style={Object.assign({},lnk,{fontWeight:600,flexShrink:1,minWidth:0,overflow:"hidden",textOverflow:"ellipsis"})}>{commentWhen(c.ts,f)+(c.edited?" · Edited":"")}</button>;};
  /* ⋯ holds what used to be a row of text links. Report goes to the mount's own sheet where it passes one (a group's), and to
     the app-wide one (0263) for any stored comment otherwise, so no comment gets two. Block needs a person with an account. */
  /* What a Quote carries: the author's name and the first words of what they wrote, ONE line. Their own quoted lines are left out so a quote never nests, and the markers are stripped so asterisks do not ride along. */
  const quoteSnippet=(c: ThreadComment)=>{const body=(c.text||"").split("\n").filter(l=>!/^\s*>/.test(l)).join(" ").replace(/\*\*|~~/g,"").replace(/\[([^\]\n]+)\]\([^)\s]+\)/g,"$1").replace(/\s+/g," ").trim();if(!body)return "";return author(c).name+": "+(body.length>160?body.slice(0,160).replace(/\s+\S*$/,"")+"…":body);};
  const menuItems=(c: ThreadComment,isReply: boolean)=>{if(c.pending)return [];const a=author(c);const mine=c.userId===0||!!c.mine;const w=isReply?"reply":"comment";const it: CommentMenuItem[]=[];
    if(canPost&&onReply&&!c.deleted&&quoteSnippet(c))it.push(["Quote "+w,()=>{const pid=isReply?(c.parentId!=null?c.parentId:c.id):c.id;setReplyOpen(pid);setReplyTxt("");setReplyQuote(quoteSnippet(c));}]);
    if(mine)it.push(["Edit "+w,()=>{setEditId(c.id);setEditText(c.text||"");}]);
    if(mine&&onDelete)it.push(["Delete "+w,()=>{askConfirm({title:"Delete this "+w+"?",body:!isReply&&repliesAll(c.id).length?"The replies under it stay.":undefined,confirmLabel:"Delete "+w}).then(function(ok){if(ok)onDelete(c.id);});},true]);
    if(!mine&&!c.deleted){
      if(onReport)it.push(["Report "+w,()=>onReport(c)]);else if(isDbRowId(c.id)&&canReportContent())it.push(["Report "+w,()=>openContentReport({kind:"comment",id:c.id,label:"this "+w})]);
      if(onModRemove)it.push(["Remove "+w,()=>{askConfirm({title:"Remove this "+w+"?",body:isReply?"It’s removed for everyone in the group.":"It’s removed for everyone in the group. Replies under it stay.",confirmLabel:"Remove "+w}).then(function(ok){if(ok)onModRemove(c.id);});},true]);
      if(canPost&&onBlock&&a&&a.id!=null&&a.id!==0){const nm=a.name||"this climber";it.push(["Block "+nm.split(" ")[0],()=>{askConfirm({title:"Block "+nm+"?",body:"You won’t see their comments or posts. This also removes them as a friend and clears any friend requests between you.",confirmLabel:"Block"}).then(function(ok){if(ok)onBlock(a);});},true]);}
    }
    return it;};
  const moreBtn=(c: ThreadComment,isReply: boolean)=>menuItems(c,isReply).length?<button onClick={()=>setMenuFor({id:c.id,reply:!!isReply})} aria-label={isReply?"Reply options":"Comment options"} style={{flexShrink:0,width:44,height:44,margin:-7,display:"flex",alignItems:"center",justifyContent:"center",background:"none",border:"none",borderRadius:22,cursor:"pointer",padding:0}}><ActionIcon name="more" size={16} color={C.textMuted}/></button>:null;
  const modNote=(c: ThreadComment,w: string)=>(c.userId===0||c.mine)&&c.moderation&&c.moderation!=="visible"?<div style={{color:C.amber,fontSize:11.5,fontWeight:700,marginTop:4,paddingLeft:12}}>{c.moderation==="removed"?"Removed by ClimbMatch Safety — only you can see it":"Hidden while ClimbMatch Safety reviews it"}{canAppeal()?<span {...clickable(()=>openAppeal({kind:"comment",id:c.id,label:"this "+w+"’s removal"}))} style={{marginLeft:6,textDecoration:"underline",cursor:"pointer"}}>Appeal</span>:null}</div>:null;
  const mainMention=mentionCandidates?groupMentionMatch(text,mentionCandidates):null;
  const replyMention=mentionCandidates?groupMentionMatch(replyTxt,mentionCandidates):null;
  const editMention=mentionCandidates?groupMentionMatch(editText,mentionCandidates):null;
  const mentionRow=(m: MentionMatch | null,pick: (cand: MentionCandidate, m: MentionMatch) => void)=>m?<div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:6}}>{m.matches.map(function(cand){return <span key={cand.id} {...clickable(()=>pick(cand,m))} style={{fontSize:12,fontWeight:700,color:C.onSolid,background:C.blueBg,border:"1px solid "+C.blueDim,borderRadius:14,padding:"4px 12px",cursor:"pointer"}}>{mentionName(cand)}</span>;})}</div>:null;
  const editBox=(label: string)=><div><RichEditor value={editText} onChange={setEditText} ariaLabel={label} minHeight={56}/>{mentionRow(editMention,(cand,m)=>setEditText(t=>t.slice(0,t.length-m.frag.length)+"@"+mentionToken(cand)+" "))}<div style={{display:"flex",gap:8,justifyContent:"flex-end",marginTop:6}}><button onClick={()=>{setEditId(null);setEditText("");}} style={{padding:"8px 12px",borderRadius:8,border:"1px solid "+C.border,background:C.card,color:C.textSub,fontSize:12,fontWeight:700,cursor:"pointer"}}>Cancel</button><button onClick={saveEdit} style={{padding:"8px 16px",borderRadius:9,border:"none",...SOLID_FILL(C),color:C.onSolid,fontSize:12,fontWeight:700,cursor:"pointer"}}>Save</button></div></div>;
  const openReply=(pid: string | number,pre?: string)=>{setReplyOpen(pid);setReplyTxt(pre||"");setReplyQuote("");};
  const renderReply=(r: ThreadComment,pid: string | number)=>{const ra=author(r);const view=()=>{if(onViewProfile&&ra)onViewProfile(ra);};if(editId===r.id)return <div key={r.id} style={{display:"flex",gap:8,marginTop:8}}>{avatarEl(ra,24,view)}<div style={{flex:1,minWidth:0}}>{editBox("Edit reply")}</div></div>;return <div key={r.id} style={{display:"flex",gap:8,marginTop:8}}>{avatarEl(ra,24,view)}<div style={{flex:1,minWidth:0}}><div style={{display:"flex",alignItems:"flex-end",gap:4}}><div style={bubble}><span {...clickable(view)} style={{display:"block",fontSize:12,fontWeight:700,color:C.text,cursor:"pointer"}}>{ra.name}</span><div style={{fontSize:12.5,color:C.text,lineHeight:1.45,wordBreak:"break-word"}}>{renderMD(r.text)}</div></div>{reactPill(r)}{moreBtn(r,true)}</div><div style={meta}>{whenBtn(r)}{canPost?<>{reactBtn(r)}<button onClick={()=>openReply(pid,"@"+mentionToken(ra)+" ")} style={lnk}>Reply</button></>:null}</div>{modNote(r,"reply")}</div></div>;};
  const menuC=menuFor?comments.find(x=>x.id===menuFor.id):null;const menuList=menuFor&&menuC?menuItems(menuC,menuFor.reply):[];const closeMenu=()=>setMenuFor(null);
  return <div style={{marginTop:10,paddingTop:12,borderTop:"1px solid "+C.border}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:8}}><div style={{fontFamily:FONT_DISPLAY,fontSize:16,lineHeight:1.15,fontWeight:600,color:C.text,letterSpacing:0.7,textTransform:"uppercase"}}>{title+(list.length?" ("+list.length+")":"")}</div>{list.length>1?<select aria-label="Sort comments" value={sort} onChange={e=>setSort(e.target.value)} style={{flexShrink:0,background:C.surface,border:"1px solid "+C.field,color:C.textSub,borderRadius:8,padding:"5px 8px",fontSize:12,fontWeight:700,cursor:"pointer"}}><option value="relevant">Most relevant</option><option value="new">Newest</option><option value="old">Oldest</option></select>:null}</div>
    {hiddenN?<div style={{fontSize:11.5,color:C.textMuted,marginBottom:8}}>{hiddenN===1?"1 comment from a climber you’ve blocked is hidden.":hiddenN+" comments from climbers you’ve blocked are hidden."}</div>:null}
    {(()=>{if(list.length||hiddenN||loading)return null;const t=unavailable?unavailableText:canPost?emptyText:(emptyText?"No comments yet.":"");return t?<div role={unavailable?"status":undefined} style={{fontSize:12.5,color:C.textMuted,lineHeight:1.5,marginBottom:8}}>{t}</div>:null;})()}
    {drawn.map(c=>{const a=author(c);const view=()=>{if(onViewProfile&&a)onViewProfile(a);};const long=(c.text||"").length>CAP;const isOpen=open[c.id];const body=(long&&!isOpen)?(c.text||"").slice(0,CAP).replace(/\s+\S*$/,"")+"…":c.text;const reps=repliesFor(c.id);const showAll=!!allReplies[c.id]||reps.length<=2;const shown=showAll?reps:reps.slice(-1);const tail=<>
      {reps.length>2?<button onClick={()=>setAllReplies(o=>Object.assign({},o,{[c.id]:!o[c.id]}))} aria-expanded={!!allReplies[c.id]} style={Object.assign({},lnk,{minHeight:44,display:"block",margin:"6px 0 0",padding:"4px 0",color:C.textSub})}>{allReplies[c.id]?"Hide earlier replies":"View "+(reps.length-1)+" more "+(reps.length-1===1?"reply":"replies")}</button>:null}
      {shown.map(r=>renderReply(r,c.id))}
      {replyOpen===c.id?<div style={{display:"flex",gap:8,marginTop:8,alignItems:"flex-start"}}>{meAvatar(24)}<div style={{flex:1,minWidth:0}}>{replyQuote?<button type="button" onClick={()=>setReplyQuote("")} aria-label={"Remove the quote: "+replyQuote} style={{display:"flex",alignItems:"flex-start",gap:8,width:"100%",boxSizing:"border-box",textAlign:"left",marginBottom:6,padding:"6px 10px",minHeight:44,borderRadius:9,border:"none",background:C.surface,color:C.textSub,fontSize:12,fontStyle:"italic",lineHeight:1.4,cursor:"pointer"}}><span style={{flex:1,minWidth:0,wordBreak:"break-word"}}>{replyQuote}</span><span aria-hidden="true" style={POP_CHIP_X}>✕</span></button>:null}<input aria-label={c.deleted?"Write a reply":"Reply to "+a.name} value={replyTxt} onChange={e=>setReplyTxt(e.target.value)} placeholder={(c.deleted?"Write a reply":"Reply to "+a.name)+"…"} style={{width:"100%",boxSizing:"border-box",padding:"8px 12px",borderRadius:16,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:12.5,outline:"none"}}/>{mentionRow(replyMention,(cand,m)=>setReplyTxt(t=>t.slice(0,t.length-m.frag.length)+"@"+mentionToken(cand)+" "))}</div><button disabled={!replyTxt.trim()} onClick={()=>{const v=replyTxt.trim();if(!v)return;if(onReply)onReply(c.id,targetId,(replyQuote?"> "+replyQuote+"\n":"")+v);setReplyTxt("");setReplyQuote("");setReplyOpen(null);}} style={{padding:"8px 16px",borderRadius:16,border:"none",background:replyTxt.trim()?C.actionSolid:C.surface,boxShadow:(replyTxt.trim())?SOLID_LEDGE(C):"none",color:replyTxt.trim()?C.onSolid:C.textMuted,fontSize:12,fontWeight:700,cursor:replyTxt.trim()?"pointer":"default",flexShrink:0}}>Post</button></div>:null}
      </>;
      if(c.deleted)return <div key={c.id} style={{padding:"0 0 8px"}}>{tail}</div>;
      return <div key={c.id} style={{display:"flex",gap:8,padding:"8px 0"}}>{avatarEl(a,32,view)}<div style={{flex:1,minWidth:0}}>{editId===c.id?editBox("Edit comment"):<div><div style={{display:"flex",alignItems:"flex-end",gap:4}}><div style={bubble}><span {...clickable(view)} style={{display:"block",fontSize:12.5,fontWeight:700,color:C.text,cursor:"pointer"}}>{a.name}</span>{/* renderMD, not raw text: the format bar puts **markers** in here, so without a reader a climber who used it would see their own asterisks. */}<div style={{fontSize:13,color:C.text,lineHeight:1.45,wordBreak:"break-word"}}>{renderMD(body)}{long?<span {...clickable((e:{currentTarget:EventTarget|null})=>foldKeepingPlace(e,()=>setOpen(o=>Object.assign({},o,{[c.id]:!isOpen})),!!isOpen))} style={{color:C.blue,fontWeight:700,cursor:"pointer",marginLeft:5,whiteSpace:"nowrap"}}>{isOpen?"Show less":"Read more"}</span>:null}</div></div>{reactPill(c)}{moreBtn(c,false)}</div><div style={meta}>{whenBtn(c)}{!canPost&&c.likes?<span style={{fontSize:11.5,fontWeight:700,color:C.textMuted,whiteSpace:"nowrap",flexShrink:0}}>{c.likes+(c.likes===1?" like":" likes")}</span>:null}{canPost?<><button {...likeTrigger(c)} aria-pressed={!!c.likedByMe} style={Object.assign({},lnk,{color:c.likedByMe?C.blue:C.textMuted,WebkitTouchCallout:"none",userSelect:"none",WebkitUserSelect:"none"})}>{(c.likedByMe?"Liked":"Like")+(c.likes?" · "+c.likes:"")}</button><button onClick={()=>{if(replyOpen===c.id)setReplyOpen(null);else openReply(c.id,"");}} aria-expanded={replyOpen===c.id} style={Object.assign({},lnk,{minHeight:44})}>Reply</button>{reactBtn(c)}</>:null}</div>{modNote(c,"comment")}</div>}
      {tail}
    </div></div>;})}
    {capped?<button onClick={()=>setShowAllTop(true)} aria-expanded={false} style={Object.assign({},lnk,{minHeight:44,display:"block",margin:"2px 0 0",padding:"4px 0",color:C.textSub})}>{"Show "+(list.length-drawn.length)+" more "+(list.length-drawn.length===1?"comment":"comments")}</button>:null}
    {canPost?<div style={{display:"flex",gap:8,alignItems:"flex-start",marginTop:list.length?8:0}}>{meAvatar(32)}<div style={{flex:1,minWidth:0}}><RichEditor value={text} onChange={setText} ariaLabel="Add a comment" placeholder="Write a comment…" minHeight={44}/>{mentionRow(mainMention,(cand,m)=>setText(t=>t.slice(0,t.length-m.frag.length)+"@"+mentionToken(cand)+" "))}<div style={{display:"flex",justifyContent:"flex-end",marginTop:6}}><button disabled={!text.trim()} onClick={submit} style={{padding:"9px 18px",borderRadius:16,border:"none",background:text.trim()?C.actionSolid:C.surface,boxShadow:(text.trim())?SOLID_LEDGE(C):"none",color:text.trim()?C.onSolid:C.textMuted,fontSize:12.5,fontWeight:700,cursor:text.trim()?"pointer":"default"}}>Post</button></div></div></div>:signedOutText?<div style={{fontSize:12,color:C.textMuted,lineHeight:1.5,marginTop:list.length?8:0}}>{signedOutText}</div>:null}
    {reactFor?<ReactionPicker anchor={reactFor.el} hover={reactFor.hover} current={(comments.find(x=>x.id===reactFor.id)||{}).myReaction||null} onClose={()=>setReactFor(null)} onPick={function(k){if(onReact&&reactFor!=null)onReact(reactFor.id,k);setReactFor(null);}}/>:null}
    {menuFor&&menuList.length?<CommentMenu label={menuFor.reply?"Reply options":"Comment options"} items={menuList} onClose={closeMenu}/>:null}
  </div>;
}
