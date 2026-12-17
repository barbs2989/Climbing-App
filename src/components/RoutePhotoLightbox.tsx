import { createPortal } from "react-dom";
import { C, photoAlt, onImgErr, FALLBACK_COVER } from "../../ClimbMatchCore.jsx";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import MediaImg from "./MediaImg.tsx";
import SaveOfflineChip from "./SaveOfflineChip.tsx";
import { clickable } from "../../lib/clickable";
import Lbl from "./Lbl.tsx";
import { askConfirm } from "../../lib/ConfirmSheet.jsx";
import Comments from "./Comments.tsx";
import TopoCaption from "./TopoCaption.tsx";
import TopoCaptionBox from "./TopoCaptionBox.tsx";
import { useState } from "react";
import PhotoSwiper from "./PhotoSwiper.tsx";
import type { CommentsProps, CommentAuthor, MentionCandidate } from "./Comments.tsx";
import type { Dispatch, SetStateAction } from "react";

/** A photo as the route page holds it: url, who took it, and the flags that decide which controls show. */
export interface PhotoLightboxPhoto {
  url: string;
  alt?: string | null;
  caption?: string | null;
  by?: string | null;
  avatar?: string | null;
  date?: string | null;
  /** The stored row's id, present on contributed photos. */
  _rowId?: string | number | null;
  _saved?: boolean;
  _mine?: boolean;
  /** The trip report the photo came from, if any. */
  ascent?: Record<string, unknown> | null;
}
/** The open photo and the key its likes and comments hang on. */
export interface PhotoLightboxState {
  ph: PhotoLightboxPhoto;
  key: string;
  /** Every photo the viewer can swipe to, in the order they were shown (the Photos tab passes it). Without it the
   *  viewer shows the one photo, as it did before 2026-12-16. */
  list?: ReadonlyArray<{ ph: PhotoLightboxPhoto; key: string }>;
}
/** The like state kept per photo key. */
export interface PhotoLightboxLike { likedByMe: boolean; likes: number }

export interface RoutePhotoLightboxProps {
  blocked?: ReadonlyArray<{ id: string | number }> | null;
  canModeratePhotos?: boolean;
  commentApi: Pick<CommentsProps, "onAdd" | "onEdit" | "onDelete" | "onLike" | "onReply" | "canPost" | "signedOutText" | "unavailable" | "loading">;
  comments?: CommentsProps["comments"] | null;
  connections?: ReadonlyArray<MentionCandidate> | null;
  /** The route's area, passed back to the trip report this opens. */
  mtn: unknown;
  onBlockClimber?: (author: CommentAuthor) => void;
  onOpenReport?: (report: Record<string, unknown>) => void;
  onRemovePhoto?: (ph: PhotoLightboxPhoto) => unknown;
  /** Saves the uploader's caption on their own contributed photo (0554); without it there is no caption editor. */
  onCaptionPhoto?: ((ph: PhotoLightboxPhoto, text: string) => Promise<unknown>) | null;
  /** Files a report on a photo; Report is only offered when it is given. */
  onReportPhoto?: (ph: PhotoLightboxPhoto, reason: string) => void;
  onViewProfile?: CommentsProps["onViewProfile"];
  photoLightbox: PhotoLightboxState;
  photoLikes: Record<string, PhotoLightboxLike>;
  photoRemoving: boolean;
  photoReporting: boolean;
  route: { id: string | number; name?: string | null };
  setPhotoLightbox: (v: PhotoLightboxState | null) => void;
  setPhotoLikes: Dispatch<SetStateAction<Record<string, PhotoLightboxLike>>>;
  setPhotoRemoving: (v: boolean) => void;
  setPhotoReporting: Dispatch<SetStateAction<boolean>>;
}

/* photoLightbox?createPortal( — the body of that branch of RouteDetail, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from RouteDetail is a prop of the same name. Lifted verbatim from RouteDetail.jsx (PR60); only the types were added. */
export default function RoutePhotoLightbox({blocked,canModeratePhotos,commentApi,comments,connections,mtn,onBlockClimber,onOpenReport,onRemovePhoto,onCaptionPhoto,onReportPhoto,onViewProfile,photoLightbox,photoLikes,photoRemoving,photoReporting,route,setPhotoLightbox,setPhotoLikes,setPhotoRemoving,setPhotoReporting}: RoutePhotoLightboxProps){
  /* Only the climber who posted a contributed photo can caption it; the database refuses anyone else (set_route_photo_caption). */
  const canCaption=!!(onCaptionPhoto&&photoLightbox.ph._rowId&&photoLightbox.ph._mine);
  const [editCap,setEditCap]=useState(false);
  /* SWIPE ON through the rest (owner, 2026-12-16): the list the Photos tab opened us with. Moving to another photo moves
     everything below it too -- likes, comments, caption, Remove, Report all read photoLightbox -- and drops a half-typed
     caption or an open report menu, which were about the photo just left. */
  const list=photoLightbox.list&&photoLightbox.list.length>1?photoLightbox.list:null;
  const pos=list?Math.max(0,list.findIndex(function(e){return e.key===photoLightbox.key;})):0;
  const go=function(i: number){if(!list||i<0||i>=list.length||i===pos)return;setEditCap(false);setPhotoReporting(false);setPhotoLightbox({ph:list[i].ph,key:list[i].key,list:list});};
  const arrow=function(side: "left" | "right"){const prev=side==="left";const off=prev?pos<=0:pos>=(list?list.length:1)-1;return <button aria-label={prev?"Previous photo":"Next photo"} disabled={off} onClick={function(){go(prev?pos-1:pos+1);}} style={{position:"absolute",top:"50%",[side]:8,transform:"translateY(-50%)",width:44,height:44,borderRadius:22,border:"none",background:"rgba(0,0,0,0.55)",color:"#fff",cursor:off?"default":"pointer",opacity:off?0.3:1,display:"flex",alignItems:"center",justifyContent:"center"}}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d={prev?"M15 5l-7 7 7 7":"M9 5l7 7-7 7"}/></svg></button>;};
  return createPortal(<div onClick={function(){setPhotoLightbox(null);}} role="dialog" aria-modal="true" aria-label="Photo" style={{position:"fixed",inset:0,background:C.scrimStrong,zIndex:400,display:"flex",alignItems:"flex-end",justifyContent:"center",overflowY:"auto",overscrollBehavior:"contain"}}><div onClick={function(e){e.stopPropagation();}} style={{background:C.bg,width:"100%",maxWidth:520,borderRadius:"16px 16px 0 0",border:"1px solid "+C.border,borderBottom:"none",maxHeight:"92vh",overflowY:"auto",overscrollBehavior:"contain"}}><div style={{position:"sticky",top:0,background:C.bg,zIndex:1,display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:"1px solid "+C.border}}><div style={{fontSize:14,fontWeight:700,color:C.text}}>{list?"Photo "+(pos+1)+" of "+list.length:"Photo"}</div><button aria-label="Close photo" onClick={function(){setPhotoLightbox(null);}} style={POP_CLOSE}>{"✕"}</button></div>{list?<div style={{position:"relative",background:"#000"}}><PhotoSwiper items={list} index={pos} onIndex={go} label={"Photos of "+(route.name||"this climb")} height="50vh" render={function(e,i){return <MediaImg loading={Math.abs(i-pos)<=1?"eager":"lazy"} decoding="async" src={e.ph.url} alt={photoAlt(e.ph&&e.ph.alt,(e.ph&&e.ph.caption)||("Photo of "+route.name))} style={{width:"100%",height:"100%",objectFit:"contain",background:"#000",display:"block"}} onError={onImgErr(FALLBACK_COVER)}/>;}}/>{arrow("left")}{arrow("right")}</div>:<div style={{position:"relative"}}><MediaImg loading="lazy" decoding="async" src={photoLightbox.ph.url} alt={photoAlt(photoLightbox.ph&&photoLightbox.ph.alt,(photoLightbox.ph&&photoLightbox.ph.caption)||("Photo of "+route.name))} style={{width:"100%",maxHeight:"50vh",objectFit:"contain",background:"#000"}} onError={onImgErr(FALLBACK_COVER)}/></div>}<div style={{padding:"12px 16px 20px"}}>{photoLightbox.ph.by?<div style={{fontSize:12.5,color:C.textMuted,marginBottom:8}}>{"Photo by "+photoLightbox.ph.by}</div>:null}{/* The uploader's caption (0554), read by everyone; the uploader adds or edits it here, as on a topo (TopoPhotoModal). */}{canCaption&&editCap?<TopoCaptionBox key={photoLightbox.key} noun="photo" initial={photoLightbox.ph.caption} onSave={function(t){const _ph=photoLightbox.ph;return (onCaptionPhoto as NonNullable<typeof onCaptionPhoto>)(_ph,t).then(function(){const _np=Object.assign({},_ph,{caption:t||null});const _k=photoLightbox.key;setPhotoLightbox({ph:_np,key:_k,list:photoLightbox.list&&photoLightbox.list.map(function(e){return e.key===_k?{ph:_np,key:_k}:e;})});});}} style={{marginBottom:12}}/>:<TopoCaption key={photoLightbox.key} text={photoLightbox.ph.caption}/>}{canCaption&&!editCap?<button onClick={function(){setEditCap(true);}} style={{minHeight:44,background:"none",border:"none",padding:"0 0 4px",color:C.blue,fontSize:12.5,fontWeight:700,cursor:"pointer"}}>{photoLightbox.ph.caption?"Edit caption":"+ Add a caption"}</button>:null}{(photoLightbox.ph._rowId||photoLightbox.ph._saved)&&/^https?:/.test(photoLightbox.ph.url||"")?<SaveOfflineChip key={photoLightbox.ph.url} entry={{url:photoLightbox.ph.url,kind:"photo",routeId:route.id,row:{url:photoLightbox.ph.url,alt:photoLightbox.ph.alt||null,caption:photoLightbox.ph.caption||null,by:photoLightbox.ph.by||null,avatar:photoLightbox.ph.avatar||null,date:photoLightbox.ph.date||null}}} style={{marginBottom:10}}/>:null}<div style={{display:"flex",gap:16,alignItems:"center",marginBottom:6}}><span {...clickable(function(){setPhotoLikes(function(p){const cur=p[photoLightbox.key]||{likedByMe:false,likes:0};const o: Record<string, PhotoLightboxLike>={};Object.assign(o,p);o[photoLightbox.key]={likedByMe:!cur.likedByMe,likes:cur.likes+(cur.likedByMe?-1:1)};return o;});})} style={{fontSize:13,fontWeight:700,color:(photoLikes[photoLightbox.key]||{}).likedByMe?C.blue:C.textMuted,cursor:"pointer"}}>{(photoLikes[photoLightbox.key]||{}).likedByMe?"Liked":"Like"}</span>{(photoLikes[photoLightbox.key]||{}).likes?<span style={{fontSize:13,color:C.textMuted}}>{<Lbl s={"👍 "+(photoLikes[photoLightbox.key]||{}).likes}/>}</span>:null}{photoLightbox.ph.ascent&&onOpenReport?<span {...clickable(function(){onOpenReport(Object.assign({},photoLightbox.ph.ascent,{route:route,mtn:mtn}));setPhotoLightbox(null);})} style={{fontSize:13,fontWeight:700,color:C.blue,cursor:"pointer",marginLeft:"auto"}}>{"View full trip report →"}</span>:null}{(onRemovePhoto&&photoLightbox.ph._rowId&&(photoLightbox.ph._mine||canModeratePhotos))?<span {...clickable(function(){if(photoRemoving)return;const _ph=photoLightbox.ph;askConfirm(_ph._mine?{title:"Remove your photo?",body:"It is removed for everyone and cannot be undone.",confirmLabel:"Remove photo"}:{title:"Take down this photo"+(_ph.by?(" by "+_ph.by):"")+"?",body:"It is removed for everyone and cannot be undone.",confirmLabel:"Take down"}).then(function(ok){if(!ok)return;setPhotoRemoving(true);Promise.resolve(onRemovePhoto(_ph)).then(function(){setPhotoLightbox(null);}).finally(function(){setPhotoRemoving(false);});});})} style={{fontSize:13,fontWeight:700,color:C.red,cursor:"pointer",marginLeft:"auto",padding:"8px 12px"}}>{photoRemoving?"Removing…":(photoLightbox.ph._mine?"Remove":"Take down")}</span>:null}{(onReportPhoto&&photoLightbox.ph._rowId&&!photoLightbox.ph._mine)?<span {...clickable(function(){setPhotoReporting(function(v){return !v;});})} style={{fontSize:13,fontWeight:700,color:C.textMuted,cursor:"pointer",marginLeft:photoLightbox.ph._mine?"auto":14,padding:"8px 12px"}}>{photoReporting?"Cancel":"Report"}</span>:null}</div>{photoReporting?<div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:10}}>{[["not_this_route","Not this route"],["inappropriate","Inappropriate"],["not_their_photo","Not their photo"],["other","Something else"]].map(function(r){return <button key={r[0]} onClick={function(){setPhotoReporting(false);(onReportPhoto as NonNullable<typeof onReportPhoto>)(photoLightbox.ph,r[0]);}} style={{padding:"8px 12px",borderRadius:8,border:"1px solid "+C.border,background:C.surface,color:C.textSub,fontSize:12.5,fontWeight:600,cursor:"pointer"}}>{r[1]}</button>;})}</div>:null}<Comments blockedIds={(blocked||[]).map(function(b){return b.id;})} onBlock={onBlockClimber} targetId={photoLightbox.key} canPost={commentApi.canPost!==false} signedOutText={commentApi.signedOutText} unavailable={!!commentApi.unavailable} loading={!!commentApi.loading} comments={comments||[]} onAdd={commentApi.onAdd} onViewProfile={onViewProfile} onEdit={commentApi.onEdit} onDelete={commentApi.onDelete} onLike={commentApi.onLike} onReply={commentApi.onReply} mentionCandidates={connections}/></div></div></div>,document.body);
}
