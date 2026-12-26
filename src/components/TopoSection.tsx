import FirstFew from "./FirstFew.tsx";
import { useSession } from "../AuthContext.tsx";
import { useState, useRef } from "react";
import { useRouteTopos, useAreaTopos, topoPhotoUrl, uploadTopoPhoto, updateTopoLine, submitTopoLine, updateTopoCaption, deleteTopoLine, deleteTopoPhoto, updateTopoAlt } from "../../lib/db";
import { USE_DB } from "../../lib/supabase";
import { topoEmptyCopy } from "../../lib/topoEmptyCopy.js";
import { climbNoun } from "../../lib/discLabels.js";
import { askConfirm } from "../../lib/ConfirmSheet.jsx";
import { ROUTE_GAP, RSL as SL, C } from "../../ClimbMatchCore.jsx";
import LoadingRows from "./LoadingRows.tsx";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import ActionIcon from "./ActionIcon.tsx";
import TopoThumb from "./TopoThumb.tsx";
import { canAppeal, canReportContent, openAppeal, openContentReport } from "../../lib/reportBus";
import TopoPinLegend from "./TopoPinLegend.tsx";
import TopoPhotoModal from "./TopoPhotoModal.tsx";
import { createPortal } from "react-dom";
import PhotoSwiper from "./PhotoSwiper.tsx";
import TopoSlide from "./TopoSlide.tsx";
import MediaImg from "./MediaImg.tsx";
import { preparePhotoForUpload } from "../../lib/photoUpload";
import TopoDrawer from "./TopoDrawer.tsx";
import type { TopoDrawerPin, TopoDrawerResult } from "./TopoDrawer.tsx";
import type { TopoPoint } from "./TopoLineOverlay.tsx";
import type { TopoModalLine, TopoModalPhoto } from "./TopoPhotoModal.tsx";
import { topoNeighbours } from "./TopoNeighbourLines.tsx";
import { BTN, BTN_QUIET } from "../../lib/buttonStyles.js";
import { knotHead } from "../../lib/accents.js";

export interface TopoSectionProps {
  /** The route page the topos belong to; the area is the peak or crag it hangs under. */
  route: {id: string; mountainId: string; /** bouldering calls its line a PROBLEM (lib/discLabels climbNoun) */ discipline?: string | null; };
  /** Opens another climb drawn on the same photo, from the enlarged topo's key (0578). */
  onOpenRoute?: ((route: {id: string; name: string; /** App fetches the full row (openRoute), as for a Climbs-list row. */ _thin?: boolean}) => void) | null;
}
/** A line as a `topo_lines` row carries it, with its route's name embedded. */
interface TopoDbLine extends TopoModalLine {
  route_id?: string | number | null;
  created_at?: string | null;
  created_by?: string | null;
  routes?: {name?: string | null} | null;
}
/** A `topos` row with its lines embedded. */
interface TopoRow {
  id: string | number;
  storage_path: string;
  alt?: string | null;
  caption?: string | null;
  created_by?: string | null;
  /** visible / held / removed (0263); only its uploader and admins are ever sent one that is not visible. */
  moderation?: string | null;
  topo_lines?: TopoDbLine[] | null;
}
/** A line drawn with no database behind it. */
type LocalLine = TopoModalLine & {ts: number};
/** A photo as this section lists and edits it. */
interface TopoSectionPhoto extends TopoModalPhoto {
  /** Stored in the database (false: held in this session only). */
  db: boolean;
  storagePath?: string | null;
  mine?: boolean;
  /** The line being edited; absent when drawing a new one. */
  editLine?: TopoModalLine;
  /** A photo picked on this device and NOT posted yet: drawn on first, posted by Post topo. */
  draft?: TopoDraft;
}
/** A picked photo on its way to being a topo. */
interface TopoDraft {
  file: File;
  /** Discarded: whatever its upload still brings back is taken down. */
  cancelled: boolean;
  /** The stored photo once the upload landed. A retry after a refused line reuses it instead of posting the photo twice. */
  row: {id: string|number; storage_path: string}|null;
  /** The caption stored with it. */
  cap: string;
}
/** The carousel's height: topo photos are mostly tall. */
const SLIDE_H=340;
type FileTarget = HTMLInputElement & {files: FileList};

/** The route page's TOPO section: a carousel of photos with drawn lines, add / draw / edit / delete. Moved verbatim from RouteDetail.jsx (PR58); only the types were added. */
export default function TopoSection({route,onOpenRoute}: TopoSectionProps){
  const areaId=route.mountainId;const _topoSess=useSession();const _topoUid=_topoSess&&_topoSess.user&&_topoSess.user.id;
  const [localPhotos,setLocalPhotos]=useState<{id: string; url: string}[]>([]);
  const [localLines,setLocalLines]=useState<Record<string,LocalLine[]>>({});
  /* alert() blocked the whole page for a failed upload, in an app that reports every other
     write inline. It also hid WHICH photo failed, since the dialog outlives the row. This
     renders in the section, next to the thing that failed, and clears on the next attempt.
     Not swallowed either way — check:write-feedback exists because a silent failure behind
     a success message is the worse bug. */
  const [err,setErr]=useState<string|null>(null);
  const [viewerIdx,setViewerIdx]=useState<number|null>(null);
  const [drawFor,setDrawFor]=useState<TopoSectionPhoto|null>(null);
  /* A topo belongs to the route page it was posted from (0364): areaId is the whole PEAK on an alpine route, so reading by it put a north-face photo on every south-side route. */const dbTopos=useRouteTopos(USE_DB?route.id:null,areaId);const toposUnavailable=!!(USE_DB&&dbTopos&&dbTopos.isError);const topoCopy=topoEmptyCopy(toposUnavailable, climbNoun(route));/* No signal: useRouteTopos answered with the topos SAVED on this device, which may be fewer than the crag has. */const toposSavedOnly=!!(dbTopos&&dbTopos.data&&dbTopos.data._savedFrom==="media");

  const photos: TopoSectionPhoto[]=USE_DB
    ?(dbTopos.data||[]).map(function(t: TopoRow){const _u=topoPhotoUrl(t.storage_path);return {id:t.id,url:_u,db:true,storagePath:t.storage_path,alt:t.alt||null,caption:t.caption||null,moderation:t.moderation||"visible",mine:!!(_topoUid&&t.created_by===_topoUid),saveEntry:{url:_u,kind:"topo",areaId:areaId,routeId:route.id,row:t},
        lines:(t.topo_lines||[]).filter(function(l){return l.route_id===route.id;}).slice().sort(function(a,b){return (b.created_at||"").localeCompare(a.created_at||"");}).map(function(l){return Object.assign({},l,{mine:!!(_topoUid&&l.created_by===_topoUid)});}),
        /* Lines on this photo by anyone else, for ANY route: deleting the photo would take theirs with it (cascade). */
        othersDrew:(t.topo_lines||[]).some(function(l){return l.created_by!==_topoUid;}),
        /* The other climbs drawn on a shared wall photo (0578), faint and lettered. */
        neighbours:topoNeighbours(t.topo_lines,route.id)};})
    :localPhotos.map(function(p){return {id:p.id,url:p.url,db:false,
        lines:(localLines[p.id]||[]).slice().sort(function(a,b){return b.ts-a.ts;})};});

  /* The save from the drawing sheet. Its failure is shown IN the sheet: `err` above renders in the
     section, which the sheet covers, so a refused save used to look like a Save button that did nothing. */
  const [saving,setSaving]=useState(false);const savingRef=useRef(false);
  const [drawErr,setDrawErr]=useState<string|null>(null);
  /* The caption typed for a photo not posted yet; it goes up with the photo. */
  const [caption,setCaption]=useState("");
  /* The topo on show in the carousel, by id: a refetch or a new photo re-orders the list under an index. */
  const [shownId,setShownId]=useState<string|number|null>(null);
  /* A PHOTO OF THIS WALL MAY ALREADY BE UP (topo audit, 2026-12-02; 0578). Mountain Project and theCrag draw every
     climb of a wall on one photo; here each climb's page posted its own, so a crag of twelve routes wanted twelve
     uploads of the same rock. "Add a topo photo" now offers the photos already posted at this place (the wall at a
     crag, the peak on an alpine route) that do not carry this climb's line yet, before the file picker. Read only
     for a signed-in climber: a guest cannot draw. */
  const areaTopos=useAreaTopos(USE_DB&&_topoUid?areaId:null,!!(USE_DB&&_topoUid));
  const [choosing,setChoosing]=useState(false);/* FETCHING, not isPending: React Query v5 holds a DISABLED query (no area on the route) pending forever, and the chooser said "Checking…" for good (code review of #4174). */const areaToposPending=!!(USE_DB&&_topoUid&&areaId&&areaTopos.fetchStatus==="fetching"&&!areaTopos.data);
  const shownIds=new Set(photos.map(function(p){return String(p.id);}));
  const candidates: TopoSectionPhoto[]=(areaTopos.data||[]).filter(function(t: TopoRow){return !shownIds.has(String(t.id))&&!(t.topo_lines||[]).some(function(l){return String(l.route_id)===String(route.id);});})
    .map(function(t: TopoRow){return {id:t.id,url:topoPhotoUrl(t.storage_path) as string,db:true,storagePath:t.storage_path,alt:t.alt||null,caption:t.caption||null,lines:[],neighbours:topoNeighbours(t.topo_lines,route.id)};});
  const pickFile=function(){
    /* Asked BEFORE the photo is chosen: a signed-out climber used to pick a photo and only then be told. */
    if(USE_DB&&!_topoUid){setErr("Sign in to add a topo photo.");return;}
    /* Still reading the wall's photos: open the chooser, which says so, rather than the file picker. */
    if(candidates.length||areaToposPending){setErr(null);setChoosing(true);return;}
    openPicker();
  };
  /* The file picker itself. Called straight from a tap (the chooser's Upload button included): a browser opens a
     file dialog only inside the gesture that asked for it. */
  const openPicker=function(){
    const inp=document.createElement("input");inp.type="file";inp.accept="image/*";
    inp.onchange=function(e: Event){const f=(e.target as FileTarget).files&&(e.target as FileTarget).files[0];if(f)addPhoto(f);};
    inp.click();
  };
  /* DRAW FIRST, THEN POST (owner note, 2026-12-24: "It was slow ... We need to allow them to draw the lines etc before
     uploading"). The photo used to be uploaded the moment it was picked, and the drawing sheet opened only once that had
     finished: on a slow connection a climber saw "Uploading…" and no drawing tools at all. The sheet now opens at once on
     the photo still on the phone; nothing leaves the device until Post topo, which sends the photo, its caption and the
     line together. The photo is scaled down in the background meanwhile (preparePhotoForUpload keeps the result), so
     posting is only the upload itself. */
  const addPhoto=function(file: File){
    setErr(null);setDrawErr(null);setCaption("");
    const draft: TopoDraft={file:file,cancelled:false,row:null,cap:""};
    const url=URL.createObjectURL(file);
    if(USE_DB)preparePhotoForUpload(file).catch(function(e: {message?: string}|null){
      /* A format this browser cannot read (a HEIC on a computer): there is nothing to draw on, so say it now, not after a drawing. */
      if(draft.cancelled)return;draft.cancelled=true;URL.revokeObjectURL(url);drawDirty.current=false;savingRef.current=false;setSaving(false);setDrawFor(null);setErr((e&&e.message)||"Couldn't read that photo.");
    });
    setDrawFor({id:"draft_"+Date.now(),url:url,db:USE_DB,lines:[],draft:draft});
  };
  const takeDown=function(row: {id: string|number; storage_path: string}){
    return deleteTopoPhoto(row.id,row.storage_path).catch(function(e){setErr((e&&e.message)||"Couldn't take down the cancelled photo. Delete it from the photo viewer.");}).then(function(){dbTopos.refetch();});
  };
  const submitLine=function(photo: TopoSectionPhoto,data: TopoDrawerResult){
    /* The ref, not the state: two taps inside one frame both read `saving` as false, and each stored a line. */
    if(savingRef.current)return;
    setErr(null);setDrawErr(null);
    const draft=photo.draft;const line=photo.editLine;
    /* A NEW PHOTO CAN GO UP AS IT IS (topo audit, 2026-11-23): a scanned or marked-up topo already shows its line, and the only way to post one was to draw over it. With nothing drawn the photo (and its caption) is kept and no line is stored; anyone can draw one on it later. */
    const noLine=!line&&data.points.length<2&&!(data.variants||[]).length&&!(data.pins||[]).length;
    if(photo.db){
      savingRef.current=true;setSaving(true);
      const cap=caption.trim();
      const CANCELLED={};
      /* The photo first (a draft only), then the line on it. */
      const ready: Promise<string|number>=!draft?Promise.resolve(photo.id)
        :draft.row?(draft.cap===cap?Promise.resolve(draft.row.id):updateTopoCaption(draft.row.id,cap).then(function(){draft.cap=cap;return (draft.row as NonNullable<TopoDraft["row"]>).id;}))
        :uploadTopoPhoto(areaId,route.id,draft.file,null,cap).then(function(row){
          /* Discarded while it was on its way up: the request cannot be called back, so the row it made comes down. */
          if(draft.cancelled){takeDown(row);throw CANCELLED;}
          draft.row=row;draft.cap=cap;return row.id;
        });
      ready.then(function(topoId){
        return line
          ?updateTopoLine(line.id,{points:data.points,pins:data.pins,label:data.label||null,variants:data.variants||[],variant_labels:data.variantLabels||[]})
          :(noLine?null:submitTopoLine(topoId,route.id,data.points,data.pins,data.label||null,data.variants,data.variantLabels));
      }).then(function(){
        if(draft&&draft.cancelled)return;
        drawDirty.current=false;dbTopos.refetch();if(draft){URL.revokeObjectURL(photo.url);if(draft.row)setShownId(draft.row.id);}setDrawFor(null);
      }).catch(function(e){
        if(e===CANCELLED||(draft&&draft.cancelled))return;
        const m=String((e&&e.message)||(line?"Couldn't save your changes":"Couldn't post that topo")).trim();setDrawErr(m+(/[.!?]$/.test(m)?"":".")+" Nothing you drew is lost. Try "+(draft?"Post topo":"Save topo")+" again.");
      }).then(function(){if(draft&&draft.cancelled)return;savingRef.current=false;setSaving(false);});
    } else {
      if(draft)setLocalPhotos(function(p){return [{id:String(photo.id),url:photo.url}].concat(p);});
      if(!noLine)setLocalLines(function(m){
        const o=Object.assign({},m);
        o[photo.id]=(o[photo.id]||[]).concat([{id:"line_"+Date.now(),points:data.points,variants:data.variants||[],variant_labels:data.variantLabels||[],pins:data.pins,label:data.label||null,ts:Date.now()}]);
        return o;
      });
      setShownId(photo.id);drawDirty.current=false;setDrawFor(null);
    }
  };

  /* REPORT AND APPEAL (topo audit, 2026-11-23). report_content has taken 'topo' since 0263 and nothing in the app
     opened the sheet for one; a line's words became reportable with 0492. The sheets open over
     the viewer, so closing one returns to the photo. Offered only where App registered the opener: a signed-out
     or seed session shows no control rather than one that fails. */
  const report=(USE_DB&&canReportContent())?function(kind: "topo"|"topo_line",id: string|number,label: string){openContentReport({kind:kind,id:String(id),label:label});}:undefined;
  const appeal=(USE_DB&&canAppeal())?function(kind: "topo"|"topo_line",id: string|number,label: string){openAppeal({kind:kind,id:String(id),label:label});}:undefined;
  const saveCaption=function(p: TopoModalPhoto,t: string){return updateTopoCaption(p.id,t).then(function(){return dbTopos.refetch();});};
  /* YOUR OWN TOPO CAN BE FIXED OR TAKEN DOWN (topo audit, 2026-10-24). updateTopoLine, deleteTopoLine
     and deleteTopoPhoto were written with their RLS (0026: own update / own delete) and never called, so
     a misplaced dot meant drawing a second line beside the first forever, and a photo posted on the
     wrong route could not come down. Mountain Project and 27 Crags both let the uploader edit and
     delete their own; like theirs, a photo other climbers have drawn on stays (it is theirs too) —
     so its uploader cannot take it down. */
  const drawDirty=useRef(false);
  /* CANCEL MEANS THE PHOTO TOO (owner, 2026-11-14: "I clicked discard but it still showed on the route page"). A
     picked photo is not posted until Post topo, so discarding normally leaves nothing behind. Two cases still have
     something to undo: the photo is on its way up, or it landed and its line was refused. Both come down (submitLine and
     here). It is asked whenever there is work to lose. */
  const dropDraw=function(){
    const d=drawFor;drawDirty.current=false;setDrawErr(null);setCaption("");setDrawFor(null);
    if(!(d&&d.draft))return;
    d.draft.cancelled=true;savingRef.current=false;setSaving(false);URL.revokeObjectURL(d.url);
    if(d.draft.row){setErr(null);takeDown(d.draft.row);}
  };
  const closeDraw=function(){
    const draft=drawFor&&drawFor.draft;
    if(saving&&!draft)return;
    if(!drawDirty.current&&!(draft&&(saving||draft.row||caption.trim())))return dropDraw();
    askConfirm(draft?{title:"Discard this topo?",body:"The photo and anything you drew on it are not kept.",confirmLabel:"Discard"}:{title:"Discard this drawing?",body:"The points and markers you placed are not saved.",confirmLabel:"Discard"}).then(function(ok){if(ok)dropDraw();});
  };
  /* Opens the editor on a photo already up. A guest is told before drawing, not when the save is refused. */
  const startDraw=function(p: TopoModalPhoto,l?: TopoModalLine){
    setDrawErr(null);
    if(USE_DB&&!_topoUid){setViewerIdx(null);setErr("Sign in to draw on a topo photo.");return;}
    setDrawFor(Object.assign({},p,l?{editLine:l}:{}) as TopoSectionPhoto);
  };
  const removeLine=function(p: TopoModalPhoto,l: TopoModalLine){
    return askConfirm({title:"Delete your line?",body:"Your line and its markers come off this photo for everyone. The photo stays.",confirmLabel:"Delete line"}).then(function(ok){
      if(!ok)return false;setErr(null);
      return deleteTopoLine(l.id).then(function(){return dbTopos.refetch();}).then(function(r){/* A photo from another climb is here only through THIS climb's line (0578): with its last one gone the photo leaves the list, and the viewer, kept at the same index, would show a different photo (code review of #4174). */if(!((r&&r.data)||[]).some(function(t: TopoRow){return String(t.id)===String(p.id);}))setViewerIdx(null);return true;}).catch(function(e){setErr((e&&e.message)||"Couldn't delete that line.");return false;});
    });
  };
  const removePhoto=function(p: TopoModalPhoto){
    return askConfirm({title:"Delete this topo photo?",body:"The photo, and any line you drew on it, come down for everyone.",confirmLabel:"Delete photo"}).then(function(ok){
      if(!ok)return false;setErr(null);
      return deleteTopoPhoto(p.id,(p as TopoSectionPhoto).storagePath).then(function(){setViewerIdx(null);return dbTopos.refetch();}).then(function(){return true;}).catch(function(e){setErr((e&&e.message)||"Couldn't delete that photo.");return false;});
    });
  };

  const at=Math.max(0,photos.findIndex(function(p){return p.id===shownId;}));const cur=photos[at];
  /* Your own line on the topo showing, when it is the one drawn there. */
  const myLine=USE_DB&&cur&&cur.lines[0]&&cur.lines[0].mine?cur.lines[0]:undefined;

  if(USE_DB&&dbTopos.isLoading)return <div style={{marginBottom:ROUTE_GAP}}><SL>TOPO</SL><LoadingRows C={C} label="Loading topo photos…" style={{padding:20}}/></div>;

  return <div style={{marginBottom:ROUTE_GAP}}>
    {/* No button up here (owner note, 2026-12-24: "We also don't need the top right add photo button there since we have it below that"). */}
    <SL>TOPO</SL>
    {err?<div role="alert" style={{background:C.redBg,border:"1px solid "+C.red+"66",borderRadius:12,padding:"8px 12px",marginBottom:8,display:"flex",alignItems:"center",gap:8}}><span style={{flex:1,fontSize:13,color:C.red,lineHeight:1.45}}>{err}</span><button onClick={function(){setErr(null);}} aria-label="Dismiss error" style={POP_CLOSE}>✕</button></div>:null}
    {!photos.length?
      <div style={{background:C.card,borderRadius:12,padding:"24px 16px",textAlign:"center"}}>
        <div style={{marginBottom:8,opacity:0.75,display:"flex",justifyContent:"center"}}><ActionIcon name="camera" size={24} color={C.textMuted}/></div>
        <div style={{fontSize:12,fontWeight:700,color:C.label,marginBottom:4}}>{topoCopy.head}</div>
        <div style={{fontSize:12,color:C.textMuted,lineHeight:1.5,marginBottom:12}}>{topoCopy.body}</div>
        {/* THE TWO STEPS, SPELLED OUT (owner note, 2026-12-23: "make it clear that they are able to add a photo of the peak or wall, etc., and that they can draw it"). The sentence above said both, and read as one line of prose; Mountain Project's and theCrag's topo flows are likewise two named steps (upload a photo, then draw on it). Not on a failed read: that box must not invite the first topo (check:topo-outage-copy). */}
        {toposUnavailable?null:<ol aria-label="How to add a topo" style={{listStyle:"none",margin:"0 auto 12px",padding:0,maxWidth:340,textAlign:"left",display:"flex",flexDirection:"column",gap:8}}>
          {[["1","Add a photo",climbNoun(route)==="problem"?"One you took of the boulder.":"One you took of the peak, face or wall."],["2","Draw the line on it","Tap along the "+climbNoun(route)+" to trace it, then add variations and markers for "+(climbNoun(route)==="problem"?"the crux and any hazard":"belays, bolts, the crux and rappels")+". Nothing is posted until you tap Post topo."]].map(function(st){return <li key={st[0]} style={{display:"flex",gap:12,alignItems:"flex-start"}}><span aria-hidden="true" style={{flexShrink:0,width:22,height:22,borderRadius:11,background:C.surface,border:"1px solid "+C.border,color:C.text,fontSize:12,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center"}}>{st[0]}</span><span style={{fontSize:12,lineHeight:1.45,color:C.textSub}}><b style={{color:C.label}}>{st[1]}.</b> {st[2]}</span></li>;})}
        </ol>}
        <button onClick={pickFile} style={BTN_QUIET(C)}>Add a topo photo</button>
      </div>
    :<>
      {/* A CAROUSEL (owner note, 2026-12-24: "if multiple topo photos are added, are we having a carousel scroll?"). The topos
          were a strip of 132px thumbnails, too small to read a line on. One topo now fills the width and is swiped
          through, exactly as the Photos tab does it: a counter, its caption under it, a rail of thumbnails. */}
      <PhotoSwiper items={photos} index={at} onIndex={function(i){setShownId(photos[i].id);}} label="Topos" height={SLIDE_H} counter style={{borderRadius:12,overflow:"hidden",background:C.card}} render={function(p,i){return <TopoSlide p={p} i={i} n={photos.length} height={SLIDE_H} near={Math.abs(i-at)<=1} onOpen={function(){setViewerIdx(i);}}/>;}}/>
      {(cur.moderation&&cur.moderation!=="visible")?<div style={{fontSize:12,fontWeight:700,color:C.amber,lineHeight:1.4,marginTop:8}}>{cur.moderation==="removed"?"Removed by ClimbMatch Safety":"Under review — only you see it"}</div>:null}
      {(cur.lines[0]&&cur.lines[0].label)?<div style={{fontSize:13,fontWeight:700,color:C.text,lineHeight:1.45,marginTop:8,overflowWrap:"anywhere"}}>{cur.lines[0].label}</div>:null}
      {cur.caption?<div style={{fontSize:13,color:C.textSub,lineHeight:1.45,marginTop:8,whiteSpace:"pre-wrap",overflowWrap:"anywhere",display:"-webkit-box",WebkitLineClamp:3,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{cur.caption}</div>:null}
      {photos.length>1?<div className="cm-hscroll" style={{display:"flex",gap:8,overflowX:"auto",overscrollBehaviorX:"contain",scrollbarWidth:"none",paddingTop:8}}>{photos.map(function(p,i){const on=i===at;return <button key={p.id} onClick={function(){setShownId(p.id);}} aria-label={"Show topo "+(i+1)} aria-current={on?"true":undefined} style={{flex:"0 0 64px",width:64,height:64,padding:0,borderRadius:8,overflow:"hidden",border:"2px solid "+(on?C.brand:"transparent"),opacity:on?1:0.62,background:C.card,cursor:"pointer"}}><MediaImg loading="lazy" decoding="async" thumb={64} src={p.url} alt="" style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}}/></button>;})}</div>:null}
      {/* Drawing is one tap from the page: it used to be found only inside the enlarged photo. */}
      <div style={{display:"flex",gap:8,marginTop:8}}>
        <button onClick={function(){startDraw(cur,myLine);}} style={{...BTN,flex:1,border:"1px solid "+C.border,background:C.surface,color:C.text}}>{myLine?"Edit your line":"Draw on this photo"}</button>
        <button onClick={pickFile} style={{...BTN_QUIET(C),flex:1}}>Add a topo photo</button>
      </div>
    </>}
    {toposSavedOnly?<div style={{fontSize:12,color:C.amber,lineHeight:1.45,marginTop:8}}>{"No signal. Showing the "+photos.length+" topo"+(photos.length!==1?"s":"")+" you saved on this device. Any others need a connection."}</div>:null}
    {photos.some(function(p){return p.lines[0]&&((p.lines[0].pins&&p.lines[0].pins.length)||(p.lines[0].variants&&p.lines[0].variants.length));})?<TopoPinLegend style={{marginTop:8}}/>:null}
    {(viewerIdx!=null&&photos[viewerIdx])?<TopoPhotoModal key={photos[viewerIdx].id} photo={photos[viewerIdx]} pos={{i:viewerIdx,n:photos.length,onPrev:function(){setViewerIdx((viewerIdx+photos.length-1)%photos.length);},onNext:function(){setViewerIdx((viewerIdx+1)%photos.length);}}} onClose={function(){setViewerIdx(null);}} onDraw={function(p){startDraw(p);}} onDescribe={(USE_DB&&photos[viewerIdx].db&&photos[viewerIdx].mine)?function(p,d){return updateTopoAlt(p.id,d).then(function(){return dbTopos.refetch();});}:undefined} onCaption={(USE_DB&&photos[viewerIdx].db&&photos[viewerIdx].mine)?saveCaption:undefined} onEditLine={USE_DB?startDraw:undefined} onDeleteLine={USE_DB?removeLine:undefined} onDeletePhoto={(USE_DB&&photos[viewerIdx].db&&photos[viewerIdx].mine)?removePhoto:undefined} onReport={photos[viewerIdx].db?report:undefined} onAppeal={photos[viewerIdx].db?appeal:undefined} onOpenRoute={onOpenRoute}/>:null}
    {/* ONE SHEET, two contents: the drawing editor, or (0578) THE CHOOSER — photos already posted at this place, then a new upload. They are never open together, so they share one backdrop. Escape is App's useDialogA11y: it clicks this backdrop, after letting a text field or the editor's held point (data-keeps-escape) have it first. */}
    {(drawFor||choosing)?createPortal(<div onClick={drawFor?closeDraw:function(){setChoosing(false);}} role="dialog" aria-modal="true" aria-label={drawFor?(drawFor.editLine?"Edit your line":"Draw this "+climbNoun(route)+"'s line"):"Add a topo"} style={{position:"fixed",inset:0,background:C.scrimStrong,zIndex:9500,display:"flex",justifyContent:"center",overflowY:"auto",overscrollBehavior:"contain"}}>
      <div onClick={function(e){e.stopPropagation();}} style={{background:C.bg,borderTopLeftRadius:18,borderTopRightRadius:18,width:"100%",maxWidth:520,marginTop:"auto",padding:"16px 16px 24px",border:"1px solid "+C.border,maxHeight:"calc(100dvh - 12px)",overflowY:"auto",overscrollBehavior:"contain",boxSizing:"border-box"}}>
        {drawFor?<>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
          <div style={{fontSize:14,fontWeight:800,...knotHead(C.brand)}}>{drawFor.editLine?"Edit your line":"Draw this "+climbNoun(route)+"'s line"}</div>
          <button onClick={closeDraw} style={POP_CLOSE} aria-label="Close">✕</button>
        </div>
        {/* Drawing on a photo other climbs are already on (0578): say whose lines are there, so a climber does not trace one of them by mistake. */}
        {(!drawFor.editLine&&drawFor.neighbours&&drawFor.neighbours.length)?<div style={{fontSize:12,color:C.textSub,lineHeight:1.5,marginBottom:12}}>{"Already drawn on this photo: "+drawFor.neighbours.map(function(nb){return nb.name;}).join(", ")+". Draw this "+climbNoun(route)+"'s line on its own."}</div>:null}
        <TopoDrawer key={drawFor.id+":"+(drawFor.editLine?drawFor.editLine.id:"new")} dirtyRef={drawDirty} sheetAsks initial={drawFor.editLine?{photoUrl:drawFor.url,points:drawFor.editLine.points,variants:(drawFor.editLine.variants||[]) as TopoPoint[][],variantLabels:drawFor.editLine.variant_labels||[],pins:(drawFor.editLine.pins||[]) as TopoDrawerPin[],label:drawFor.editLine.label||""}:{photoUrl:drawFor.url}} emptyLabel={drawFor.draft?"Post photo without a line":null} saveLabel={drawFor.draft?"Post topo":null} savingLabel={drawFor.draft?"Posting…":null} saving={saving} cancelMidSave={!!drawFor.draft} onCancel={closeDraw} onSubmit={function(data: TopoDrawerResult){submitLine(drawFor,data);}}
          foot={(drawFor.draft&&drawFor.db)?<label style={{display:"block",fontSize:12,fontWeight:700,color:C.text,marginBottom:12}}>Caption<span style={{fontWeight:400,color:C.textMuted}}> (optional)</span>
            <textarea aria-label="Caption (optional)" value={caption} onChange={function(e){setCaption(e.target.value);}} rows={2} placeholder="Which face this is, when you took it, what to watch for" style={{display:"block",width:"100%",boxSizing:"border-box",marginTop:8,padding:"8px 12px",borderRadius:8,border:"1px solid "+C.field,background:C.card,color:C.text,fontSize:13,fontWeight:400,lineHeight:1.45,fontFamily:"inherit",resize:"vertical",outline:"none"}}/>
          </label>:null}/>
        {drawErr?<div role="alert" ref={function(el: HTMLDivElement|null){if(el&&el.scrollIntoView)el.scrollIntoView({block:"nearest"});}} style={{background:C.redBg,border:"1px solid "+C.red+"66",borderRadius:12,padding:"8px 12px",marginTop:12,fontSize:13,color:C.red,lineHeight:1.45}}>{drawErr}</div>:null}
        </>:<>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
          <div style={{fontSize:14,fontWeight:800,...knotHead(C.brand)}}>Add a topo</div>
          <button onClick={function(){setChoosing(false);}} style={POP_CLOSE} aria-label="Close">✕</button>
        </div>
        {/* Opened before the wall's photos had loaded (a tap straight after the page opened): say so, and keep Upload live, rather than skipping to the file picker and missing the photo already up. */}
        {candidates.length
          ?<div style={{fontSize:13,color:C.textSub,lineHeight:1.5,marginBottom:12}}>{"Climbers have posted "+(candidates.length===1?"a photo":"these photos")+" here. Draw this "+climbNoun(route)+"'s line on "+(candidates.length===1?"it":"one")+", and the photo shows on this page with the lines already on it."}</div>
          :<div role="status" style={{fontSize:13,color:C.textMuted,lineHeight:1.5,marginBottom:12}}>{areaToposPending?"Checking for photos already posted here…":areaTopos.isError?"Couldn't check for photos already posted here. You can still upload one.":"No photos posted here yet."}</div>}
        {candidates.length?<div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:16}}>
          {<FirstFew items={candidates} first={6} noun="photos">{function(c){return <TopoThumb key={c.id} p={c} label="Draw on this photo" onOpen={function(){setChoosing(false);setDrawFor(c);}}/>;}}</FirstFew>}
        </div>:null}
        <button onClick={function(){setChoosing(false);openPicker();}} style={{...BTN,width:"100%",border:"1px solid "+C.border,background:"transparent",color:C.text}}>Upload a new photo</button>
        </>}
      </div>
    </div>,document.body):null}
  </div>;
}
