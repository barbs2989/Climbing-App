// Moved out of ClimbMatchCore.jsx verbatim so it can load lazily, off the first-paint
// bundle. It is rendered only from App (ClimbMatch.jsx) behind React.lazy + Suspense.
import { isCompletedTick } from "./ticks.js";
import { milesBetween } from "./geo.js";
import { FONT_DISPLAY } from "./fonts.js";
import { HOME_GLOW } from "./ScreenHero";
import { BTN_MAIN, VIEW_TAB } from "./buttonStyles.js";
import { tx } from "./tapWords.js";
import { DISC_LABELS as DL } from "./discLabels";
import { clickable } from "./clickable";
import { useState } from "react";
import { useWideScreen } from "./wideLayout.js";
import { useLeaderboard, useTopClimbs, useAreaPath, dbRouteToCamel, useVerifiedUsers, useCragRegular, useMyZip, usePartnerRowsByIds, useMatchObjectivesOfUsers, usePartnerAreasOfUsers, useReliabilityOf } from "./db";
import { C, CAT, summitedLog, ME, MOUNTAINS, ROUTES, catOf, haveMyLoc, inArea, lbRowName, pubName, routeAscentFt, seedHistoryFor, uDistMi, uDistMiUnitLong, uElev } from "../ClimbMatchCore.jsx";
import Av from "../src/components/Av.tsx";
import ActionIcon from "../src/components/ActionIcon.tsx";
import EmptyDrawing from "../src/components/EmptyDrawing.tsx";
import DiscIcon from "../src/components/DiscIcon.tsx";
import { rankGrade, styleGrade } from "./rankGrade";
import RankBreakdown from "./RankBreakdown";
import LoadingRows from "../src/components/LoadingRows.tsx";
import EmptyState from "../src/components/EmptyState.tsx";
import RankAreaPicker from "../src/components/RankAreaPicker.tsx";
import RankRidge from "../src/components/RankRidge.tsx";
import { realMatchPct } from "../src/components/RealClimberRow.tsx";

// Two populations. Signed in with the DB on, every row is a REAL climber from leaderboard()
// (0194), which counts on the server under anti-padding rules the ranked climber cannot edit.
// Signed out with the DB on there is no board to show: a guest is asked to sign in (`guest`).
// With no DB the board is the seed example set plus you. The two never mix: a real climber is never ranked against an invented one.
/* The area types the Crag regular row is drawn for: a crag and the walls inside it, nothing wider. */
const CRAG_REGULAR_TYPES=["crag","wall"];
export default function Leaderboards({notice,meLive,onView,onClimb,logs,connections,showOnRanks,blocked,rankDisc,setRankDisc,rankBoard,setRankBoard,routeById,logsUnavailable,connectionsUnavailable,uid,useDb,onSignIn}){const wide=useWideScreen();/* Ranks rows: ~42px on the website, 56 on a phone (competitor review batch A, item 8) */
  const real=!!(useDb&&uid);
  /* A GUEST IS ASKED TO SIGN IN (tester, 2026-12-30): every read here waits for a signed-in climber, so signed out there is no board, and "Nobody has scored on this board yet" told a newcomer nobody is on the app. */const guest=!!useDb&&!uid;
  const [breakFor,setBreakFor]=useState(null);
  const board=rankBoard,setBoard=setRankBoard;
  /* The tab OPENS on Near me (owner 2026-12-02: the active climbers around you), or Overall when there is nothing to measure from. Until the climber picks a scope it is DERIVED from their own zip (read first, so a climber with none never sees a Near-me board of one flash by), and follows a sign-in that lands after this mounted. */const [picked,setPicked]=useState(null);const myZipQ=useMyZip(real&&!picked?uid:null);const scopeWaiting=real&&!picked&&myZipQ.isPending&&myZipQ.failureCount===0;const scope=picked||(real&&myZipQ.data&&myZipQ.data.lat!=null?"near":"overall");const setScope=setPicked;const [lbN,setLbN]=useState(15);
  const [areaId,setAreaId]=useState("usa");
  /* By area’s Choose-an-area page (RankAreaPicker): null while the board shows, else the area that page stands on. */const [pickId,setPickId]=useState(null);const picking=scope==="area"&&pickId!==null;
  const [radiusMi,setRadiusMi]=useState(120);
  const disc=rankDisc,setDisc=setRankDisc;
  const gv=g=>{const m=g&&g.match(/5\.(\d+)([a-d]?)/);return m?parseInt(m[1])+(m[2]?("abcd".indexOf(m[2])+1)/4:0.5):0;};
  const vv=g=>{const m=g&&g.match(/V(\d+)/);return m?parseInt(m[1]):-1;};const wv=g=>{const m=g&&g.match(/WI(\d+)/);return m?parseInt(m[1]):-1;};
  // A discipline board reads the climber's counts IN that discipline (0323's stats.by); a real row
  // carries them, and the demo pool falls back to its totals.
  const byOf=pp=>(disc!=="all"&&pp._by)?(pp._by[disc]||{}):null;
  const peaksOf=(pp,k)=>{const b=byOf(pp);return b?((b.peaks&&b.peaks[k])||0):((pp.stats&&pp.stats.peaks&&pp.stats.peaks[k])||0);};
  const sendsOf=(pp,d,k)=>(pp.stats&&pp.stats.sends&&pp.stats.sends[d]&&pp.stats.sends[d][k])||0;
  const onsightsOf=(pp,d,k)=>(pp.stats&&pp.stats.onsights&&pp.stats.onsights[d]&&pp.stats.onsights[d][k])||0;
  const PEAK=["mountaineering","alpine","scrambling"];
  // Mirrors leaderboard() (0323) for the signed-out demo board: a conditions report is not a climb,
  // a Project is not a send, vert counts the climbs you finished, and a route scores its best log.
  const meStats=(()=>{
    const oneYrAgo=Date.now()-365*86400000;
    const rOf=l=>(routeById?routeById(l.routeId):ROUTES.find(x=>x.id===l.routeId));
    const climbs=(logs||[]).filter(l=>l.tickType!=="Conditions");
    const yrLogs=climbs.filter(l=>l.date&&new Date(l.date).getTime()>=oneYrAgo);
    const vertYr=yrLogs.filter(l=>isCompletedTick(l.tickType,l.stars)).reduce((s,l)=>{const r=rOf(l);return s+(r?(routeAscentFt(r)||r.routeFt||0):0);},0);
    const daysYr=new Set(yrLogs.map(l=>l.date)).size;
    const onsightRock={life:0,yr:0},onsightBoulder={life:0,yr:0};const onsightSplit={sport:{life:0,yr:0},trad:{life:0,yr:0}};
    const peaks={life:0,yr:0};const sends={};const classicIds=new Set();
    // Points weigh each DISTINCT sent route by that route's own grade, on ONE scale (lib/rankGrade.js).
    const gOf=r=>{const c=catOf(r);const sys=c==="bouldering"?"v":c==="ice"?"wi":c==="mixed"?"m":"yds";if(r.gradeNum!=null&&!isNaN(+r.gradeNum))return rankGrade(sys,r.gradeNum);const mm=(r.grade||"").match(/M(\d+)/);return sys==="v"?(/V/.test(r.grade||"")?rankGrade("v",vv(r.grade)):0):sys==="wi"?rankGrade("wi",Math.max(0,wv(r.grade))):sys==="m"?(mm?rankGrade("m",+mm[1]):0):gv(r.grade);};
    const best={},osRoutes={},seenRoute={};
    climbs.forEach(l=>{
      const r=rOf(l);if(!r)return;
      const recent=!!(l.date&&new Date(l.date).getTime()>=oneYrAgo);
      const firstOnRoute=!seenRoute[r.id];seenRoute[r.id]=1;
      if((l.tickType==="Onsight"||l.tickType==="Flash")&&firstOnRoute)osRoutes[r.id]=r;
      if(l.tickType==="Onsight"||l.tickType==="Flash"){
        const cat=catOf(r);const bucket=cat==="bouldering"?onsightBoulder:(cat==="trad"||cat==="sport")?onsightRock:null;
        if(bucket){bucket.life++;if(recent)bucket.yr++;}
        // sport and trad rank as separate boards, so keep their own tallies as well as the
        // combined `rock` one the "All" board and the legacy `rock` scope still read.
        if(cat==="trad"||cat==="sport"){const ob=onsightSplit[cat];ob.life++;if(recent)ob.yr++;}
      }
      if(!isCompletedTick(l.tickType,l.stars))return;
      if(r.classic)classicIds.add(r.id);
      if(summitedLog(l)&&PEAK.includes(r.discipline)){peaks.life++;if(recent)peaks.yr++;}
      const cat=catOf(r);const bucketKey=(cat==="trad"||cat==="sport")?"rock":cat;
      const bump=k=>{if(!sends[k])sends[k]={life:0,yr:0};sends[k].life++;if(recent)sends[k].yr++;};
      bump(bucketKey);if(bucketKey==="rock")bump(cat);
      const g=styleGrade(gOf(r),l.tickType),v=8+g*g*0.35;if(!best[r.id]||best[r.id].v<v)best[r.id]={r,v};
    });
    const keysOf=r=>{const c=catOf(r);return (c==="trad"||c==="sport")?[c,"rock"]:[c];};
    const pts={all:0},osPts={};
    Object.values(best).forEach(({r,v})=>{pts.all+=v;keysOf(r).forEach(k=>{pts[k]=(pts[k]||0)+v;});});
    Object.values(osRoutes).forEach(r=>{const c=catOf(r);if(c!=="trad"&&c!=="sport"&&c!=="bouldering")return;const g=gOf(r),v=10+g*g*0.3;keysOf(r).forEach(k=>{osPts[k]=(osPts[k]||0)+v;});});
    Object.keys(pts).forEach(k=>{pts[k]=Math.round(pts[k]);});Object.keys(osPts).forEach(k=>{osPts[k]=Math.round(osPts[k]);});
    return {logged:climbs.length,vertYr,daysYr,onsights:{rock:onsightRock,bouldering:onsightBoulder,sport:onsightSplit.sport,trad:onsightSplit.trad},peaks,sends,classicIds,pts,osPts};
  })();
  /* Spread the SELF OBJECT, not a bare ME. ME's counts are zeroed by the sign-in reset, so a bare ME scores a climber at 0 while the Profile counts them in full -- one climber, two answers. */const me={...(meLive||ME),routesLogged:meStats.logged,vertYr:meStats.vertYr,daysYr:meStats.daysYr,classics:(()=>{const had=new Set(seedHistoryFor(meLive||ME).filter(t=>t.route.classic).map(t=>t.route.id));return [...meStats.classicIds].filter(id=>!had.has(id)).length;})(),stats:{...ME.stats,onsights:meStats.onsights,peaks:meStats.peaks,sends:meStats.sends},_pts:meStats.pts,_osPts:meStats.osPts};
  // ── the real population (signed in) ──
  const version=(logs||[]).map(l=>(l._dbId||l.id||"")+(l.tickType||"")+(l.date||"")+((l.partnerIds||[]).length)).join("|");
  const radiusQ=radiusMi>=9000?500:radiusMi;
  const lbQ=useLeaderboard({scope,areaId:scope==="area"?areaId:null,radiusMi:scope==="near"?radiusQ:null,enabled:real&&!scopeWaiting,version});
  const topQ=useTopClimbs({scope,areaId:scope==="area"?areaId:null,disc,radiusMi:scope==="near"?radiusQ:null,enabled:real&&!scopeWaiting&&board==="climbs",version});
  const areaPathQ=useAreaPath(real&&scope==="area"&&areaId?areaId:null);
  const lbRows=real?(lbQ.data||[]):[];
  /* The ✓ for real rows (0232/0306): the RPC returns no verified column, so it read as seed-only. Unknown reads as no ✓. */const lbVerQ=useVerifiedUsers(lbRows.filter(r=>!r.is_me).map(r=>r.user_id));
  const noOrigin=real&&scope==="near"&&lbRows.some(x=>x.no_origin);
  const rowToPP=row=>{const s=(row.stats&&row.stats.all)||{};const base=row.is_me?{...(meLive||ME),id:0}:{id:row.user_id,name:row.name||"",username:row.username||"",showName:!!row.show_name,avatar:row.avatar||"",disciplines:Array.isArray(row.disciplines)?row.disciplines:[]};
    return {...base,_real:!row.is_me,...(row.is_me?{}:{verified:!!(lbVerQ.data&&lbVerQ.data.has(row.user_id))}),_uid:row.user_id,location:row.dist_mi!=null?(uDistMi(row.dist_mi)+" away"):(row.is_me?(base.location||row.location||""):(row.location||"")),_home:row.location||"",routesLogged:s.logged||0,vertYr:s.vertYr||0,daysYr:s.daysYr||0,classics:s.classics||0,stats:{sends:s.sends||{},peaks:s.peaks||{life:0,yr:0},onsights:s.onsights||{}},_by:s.by||{},_mo:{daysMo:s.daysMo||0,vertMo:s.vertMo||0,sendsMo:s.sendsMo||0},_pts:s.points||{},_osPts:s.onsightPts||{},_vouches:row.vouches||0,_contribs:row.contribs||0};};
  const ALL=real?lbRows.map(rowToPP).filter(pp=>(pp.id!==0||showOnRanks)&&!(blocked&&blocked.some(b=>b.id===pp._uid))):(showOnRanks?[me]:[]);
  const acount=id=>ROUTES.filter(r=>inArea(r.mountainId,id)).length;const aCur=real?((areaPathQ.data||[]).slice(-1)[0]||{}):(MOUNTAINS.find(m=>m.id===areaId)||{});const aChain=real?(areaPathQ.data||[]):(()=>{const out=[];let cur=MOUNTAINS.find(m=>m.id===areaId);let g=0;while(cur&&g++<10){out.unshift(cur);if(cur.id==="usa"||!cur.parentId||cur.parentId==="world")break;cur=MOUNTAINS.find(m=>m.id===cur.parentId);}return out;})();/* The names above the ranked area, the country left off, as the search’s hits print it. */const aTrail=aChain.slice(1,-1).map(a=>a.name);
  /* CRAG REGULAR (competitor review item 22, 2026-11-05): the most logged days at this crag in the last 90, two at least — Strava's Local Legend. Signed-in only, the same people the boards rank. ONLY ON A CRAG OR ONE OF ITS WALLS (owner 2026-12-25: it named a "crag regular" of the United States, By area's opening place): a country, state, region, range, canyon or peak is not a crag, so nothing is read or drawn there, nor while the area's type is still unread. */
  const regularHere=real&&scope==="area"&&!!areaId&&String(aCur.id||"")===String(areaId)&&CRAG_REGULAR_TYPES.includes(aCur.area_type);
  const regularQ=useCragRegular(regularHere?areaId:null,real);
  const personInArea=(pp,aid)=>!!(pp.objectiveIds&&pp.objectiveIds.some(id=>{const r=ROUTES.find(x=>x.id===id);return r&&inArea(r.mountainId,aid);}));
  const friendIdSet=new Set([0,...(connections||[]).map(c=>c.id)]);
  const withinRadius=pp=>radiusMi>=9000||!haveMyLoc()||milesBetween(ME,pp)<=radiusMi;
  // The server already scoped the real population; the demo pool is scoped here.
  const scopePeople=real?ALL:ALL.filter(pp=>scope==="near"?withinRadius(pp):scope==="friends"?friendIdSet.has(pp.id):scope==="area"?personInArea(pp,areaId):true);
  // Empty means nobody BUT you. Real friends are uuids the demo pool never held, so the old
  // `connections.length` test called a board of one full and ranked you #1 of 1.
  const othersInScope=scopePeople.filter(pp=>pp.id!==0).length;
  const friendsEmpty=scope==="friends"&&othersInScope===0;
  const nearEmpty=scope==="near"&&othersInScope===0;
  // sport and trad are their own boards, so match on catOf — `r.discipline` is the coarse
  // catalog value ("rock") and would put every crag route on both.
  const discMatch=r=>disc==="all"?true:((disc==="sport"||disc==="trad")?catOf(r)===disc:disc==="rock"?(catOf(r)==="trad"||catOf(r)==="sport"):r.discipline===disc);
  const scopeRoutes=ROUTES.filter(r=>{const mt=MOUNTAINS.find(m=>m.id===r.mountainId);return (scope==="area"?inArea(r.mountainId,areaId):scope==="near"?!!(mt&&withinRadius(mt)):true)&&discMatch(r);});
  const loggedOf=pp=>{const b=byOf(pp);return b?(b.logged||0):(pp.routesLogged||0);};
  const peopleForBoard=scopePeople.filter(pp=>pp.id===0||disc==="all"||(pp._real&&(sendsOf(pp,disc,"life")>0||loggedOf(pp)>0))||(disc==="rock"?(pp.disciplines||[]).some(d=>d==="sport"||d==="trad"||d==="rock"):(pp.disciplines||[]).includes(disc)));
  const SCOPES=[["overall","Overall"],["near","Near me"],["friends","Friends"],["area","By area"]];
  /* Every discipline the catalog files a climb under has a board: Top rope, Mixed and Aid sends used to count only on All. */const DISCS=[["all","All"],["sport",DL.sport],["trad",DL.trad],["toprope",DL.toprope],["bouldering",DL.bouldering],["alpine",DL.alpine],["mountaineering",DL.mountaineering],["scrambling",DL.scrambling],["ice",DL.ice],["mixed",DL.mixed],["aid",DL.aid]];
  const dn=disc;
  const vertOf=pp=>{const b=byOf(pp);return b?(b.vertYr||0):(pp.vertYr||0);};
  const daysOf=pp=>{const b=byOf(pp);return b?(b.daysYr||0):(pp.daysYr||0);};
  /* THIS MONTH (0663): Days, Sends and Vert since the 1st, overall or in the Climbing type; a real row carries them, the signed-out board offers none. */const moOf=(pp,k)=>{const b=byOf(pp);return b?(b[k]||0):((pp._mo&&pp._mo[k])||0);};
  // The grade that scores a board. Sport and trad rank separately, so each reads its own
  // ladder rather than the max of the two — a 5.13 sport climber must not carry that number
  // onto the trad board.
  const gradeFor=pp=>disc==="sport"?gv(pp.sportGrade):disc==="trad"?gv(pp.tradGrade):disc==="bouldering"?vv(pp.boulderGrade):disc==="ice"?wv(pp.iceGrade):Math.max(gv(pp.sportGrade),gv(pp.tradGrade));
  const onsightPts=pp=>{
    // Real rows and your own demo row carry points computed from each ROUTE's grade.
    if(pp._osPts){const o=pp._osPts;return disc==="all"?((o.rock||0)+(o.bouldering||0)):disc==="rock"?(o.rock||0):(o[disc]||0);}
    const w=g=>10+Math.max(0,g)*Math.max(0,g)*0.3;
    const rockW=w(Math.max(gv(pp.sportGrade),gv(pp.tradGrade)));
    const boulderW=w(vv(pp.boulderGrade));
    if(disc==="bouldering")return Math.round(onsightsOf(pp,"bouldering","life")*boulderW);
    if(disc==="sport"||disc==="trad")return Math.round(onsightsOf(pp,disc,"life")*w(gradeFor(pp)));
    if(disc==="rock")return Math.round(onsightsOf(pp,"rock","life")*rockW);
    return Math.round(onsightsOf(pp,"rock","life")*rockW+onsightsOf(pp,"bouldering","life")*boulderW);
  };
  const perfPts=pp=>{if(pp._pts)return pp._pts[disc]||0;const gi=gradeFor(pp);let vol;if(disc==="all"){const sends=pp.stats&&pp.stats.sends||{};vol=(sends.rock&&sends.rock.life||0)+(sends.bouldering&&sends.bouldering.life||0)+(sends.alpine&&sends.alpine.life||0)+(sends.ice&&sends.ice.life||0)+(sends.scrambling&&sends.scrambling.life||0)+(sends.mountaineering&&sends.mountaineering.life||0);}else{vol=sendsOf(pp,dn,"life");}return Math.round(vol*(8+Math.max(0,gi)*Math.max(0,gi)*0.35));};
  const B={
    /* NO VOUCHED BOARD (owner 2026-12-09): a board made a vouch something to collect, the pressure the vouch rules exist to resist (0640), and it was the one board that ranked what OTHER people said about a climber. The count stays on cards and profiles. */
    points:{id:"points",label:"Send points",val:pp=>perfPts(pp),disp:pp=>perfPts(pp).toLocaleString(),suffix:"pts",note:real?"Climbs a tagged partner confirmed, or that were recorded with GPS, scored by grade. Self-logged climbs count on the other boards.":undefined},
    peaksYr:{id:"peaksYr",label:"Peaks 1yr",val:pp=>peaksOf(pp,"yr"),suffix:"peaks · 12mo",note:"Different summits in the last 12 months: a Summit tick, or a climb you topped out on."},
    peaksLife:{id:"peaksLife",label:"Peaks all-time",val:pp=>peaksOf(pp,"life"),suffix:"summits",note:"Different summits, all time: a Summit tick, or a climb you topped out on."},
    sendsYr:{id:"sendsYr",label:"Sends 1yr",val:pp=>sendsOf(pp,dn,"yr"),suffix:"sends · 12mo",note:"Routes sent in this discipline over the last 12 months."},
    vert:{id:"vert",label:"Vert 1yr",val:pp=>vertOf(pp),disp:pp=>uElev(vertOf(pp)),suffix:"climbed · 12mo",note:"Height of the climbs you finished in the last 12 months — a peak’s gain from the trailhead, a crag route’s length."},
    onsight:{id:"onsight",label:"Onsight pts",val:pp=>onsightPts(pp),disp:pp=>onsightPts(pp).toLocaleString(),suffix:disc==="bouldering"?"flash pts":"onsight pts",note:"A cumulative score for first-try sends — onsights and flashes across every climb, weighted by grade."+(real?" Only climbs a partner confirmed or a GPS recording backs count.":"")},
    days:{id:"days",label:"Days 1yr",val:pp=>daysOf(pp),suffix:"days · 12mo",note:"Days with a logged climb in the last 12 months. Rewards showing up."},
    daysMo:{id:"daysMo",label:"Days this month",val:pp=>moOf(pp,"daysMo"),suffix:"days · this month",note:"Days with a logged climb since the 1st of this month. Starts again every month."},
    sendsMo:{id:"sendsMo",label:"Sends this month",val:pp=>moOf(pp,"sendsMo"),suffix:"sends · this month",note:"Different climbs sent since the 1st of this month. Starts again every month."},
    vertMo:{id:"vertMo",label:"Vert this month",val:pp=>moOf(pp,"vertMo"),disp:pp=>uElev(moOf(pp,"vertMo")),suffix:"climbed · this month",note:"Height of the climbs you finished since the 1st of this month — a peak’s gain from the trailhead, a crag route’s length. Starts again every month."},
    climbs:{id:"climbs",label:"Top climbs",routes:true,note:real?"The climbs the most climbers have shared a public trip report for in this scope, then the highest rated.":"The most-logged and highest-rated climbs in this scope."},
    contribs:{id:"contribs",label:"Contributions",val:pp=>pp._contribs||0,suffix:"pts",note:"Points for what a climber has added to the catalog once it went live: an approved new climb 10, a route photo or a topo 5, an approved new area, correction or area detail 2, a line drawn on a topo 2, a sun vote, start location or pairing 1; a trip report 2, once per climb per month; a logged climb 1. Each kind counts once per climb, so refining one fact or adding a second photo adds nothing. Only logs and reports shared with Everyone count. By area counts only what was added in that area and the places inside it."},classics_b:{id:"classics_b",label:"Classic climbs",val:pp=>real?(byOf(pp)?(byOf(pp).classics||0):(pp.classics||0)):new Set(seedHistoryFor(pp).filter(t=>t.route.classic).map(t=>t.route.id)).size+(pp.classics||0),suffix:"classics",note:"Distinct regional classic climbs logged — the must-do lines. Repeating one does not count twice."}
  };
  let ids;
    const base=[];
  if(disc==="all")ids=["points","onsight","vert","days","peaksLife","climbs"];
  else if(PEAK.includes(disc))ids=[...base,...(disc==="alpine"?["points"]:[]),"peaksYr","peaksLife","sendsYr","vert","days","climbs"];
  else ids=[...base,...((disc==="rock"||disc==="bouldering"||disc==="ice"||disc==="sport"||disc==="trad"||disc==="toprope"||disc==="mixed"||disc==="aid")?["points"]:[]),...((disc==="rock"||disc==="bouldering"||disc==="sport"||disc==="trad")?["onsight"]:[]),"sendsYr","vert","days","climbs"];
  ids=ids.concat(["classics_b"]);if(real)ids=ids.concat(["daysMo","sendsMo","vertMo","contribs"]);const BOARDS=ids.map(k=>B[k]);const LISTS=["classics_b"];const COMM=["contribs"];const MONTH=["daysMo","sendsMo","vertMo"];const monthBoards=BOARDS.filter(b=>MONTH.includes(b.id));const listBoards=BOARDS.filter(b=>LISTS.includes(b.id)),commBoards=BOARDS.filter(b=>COMM.includes(b.id)),perfBoards=BOARDS.filter(b=>!LISTS.includes(b.id)&&!COMM.includes(b.id)&&!MONTH.includes(b.id));
  const cur=BOARDS.find(b=>b.id===board)||perfBoards[0]||BOARDS[0];
  const medal=i=>String(i+1);
  const disp=pp=>cur.disp?cur.disp(pp):cur.val(pp);
  // Only a climber with something on THIS board is ranked on it (a row of 0s ranked nobody), and
  // equal scores share a rank (1, 2, 2, 4), as a results table does.
  const ranked=cur.routes?[]:peopleForBoard.filter(pp=>cur.val(pp)>0).sort((a,b)=>cur.val(b)-cur.val(a)||String(pubName(a)).localeCompare(String(pubName(b))));
  const rankAt=i=>{const v=cur.val(ranked[i]);let j=i;while(j>0&&cur.val(ranked[j-1])===v)j--;return j+1;};
  const meIdx=ranked.findIndex(pp=>pp.id===0);
  // The server returns only climbers in some board's top 100 (0379), so past #100 your place and the
  // board's size come from your own row's stats.standing, ranked over everyone in the scope.
  const myStanding=real&&!cur.routes?(((lbRows.find(r=>r.is_me)||{}).stats||{}).standing||null):null;
  const stdAt=myStanding?(myStanding["all|"+disc+"|"+cur.id]||[null,0]):null;
  const myRank=meIdx<0?null:(stdAt&&stdAt[0]!=null?stdAt[0]:rankAt(meIdx));
  const boardN=stdAt?Math.max(stdAt[1],ranked.length):ranked.length;
  const meUnranked=!cur.routes&&meIdx<0&&peopleForBoard.some(pp=>pp.id===0);
  const top=ranked.slice(0,100);
  const shown=top.slice(0,lbN);
  // Your own row is pinned under the table whenever the part on screen does not include it.
  const showMe=meIdx>=shown.length;
  /* No ⚑ Report column on the board (owner 2026-11-18: the signed-out board "looks cleaner"): Report is on the climber's profile, one tap on the row away. */
  const rankColor=n=>n===1?C.amber:n===2?C.textSub:n===3?C.orange:C.textMuted;
  const myByRoute={};if(cur.routes)(logs||[]).forEach(l=>{if(l.routeId)(myByRoute[l.routeId]=myByRoute[l.routeId]||[]).push(l);});const rr=cur.routes&&real?(topQ.data||[]).map(x=>{const r=dbRouteToCamel(x.route);return {r,reps:x.climbers||0,st:x.avg_stars!=null?+x.avg_stars:null,areaName:x.area_name};}):cur.routes?[...scopeRoutes].map(r=>{const a=(r.activity||[]).concat(myByRoute[r.id]||[]);const _rt=a.filter(x=>x&&x.stars>0);const st=_rt.length?_rt.reduce((q,x)=>q+x.stars,0)/_rt.length:null;return {r,reps:a.length,st};}).sort((a,b)=>b.reps-a.reps||(b.st||0)-(a.st||0)).slice(0,40):[];
  // A ranking row carries every board's numbers; the profile it opens gets only a profile.
  const viewOf=pp=>pp._real?{id:pp._uid,name:pp.name,username:pp.username,showName:pp.showName,avatar:pp.avatar,location:pp._home||"",disciplines:pp.disciplines||[],objectiveIds:[],_real:true}:pp;
  // Boards counted from logs -- the ones whose number opens the climbs behind it.
  const logBoard=!cur.routes&&!["contribs"].includes(cur.id);
  // A real row's number opens the climbs behind it (0357), on every board counted from logs.
  const canBreak=pp=>real&&logBoard&&!!pp._uid;
  /* The sheet gets its Total and private line from rank_breakdown()'s own summary row (0601); the tap only says which
     climber, board and type, and the board's unit. */
  /* the board's last re-read failed while its earlier rows stay on screen */const boardRefreshUnavailable=()=>lbQ.isError&&!!lbQ.data;
  const openBreak=pp=>setBreakFor({userId:pp._uid,areaId:scope==="area"?areaId:null,version,board:cur.id,disc,name:pubName(pp),isMe:pp.id===0,label:cur.label,total:disp(pp),fmt:disp(pp)+" "+cur.suffix,suffix:cur.suffix,totalNum:cur.val(pp),/* one breakdown query per opening (its key) */openedAt:Date.now(),/* the sheet's server total differs from the row: re-read the board so the row catches up */onNewer:()=>{if(real)lbQ.refetch();}});
  const _reg=regularHere&&regularQ.data?regularQ.data:null;
  const _regName=_reg?pubName({name:_reg.name,username:_reg.username,showName:!!_reg.show_name}):"";
  const regularRow=_reg?<div {...clickable(()=>onView&&onView({id:_reg.user_id,name:_reg.name,username:_reg.username,showName:!!_reg.show_name,avatar:_reg.avatar,location:"",disciplines:[],objectiveIds:[],_real:true}))} aria-label={/* what the row shows, in its order (WCAG 2.5.3) */"Crag regular "+_regName+(_reg.is_me?" — you":"")+" "+_reg.days+" days at "+(aCur.name||"this crag")+" in the last 90"} style={{display:"flex",alignItems:"center",gap:12,marginTop:8,padding:"8px 12px",borderRadius:12,background:C.card,border:"1px solid "+C.border,cursor:"pointer"}}><Av src={_reg.avatar} size={30}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:11,fontWeight:800,color:C.amber,letterSpacing:0.4,textTransform:"uppercase"}}>Crag regular</div>{" "}<div style={{fontSize:14,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{_regName}{_reg.is_me?<span style={{fontWeight:500,color:C.textMuted}}>{" — you"}</span>:null}</div>{" "}<div style={{fontSize:12,color:C.textMuted}}>{_reg.days+" days at "+(aCur.name||"this crag")+" in the last 90"}</div></div><ActionIcon name="user" size={16} color={C.textMuted}/></div>:null;
  /* YOUR MATCH % WITH EACH CLIMBER (owner 2026-12-02: Ranks also finds partners). The same score and the same reads as a Find-partners card
     (realMatchPct): their partner columns, the objectives that still count, their listed areas, both climbers' reliability. Read for the
     board's top 100 at once; a row whose reads have not landed, or with too little shared info to score, prints no %. */
  /* One id set per SCOPE (every real climber the server returned, in its order, most logged first), so changing the board or the type keeps each row's % instead of reading it all again. The reads cap at 200, so in a scope of more a climber past the first 200 shows no %. */
  const _mIds=real?ALL.filter(pp=>pp._real).map(pp=>pp._uid).slice(0,200):[];
  const mRowsQ=usePartnerRowsByIds(_mIds),mObjQ=useMatchObjectivesOfUsers(_mIds),mAreaQ=usePartnerAreasOfUsers(_mIds),mRelQ=useReliabilityOf(_mIds,real),myRelQ=useReliabilityOf(real&&uid?[uid]:[],real);
  /* A failed reliability read scores with the neutral prior, as Find partners does, rather than holding every % back. */const relUnavailable=mRelQ.isError,verUnavailable=lbVerQ.isError;const matchOf=pp=>{const id=pp._uid;if(!pp._real||!mRowsQ.data||!mObjQ.data||mObjQ.data[id]===undefined||!mAreaQ.data||mAreaQ.data[id]===undefined||myRelQ.isLoading||(lbVerQ.isPending&&!verUnavailable))return null;/* Their reliability record: wait while it is being read (the list keeps the previous set meanwhile, so absent is not yet "none"). */if(!relUnavailable&&mRelQ.isFetching&&!(mRelQ.data&&mRelQ.data[id]))return null;const row=mRowsQ.data[id];/* A climber who is not listed for partners gets no % (owner 2026-12-02): Find partners hides them, and a % reads as an invitation they opted out of. Unknown hides it too. */if(!row||row.discoverable!==true)return null;return realMatchPct(row,mObjQ.data[pp._uid],mAreaQ.data?mAreaQ.data[pp._uid]:undefined,lbVerQ.data?lbVerQ.data.has(pp._uid):undefined,mRelQ.data?mRelQ.data[pp._uid]:null,myRelQ.data&&uid?myRelQ.data[uid]:null);};
  /* What the row prints under the name, and so what its accessible name says there too -- one expression, read twice. */
  const lbWhere=pp=>{const m=matchOf(pp);return [pp.location,m!=null?(m+"% match"):""].filter(Boolean).join(" · ");};
  const lbRow=(pp,i,last)=>{const isMe=pp.id===0;const n=isMe&&myRank!=null?myRank:rankAt(i);return <div key={pp.id} style={{display:"flex",alignItems:"center",gap:12,/* content-box: the row draws minHeight + padding + border, so 36+6+1 = 43px on the website, 42+14+1 = 57 on a phone */minHeight:wide?36:42,padding:wide?"3px 8px":"8px 8px",background:isMe?C.card:(i%2?C.surface:"transparent"),boxShadow:isMe?`inset 0 0 0 1px ${C.brand}`:"none",borderBottom:last?"none":`1px solid ${C.borderLight}`}}>{/* NOT a button holding buttons (axe nested-interactive, WCAG 4.1.2; found 2026-11-18): the profile button, the points button and the Report button sit SIDE BY SIDE, so each is reachable and announced on its own. */}<button onClick={()=>onView&&onView(viewOf(pp))} aria-label={lbRowName("#"+n,pubName(pp),isMe,pp.verified,lbWhere(pp),disp(pp),cur.suffix)} style={{display:"flex",alignItems:"center",gap:12,flex:1,minWidth:0,alignSelf:"stretch",margin:0,padding:0,background:"transparent",border:"none",color:"inherit",font:"inherit",textAlign:"left",cursor:"pointer"}}><div style={{width:30,textAlign:"center",flexShrink:0,fontSize:14,fontWeight:800,color:rankColor(n),fontVariantNumeric:"tabular-nums"}}>{n}</div>{" "}<Av src={pp.avatar} size={32}/>{" "}<div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:600,overflowWrap:"anywhere",lineHeight:wide?1.25:undefined}}>{pubName(pp)}{isMe?<>{" "}<span style={{marginLeft:2,fontSize:12,fontWeight:700,color:C.blue,background:C.surface,border:`1px solid ${C.blueDim}`,borderRadius:4,padding:"1px 4px",verticalAlign:"middle"}}>YOU</span></>:pp.verified?<span style={{marginLeft:4,fontSize:12,color:C.green}}>✓</span>:null}</div>{" "}<div style={{fontSize:12,color:C.textMuted,overflowWrap:"anywhere",lineHeight:wide?1.25:undefined}}>{lbWhere(pp)}</div></div>{canBreak(pp)?null:<>{" "}<div style={{minWidth:60,textAlign:"right",flexShrink:0,fontSize:16,fontWeight:700,color:isMe?C.onSolid:C.blue,fontVariantNumeric:"tabular-nums"}}>{disp(pp)}</div></>}</button>{canBreak(pp)?<button onClick={()=>openBreak(pp)} aria-label={"How "+(isMe?"you got ":pubName(pp)+" got ")+disp(pp)+" "+cur.suffix} style={{minWidth:60,minHeight:36,textAlign:"right",flexShrink:0,fontSize:16,fontWeight:700,color:isMe?C.onSolid:C.blue,fontVariantNumeric:"tabular-nums",background:"transparent",border:"none",padding:0,cursor:"pointer"}}>{disp(pp)}</button>:null}</div>;};
  const lbUnavailable=real&&(cur.routes?(topQ.isError&&!topQ.data):(lbQ.isError&&!lbQ.data)),lbRefreshUnavailable=real&&(cur.routes?(topQ.isError&&!!topQ.data):(lbQ.isError&&!!lbQ.data)),lbLoading=real&&!lbUnavailable&&(cur.routes?topQ.isPending:lbQ.isPending);
  const areaNameUnavailable=real&&areaPathQ.isError;
  /* THE PAGE TOP'S FIGURES (owner picked look B of the Ranks more-branding mock-up, 2026-12-26): your place, your number on this board, and how far the next place up is. They stand where the opening sentence and the "You’re #N of M" row used to. A board still loading or unread draws dashes; Top climbs, a hidden climber and an unranked one get none (the lines below say why). The gap is left out at #1, and past the top 100, where the rows on hand are not your neighbours. */
  /* NO FIGURES AT THE TOP (owner note, 2026-12-26: "remove the numbers at the top of ranks page ie #1"): the #N · of M climbers, your number and the gap to the next place stood here for a day. Your place is your own row in the table (tinted, pinned under the list when it is further down) and the ridge. */
  const areaPicker=<RankAreaPicker real={real} ranked={{id:areaId,name:aCur.name||(areaNameUnavailable?"Couldn’t load this area’s name":real&&areaPathQ.isPending?"Loading…":"")}} trail={aTrail} browseId={picking?pickId:null} onBrowse={setPickId} onRank={id=>{setAreaId(id);setPickId(null);}}/>;
  /* In place of the switch, the menus and the board: with nothing read, none of them could change anything. */
  if(guest)return <div data-cm-ranks-signin="" style={{textAlign:"center",padding:"24px 20px 40px"}}><EmptyDrawing kind="ridge" style={{margin:"0 auto 12px"}}/><div style={{fontSize:16,color:C.text,fontWeight:600}}>Sign in to see the rankings</div><div style={{fontSize:13,color:C.textSub,margin:"8px auto 16px",lineHeight:1.5,maxWidth:320}}>Rankings are shown only to people who are signed in: overall, near you, among your friends or in one area.</div>{onSignIn?<button type="button" onClick={onSignIn} style={BTN_MAIN(C)}>Sign in</button>:null}</div>;
  /* Choosing an area is a page of its own, in place of the board (as the Climbs tab’s Route finder replaces its area
     page): while it is open nothing else here is drawn. The picker keeps ONE slot in this tree either way, so it stays
     mounted across opening and closing and can move focus and the scroll itself. */
  return (<div>
    {picking?null:<>
    {/* The band is Home's contour lines and glow, on a phone only; the four scopes are words with an orange underline, the Logbook's switch (four words, so the type follows the screen width and the row never scrolls). */}<div style={wide?undefined:{background:HOME_GLOW,margin:"-16px -16px 12px",padding:"16px 16px 0"}}><div role="group" aria-label="Ranked among" data-cm-rank-scopes="" style={{display:"flex",justifyContent:wide?"flex-start":"space-between",gap:wide?24:8,marginBottom:wide?12:0}}>{SCOPES.map(x=>{const on=scope===x[0];return <button key={x[0]} onClick={()=>setScope(x[0])} aria-current={on?"true":undefined} style={{...VIEW_TAB(C,on),fontSize:"clamp(13px,4.6vw,24px)",letterSpacing:"0.03em"}}>{x[1]}</button>;})}</div></div>
    {notice||null}
    {/* Your OWN row is `{...ME,routesLogged:logs.length,vertYr,...}`, so a failed climb_logs read
        does not blank this board -- it silently reports you as having climbed nothing and drops
        you down it. The "0 climbs to go" shape again, on a screen whose whole subject is counts.
        `check:outage` measured the screen changing and saying nothing; this is what changed. */}
    {logsUnavailable?<div style={{fontSize:12,color:C.amber,background:C.amberBg,border:"1px solid "+C.amber,borderRadius:8,padding:"8px 12px",marginBottom:8,lineHeight:1.45}}>Couldn’t load your climbs, so your own standing here is understated — this is not your real position.</div>:null}
    {(connectionsUnavailable&&scope==="friends")?<div style={{fontSize:12,color:C.amber,background:C.amberBg,border:"1px solid "+C.amber,borderRadius:8,padding:"8px 12px",marginBottom:8,lineHeight:1.45}}>Couldn’t load your friends, so this board is unread rather than empty.</div>:null}
    {lbUnavailable?<div style={{fontSize:12,color:C.amber,background:C.amberBg,border:"1px solid "+C.amber,borderRadius:8,padding:"8px 12px",marginBottom:8,lineHeight:1.45}}>Couldn’t load the rankings, so this board is unread rather than empty. Try again in a moment.</div>:lbRefreshUnavailable?<div style={{fontSize:12,color:C.amber,background:C.amberBg,border:"1px solid "+C.amber,borderRadius:8,padding:"8px 12px",marginBottom:8,lineHeight:1.45}}>Couldn’t refresh the rankings; showing earlier results.</div>:null}
    {scope==="near"?<div style={{marginBottom:12}}><div style={{fontSize:12,color:C.textMuted,marginBottom:8}}>{real?"Climbers whose home zip code is within this distance of yours":"Climbers based near "+ME.location}</div><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}><span style={{fontSize:13,color:C.textSub,fontWeight:600}}>Distance</span><span style={{fontSize:13,fontWeight:700,color:C.blue}}>{real?("Within "+uDistMi(radiusMi>=9000?500:radiusMi)):!haveMyLoc()?"Needs your location":radiusMi>=9000?"Any distance":("Within "+uDistMi(radiusMi))}</span></div><input aria-label={"Search radius in "+uDistMiUnitLong()} type="range" min={10} max={260} step={10} value={radiusMi>=9000?260:radiusMi} onChange={e=>{const v=+e.target.value;setRadiusMi(v>=260?99999:v);}} style={{width:"100%",accentColor:C.blue,cursor:"pointer"}}/>{noOrigin?<div style={{fontSize:12,color:C.textMuted,marginTop:8,lineHeight:1.45}}>Your account has no home zip code yet, so there is nothing to measure distance from — this board shows only you until it has one. Add a zip code in Edit profile.</div>:null}</div>:null}
    </>}
    {scope==="area"?<div style={{marginBottom:picking?0:12}}>{areaPicker}{picking?null:<>{regularRow}<div style={{fontSize:12,color:C.textMuted,lineHeight:1.4,marginTop:8}}>{real?<>Climbers who have logged climbs in <span style={{color:C.amber,fontWeight:700}}>{aCur.name||"this area"}</span>.</>:<>Climbers with objectives in <span style={{color:C.amber,fontWeight:700}}>{aCur.name||"the USA"}</span> · {acount(areaId)} route{acount(areaId)!==1?"s":""}.</>}</div></>}</div>:null}
    {picking?null:<>
    <div style={{position:"sticky",top:0,zIndex:6,background:C.bg,paddingTop:8,paddingBottom:8,marginBottom:2}}><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}><div><div style={{fontFamily:FONT_DISPLAY,fontSize:18,lineHeight:1.15,color:C.text,fontWeight:600,letterSpacing:0.7,textTransform:"uppercase",marginBottom:8}}>CLIMBING TYPE</div><select aria-label="Ranking discipline" value={disc} onChange={e=>setDisc(e.target.value)} className="cm-fsm" style={{width:"100%",padding:"9px 12px",borderRadius:8,border:`1px solid ${C.field}`,background:C.surface,color:C.text,fontSize:12,fontWeight:600,cursor:"pointer",outline:"none"}}>{DISCS.map(x=><option key={x[0]} value={x[0]}>{x[1]}</option>)}</select></div><div><div style={{fontFamily:FONT_DISPLAY,fontSize:18,lineHeight:1.15,color:C.text,fontWeight:600,letterSpacing:0.7,textTransform:"uppercase",marginBottom:8}}>RANKING</div><select aria-label="Ranking board" value={cur.id} onChange={e=>setBoard(e.target.value)} className="cm-fsm" style={{width:"100%",padding:"9px 12px",borderRadius:8,border:`1px solid ${C.field}`,background:C.surface,color:C.text,fontSize:12,fontWeight:600,cursor:"pointer",outline:"none"}}>{[["Performance",perfBoards],["This month",monthBoards],["Lists",listBoards],["Community",commBoards]].map((grp,gi)=>grp[1].length?<optgroup key={gi} label={grp[0]}>{grp[1].map(b=><option key={b.id} value={b.id}>{b.label}</option>)}</optgroup>:null)}</select></div></div></div>
    <div style={{padding:"12px 0 16px",borderBottom:"1px solid "+C.borderLight}}>
      {cur.note?<div style={{fontSize:12,color:C.textMuted,lineHeight:1.5,marginBottom:12}}>{cur.note}</div>:null}{!cur.routes&&!showOnRanks?<div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:"8px 12px",marginBottom:12,fontSize:12,color:C.textMuted,lineHeight:1.5}}>You’re hidden from leaderboards — you won’t appear in any ranking. Turn it back on in Settings › Privacy & safety.</div>:meUnranked?<div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:"8px 12px",marginBottom:12,fontSize:12,color:C.textMuted,lineHeight:1.5}}>{real&&(cur.id==="points"||cur.id==="onsight")?"You’re not ranked on this board yet. Have a partner confirm a climb, or record it with GPS, to place here.":MONTH.includes(cur.id)?"You’re not on this board yet. Log a climb this month to place here. The board starts again on the 1st.":"You’re not ranked on this board yet. Nothing you’ve logged counts toward it."}</div>:null}
      {lbUnavailable?<div style={{textAlign:"center",color:C.textMuted,fontSize:13,padding:"16px 0",lineHeight:1.5}}>This board couldn’t be read.</div>:lbLoading?<LoadingRows C={C} label="Loading rankings…" style={{padding:"16px 0"}}/>:cur.routes?(rr.length?<div>{rr.map((o,i)=><div key={o.r.id} {...clickable(()=>onClimb&&onClimb(o.r))} style={{display:"flex",alignItems:"center",gap:12,padding:"8px 4px",borderTop:i?`1px solid ${C.borderLight}`:"none",cursor:"pointer"}}><div style={{width:26,textAlign:"center",fontSize:i<3?18:13,fontWeight:800,color:i<3?C.amber:C.textSub,flexShrink:0}}>{medal(i)}</div><div style={{width:34,height:34,borderRadius:8,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,background:(CAT[catOf(o.r)]||{}).bg||C.surface}}><DiscIcon d={catOf(o.r)} size={18}/></div><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:600,overflowWrap:"anywhere"}}>{o.r.name}</div><div style={{fontSize:12,color:C.textMuted}}>{(o.areaName||(MOUNTAINS.find(m=>m.id===o.r.mountainId)||{}).name||"")+" · "+o.r.grade}</div></div><div style={{textAlign:"right",flexShrink:0}}><div style={{fontSize:14,fontWeight:700,color:C.amber}}>{o.st!=null?"★ "+o.st.toFixed(1):"★ —"}</div><div style={{fontSize:12,color:C.textMuted}}>{real?(o.reps+(o.reps===1?" climber":" climbers")):(o.reps+" logged")}</div></div></div>)}</div>:<EmptyState C={C} icon="mountain" art={<EmptyDrawing kind="peak"/>}>No climbs in this scope yet.</EmptyState>):((top.length&&!friendsEmpty&&!nearEmpty)?<div>{/* THE RIDGE (owner 2026-12-16): the first three rows on its summits, your own place as the knot below. It restates the rows under it, so it is drawn only where they are. */}<RankRidge C={C} peaks={top.slice(0,3).map((pp,i)=>({rank:pp.id===0&&myRank!=null?myRank:rankAt(i),name:pubName(pp),/* A summit's label is the number and its unit ("9 days"; not "9 days out", which read as "out of", owner 2026-12-24): the period ("· 12mo") is the column heading right under the ridge, and with it the label did not fit above a summit on a phone (mobile audit, 2026-12-23). "1 day", not "1 days": the unit is the suffix's first word. */value:(function(){var u=cur.suffix.split(" · ")[0];return disp(pp)+" "+(String(disp(pp))==="1"?u.replace(/^(\w+?)s\b/,"$1"):u);})(),isMe:pp.id===0}))} myRank={showOnRanks&&meIdx>=3?myRank:null} boardN={boardN} redrawKey={scope+"|"+disc+"|"+cur.id+"|"+(scope==="area"?areaId:"")}/><div aria-hidden="true" style={{display:"flex",alignItems:"center",gap:12,padding:"0 8px 8px",fontSize:11,fontWeight:700,color:C.label,letterSpacing:0.4,textTransform:"uppercase",borderBottom:`1px solid ${C.border}`}}><div style={{width:30,textAlign:"center"}}>#</div><div style={{flex:1,paddingLeft:42,color:C.textMuted}}>Climber</div><div style={{minWidth:60,textAlign:"right",whiteSpace:"nowrap",color:C.textMuted}}>{cur.suffix}</div></div><div>{shown.map((pp,i)=>lbRow(pp,i,i===shown.length-1))}</div>{top.length>lbN?<button onClick={()=>setLbN(n=>n+15)} style={{display:"block",minHeight:40,padding:"8px 16px",margin:"8px auto 2px",background:C.surface,color:C.blue,border:"1px solid "+C.border,borderRadius:20,fontSize:13,fontWeight:700,cursor:"pointer"}}>{"Show more · "+(top.length-lbN)+" left"}</button>:null}{showMe?<div style={{marginTop:8,paddingTop:8,borderTop:`1px dashed ${C.border}`}}>{lbRow(ranked[meIdx],meIdx,true)}</div>:null}<div style={{fontSize:12,color:C.textMuted,textAlign:"center",marginTop:8}}>{boardN>100?("The top 100 of "+boardN.toLocaleString()+" climbers ranked"):(boardN+(boardN===1?" climber":" climbers")+" ranked")}</div></div>:<div style={{textAlign:"center",color:C.textMuted,fontSize:13,padding:"16px 0",lineHeight:1.5}}><EmptyDrawing kind="ridge" style={{marginBottom:8}}/>{friendsEmpty?tx("No climbing friends yet. Tap any climber to view their profile and add them, then compare here."):nearEmpty?"No climbers logged near you yet. Try widening the distance.":"Nobody has scored on this board yet."}</div>)}
    </div>
    {breakFor?<RankBreakdown target={breakFor} boardBehind={real&&boardRefreshUnavailable()} onClose={()=>setBreakFor(null)}/>:null}
    {real?null:<div style={{fontSize:12,color:C.textMuted,textAlign:"center",marginTop:12,fontStyle:"italic",lineHeight:1.4}}>{tx("Days out reward showing up, not just hard numbers. Tap anyone to view and connect.")}</div>}
    </>}
  </div>);
}
