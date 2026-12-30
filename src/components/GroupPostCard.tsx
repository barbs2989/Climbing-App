import type { CSSProperties } from "react";
import { C, FALLBACK_COVER, REACTIONS, onImgErr, photoAlt, pubFirst, reactionCounts, reactionEmoji } from "../../ClimbMatchCore.jsx";
import { SOLID_FILL } from "../../lib/buttonStyles.js";
import { clickable } from "../../lib/clickable";
import { GROUP_TOPICS } from "../../lib/groupRules.js";
import { photoThumb, thumbFallback } from "../../lib/photoThumb";
import { isDbRowId } from "../../lib/reportBus";
import ActionIcon from "./ActionIcon.tsx";
import Av from "./Av.tsx";
import GroupComments from "./GroupComments.tsx";
import type { GroupCommentsMember, GroupCommentsReport, GroupCommentsThread } from "./GroupComments.tsx";
import { reactionTrigger } from "./ReactionPicker.tsx";

type GroupPostCardId = string | number;
/** Who wrote the post, as the card names them. */
export interface GroupPostCardPerson { id: GroupPostCardId; name: string; avatar?: string; [k: string]: unknown }
/** A post, as the group page reads it (lib/useGroupFeeds.js). `authorId` 0 is you, and `reactions[0]` is yours. */
export interface GroupPostCardPost {
  id: GroupPostCardId;
  authorId?: GroupPostCardId;
  text?: string;
  date?: string;
  createdAt?: string;
  photos?: string[];
  photoAlts?: Record<string, string>;
  reactions?: Record<string, unknown>;
  pinned?: boolean;
  pinnedAt?: number | null;
  edited?: boolean;
  topic?: string | null;
  /** "visible", "hidden" (being reviewed) or "removed". */
  moderation?: string | null;
  _db?: boolean;
  [k: string]: unknown;
}
/** The reaction bar's target: the post, and the control the bar floats over. */
export interface GroupPostCardReactTarget { id: GroupPostCardId; el: HTMLElement; hover: boolean; my: string | null }

export interface GroupPostCardProps {
  post: GroupPostCardPost;
  author: GroupPostCardPerson;
  groupId: string;
  /** When it was posted, in the climber's own date format; "" when it cannot be read. */
  when: string;
  /** Lit for a moment after a shared link opened the group at this post. */
  lit: boolean;
  commentCount: number;
  commentsOpen: boolean;
  onToggleComments: () => void;
  /** Which long posts and photo grids are shown in full: `<post>:text`, `<post>:photos`. */
  shownInFull: Record<string, boolean | undefined>;
  onShowInFull: (key: string) => void;
  /** Your half-made edit of this post; null while you are not editing it. */
  editText: string | null;
  onEditText: (text: string) => void;
  onEditCancel: () => void;
  onEditSave: () => void;
  onOpenReactions: (target: GroupPostCardReactTarget) => void;
  /** A tap on Like. */
  onLike: () => void;
  onOpenMenu: () => void;
  onShare: () => void;
  onAppeal: () => void;
  onViewProfile: (person: GroupPostCardPerson) => void;
  thread: GroupCommentsThread;
  members: ReadonlyArray<GroupCommentsMember>;
  canModerate: boolean;
  canReport: boolean;
  onReport: (report: GroupCommentsReport) => void;
}

/** Like, Comment and Share share the row evenly. */
const GROUP_POST_ACTION: CSSProperties={flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:8,minHeight:44,background:"none",border:"none",borderRadius:8,fontSize:14,fontWeight:700,cursor:"pointer"};

/* ONE POST IN A GROUP'S DISCUSSION: who and when, the words, the photos, the counts, Like · Comment · Share, and its
   comments when open. It draws and reports taps; what a tap changes is the group page's (GroupPage.tsx). */
export default function GroupPostCard(p: GroupPostCardProps){
  const {post,author,commentCount,commentsOpen,onToggleComments}=p;
  const mine=post.authorId===0;
  const openProfile=()=>p.onViewProfile(author);

  const text=post.text||"";
  const cutText=!p.shownInFull[post.id+":text"]&&(text.length>360||text.split("\n").length>7);
  const topic=post.topic?GROUP_TOPICS.find(t=>t.k===post.topic):null;

  /* LIKE is the thumbs-up reaction ("solid"); any other reaction you picked shows in its place, as Facebook's button
     turns into your Love or Haha. */
  const counts=reactionCounts(post.reactions);
  const reactionTotal=counts.reduce((sum: number,x: {n: number})=>sum+x.n,0);
  const myReaction=((post.reactions||{})[0] as string | undefined)||null;
  const myOther=myReaction&&myReaction!=="solid"?REACTIONS.find((x: {k: string})=>x.k===myReaction):null;

  return <div id={"gpost-"+post.id} style={{background:C.card,border:"1px solid "+C.border,borderRadius:12,marginBottom:12,overflow:"hidden",scrollMarginTop:72,boxShadow:p.lit?"0 0 0 2px "+C.blue:"none",transition:"box-shadow 0.5s"}}>
    {post.pinned?<div style={{display:"flex",alignItems:"center",gap:8,fontSize:12,fontWeight:700,color:C.textSub,padding:"12px 16px 0"}}>
      <ActionIcon name="pin" size={13} color={C.textSub}/>
      <span>Pinned post</span>
    </div>:null}

    <div style={{display:"flex",alignItems:"flex-start",gap:12,padding:"12px 8px 0 16px"}}>
      {mine?<Av src={author.avatar} size={40}/>:<span {...clickable(openProfile)} aria-label={"View "+pubFirst(author)+"’s profile"} style={{flexShrink:0,cursor:"pointer",borderRadius:"50%"}}><Av src={author.avatar} size={40}/></span>}
      <div style={{flex:1,minWidth:0,paddingTop:1}}>
        <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
          {mine?<span style={{fontSize:14,fontWeight:700,color:C.text}}>You</span>:<button onClick={openProfile} style={{background:"none",border:"none",padding:0,fontSize:14,fontWeight:700,color:C.text,cursor:"pointer",textAlign:"left"}}>{pubFirst(author)}</button>}
          {topic?<span style={{fontSize:11,fontWeight:700,color:C.textSub,background:C.surface,border:"1px solid "+C.border,borderRadius:8,padding:"1px 8px"}}>{topic.l}</span>:null}
        </div>
        <div style={{fontSize:12,color:C.textMuted,marginTop:2}}>{[p.when,post.edited?"Edited":""].filter(Boolean).join(" · ")}</div>
        {post.moderation&&post.moderation!=="visible"?<div style={{fontSize:12,color:C.amber,fontWeight:700,marginTop:2}}>
          {post.moderation==="removed"?"Removed by ClimbMatch Safety — only you can see it":"Hidden while ClimbMatch Safety reviews it"}
          {isDbRowId(post.id)?<span {...clickable(p.onAppeal)} style={{marginLeft:8,textDecoration:"underline",cursor:"pointer"}}>Appeal</span>:null}
        </div>:null}
      </div>
      <button onClick={p.onOpenMenu} aria-label="Post options" style={{flexShrink:0,width:40,height:40,display:"flex",alignItems:"center",justifyContent:"center",background:"none",border:"none",borderRadius:20,cursor:"pointer"}}><ActionIcon name="more" size={20} color={C.textMuted}/></button>
    </div>

    {p.editText!==null?<div style={{padding:"8px 16px 0"}}>
      <textarea aria-label="Edit your post" value={p.editText} onChange={e=>p.onEditText(e.target.value)} rows={3} style={{width:"100%",boxSizing:"border-box",padding:"12px 12px",borderRadius:8,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:14,outline:"none",resize:"vertical",fontFamily:"inherit"}}/>
      <div style={{display:"flex",gap:12,justifyContent:"flex-end",marginTop:8}}>
        <button onClick={p.onEditCancel} style={{padding:"8px 16px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.textSub,fontSize:13,fontWeight:700,cursor:"pointer"}}>Cancel</button>
        <button onClick={p.onEditSave} style={{padding:"8px 16px",borderRadius:8,border:"none",...SOLID_FILL(C),color:C.onSolid,fontSize:13,fontWeight:700,cursor:"pointer"}}>Save</button>
      </div>
    </div>:text?<div style={{padding:"8px 16px 0"}}>
      <div style={{fontSize:14,color:C.text,lineHeight:1.45,whiteSpace:"pre-wrap",wordBreak:"break-word",...(cutText?{display:"-webkit-box",WebkitLineClamp:6,WebkitBoxOrient:"vertical",overflow:"hidden"}:null)}}>{text}</div>
      {cutText?<button onClick={()=>p.onShowInFull(post.id+":text")} aria-expanded={false} style={{minHeight:44,background:"none",border:"none",padding:"4px 0 0",color:C.textSub,fontSize:14,fontWeight:700,cursor:"pointer"}}>See more</button>:null}
    </div>:null}

    <GroupPostPhotos post={post} showAll={!!p.shownInFull[post.id+":photos"]} onShowAll={()=>p.onShowInFull(post.id+":photos")}/>

    {reactionTotal||commentCount?<div style={{display:"flex",alignItems:"center",gap:12,padding:"8px 16px 0"}}>
      {reactionTotal?<button onClick={e=>p.onOpenReactions({id:post.id,el:e.currentTarget,hover:false,my:myReaction})} aria-label={reactionTotal+(reactionTotal===1?" reaction":" reactions")+" — choose yours"} style={{display:"flex",alignItems:"center",gap:8,background:"none",border:"none",padding:"2px 0",cursor:"pointer",color:C.textMuted,fontSize:13}}>
        <span aria-hidden="true" style={{display:"inline-flex"}}>{reactionEmoji(counts,16)}</span>
        <span>{reactionTotal}</span>
      </button>:null}
      {commentCount?<button onClick={onToggleComments} aria-expanded={commentsOpen} style={{minHeight:44,marginLeft:"auto",background:"none",border:"none",padding:"2px 0",cursor:"pointer",color:C.textMuted,fontSize:13}}>{commentCount+(commentCount===1?" comment":" comments")}</button>:null}
    </div>:null}

    <div style={{display:"flex",gap:4,margin:"8px 8px "+(commentsOpen?"0":"4px"),paddingTop:2,borderTop:"1px solid "+C.borderLight}}>
      {/* A tap gives the thumbs-up; resting the mouse on it, pressing and holding it, or right-clicking it opens the reaction bar over it. The reaction count above opens the same bar, so no reaction needs a long press. */}
      <button {...reactionTrigger((el,hover)=>p.onOpenReactions({id:post.id,el,hover,my:myReaction}),p.onLike)} aria-pressed={!!myReaction} style={{...GROUP_POST_ACTION,color:myReaction?C.blue:C.textSub,WebkitTouchCallout:"none",userSelect:"none",WebkitUserSelect:"none"}}>
        {myOther?<span aria-hidden="true" style={{fontSize:18,lineHeight:1}}>{myOther.e}</span>:<ActionIcon name="like" size={18} color={myReaction?C.blue:C.textSub}/>}
        <span>{myOther?myOther.l:"Like"}</span>
      </button>
      <button onClick={onToggleComments} aria-expanded={commentsOpen} style={{...GROUP_POST_ACTION,minHeight:44,color:C.textSub}}>
        <ActionIcon name="chat" size={18} color={C.textSub}/>
        <span>Comment</span>
      </button>
      {!post.moderation||post.moderation==="visible"?<button onClick={p.onShare} style={{...GROUP_POST_ACTION,color:C.textSub}}>
        <ActionIcon name="share" size={18} color={C.textSub}/>
        <span>Share</span>
      </button>:null}
    </div>

    {commentsOpen?<div style={{borderTop:"1px solid "+C.borderLight,padding:"12px 16px 12px"}}>
      <GroupComments thread={p.thread} targetId={"gp_"+post.id} maxShown={5} members={p.members} groupId={p.groupId} canModerate={p.canModerate} canReport={p.canReport} onReport={p.onReport} onViewProfile={person=>p.onViewProfile(person as GroupPostCardPerson)}/>
    </div>:null}
  </div>;
}

/* THE PHOTOS, Facebook's grid: one is shown whole; two side by side, three as one wide over two, four as a square, and
   five or more as a square whose last tile says how many more and shows them all here. */
function GroupPostPhotos({post,showAll,onShowAll}: {post: GroupPostCardPost; showAll: boolean; onShowAll: () => void}){
  const photos=(post.photos||[]).filter(Boolean);
  const alt=(url: string,i: number)=>photoAlt(post.photoAlts&&post.photoAlts[url],"Photo "+(i+1)+" of "+photos.length+" attached to this post");
  if(!photos.length)return null;
  if(photos.length===1)return <div style={{marginTop:12}}>
    <img loading="lazy" decoding="async" src={photos[0]} alt={alt(photos[0],0)} onError={onImgErr(FALLBACK_COVER)} style={{display:"block",width:"100%",maxHeight:520,objectFit:"cover",background:C.surface}}/>
  </div>;
  const shown=showAll||photos.length<=4?photos:photos.slice(0,4);
  return <div style={{marginTop:12}}>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:2}}>
      {shown.map((url,i)=>{
        const wide=photos.length===3&&i===0;
        const hiddenCount=!showAll&&photos.length>4&&i===3?photos.length-4:0;
        return <div key={i} style={{position:"relative",gridColumn:wide?"1 / span 2":undefined,aspectRatio:wide?"2 / 1":"1 / 1",background:C.surface,overflow:"hidden"}}>
          <img loading="lazy" decoding="async" src={photoThumb(url,520)} onError={thumbFallback} alt={alt(url,i)} style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",display:"block"}}/>
          {hiddenCount?<button onClick={onShowAll} aria-label={"+"+hiddenCount+" more — show all "+photos.length+" photos"} style={{position:"absolute",inset:0,width:"100%",border:"none",background:"rgba(0,0,0,0.5)",color:C.onSolid,fontSize:26,fontWeight:800,cursor:"pointer"}}>{"+"+hiddenCount}</button>:null}
        </div>;
      })}
    </div>
  </div>;
}
