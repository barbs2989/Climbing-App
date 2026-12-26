import { POP_BACK } from "../../lib/popupChrome.js";
import { ScreenHero, HOME_GLOW } from "../../lib/ScreenHero";
import PageFigures from "./PageFigures.tsx";
import type { PageFigure } from "./PageFigures.tsx";
import { useWideScreen } from "../../lib/wideLayout.js";
import { C, ME } from "../../ClimbMatchCore.jsx";
import { Suspense, useEffect, useRef, useState } from "react";
import ScreenSkeleton from "./ScreenSkeleton.tsx";
import { PartnerSearch } from "../../lib/lazyScreens.js";
import CrewShareCard from "./CrewShareCard.tsx";
import CrewsViewSwitch from "./CrewsViewSwitch.tsx";
import type { CrewsView } from "./CrewsViewSwitch.tsx";
import { addCrewMember as dbAddCrewMember } from "../../lib/db";

type DiscoverTabId = string | number;
/** A climber as a list holds them: a seed climber (integer id) or a real profile (uuid). */
interface DiscoverTabPerson { id: DiscoverTabId; name?: string | null; objectiveIds?: ReadonlyArray<string> | null }
interface DiscoverTabRoute { id: string; name: string }
/** One stored notification row. */
/** A React Query result of which only the fields this tab reads are declared. */
interface DiscoverTabQuery<T> { data?: T | null; isError?: boolean }

export interface DiscoverTabProps {
  /** Opens a public group's event listed for the place searched (0570). */
  /** The Crews tab's figures (crews, next day, past), the ones Mine draws; null for a guest. */
  crewFigures: ReadonlyArray<PageFigure> | null;
  openGroupEvent: (groupId: string, eventId: string, groupName: string) => void;
  /** Where Find was opened from (a climb, an area page, a crew being filled), or null: Find draws ← Back to it. */
  findReturn: { kind: string; name: string } | null;
  onFindReturn: () => void;
  /** The last unlocked search (choice, place, discipline), so Find comes back as it was left. */
  searchMemory: { current: unknown };
  /** The real friends' ids (accepted connections), for Search by › Friends. */
  friendIds: ReadonlyArray<string>;
  /** The friends read failed: Friends says so instead of "no friends". */
  connectionsUnavailable?: boolean;
  /** The friends read has not landed yet: Friends waits instead of saying "no friends". */
  connectionsLoading?: boolean;
  /** Open Edit profile at one section ("availability"): the You card's way to add what a match % needs. */
  openEdit?: (section: string) => void;
  activeCrews: ReadonlyArray<{ id: DiscoverTabId; routeId?: string | number | null }>;
  areaCardById: (id: string | null | undefined) => unknown;
  blocked: ReadonlyArray<{ id: DiscoverTabId }>;
  /** Ids of the areas the climber saved. */
  bookmarks: ReadonlyArray<string>;
  connect: (c: DiscoverTabPerson) => void;
  connections: ReadonlyArray<DiscoverTabPerson>;
  /** An area the crew finder should open on (from an area page), or none. */
  crewFinderArea: unknown;
  /** The open-crews read failed: say so rather than "no crews". */
  crewListingsUnavailable: boolean;
  /** The token of a shared crew link the climber arrived on, or none. */
  crewShare: string | null;
  dbOpenCrews: ReadonlyArray<unknown>;
  freeWknd: boolean;
  friendState: (id: DiscoverTabId) => string;
  goTab: (id: string) => void;
  /** The Crews tab's Mine · Find switch (this screen is Find). */
  onCrewsView: (view: CrewsView) => void;
  /** START A CREW HERE: the climb or area this search is on, or null under My climbs & areas and Everyone (App opens the matching start sheet). */
  onStartHere: (place: { kind: "route"; route: DiscoverTabRoute } | { kind: "area"; area: { id: string; name: string; areaType?: string | null } } | null) => void;
  inviteToCrew: (crewId: DiscoverTabId, c: DiscoverTabPerson) => void;
  /** The crew being filled from this list ("Browse everyone" on its sheet), or none. */
  inviteCrew: unknown;
  /** Open the one invite sheet for everyone picked. */
  invitePicked: (crewId: DiscoverTabId, list: ReadonlyArray<DiscoverTabPerson>) => void;
  /** Leave invite mode and go back to that crew. */
  endInviteMode: () => void;
  /** Open one of my crews on the Crew tab (the "View crew" link beside an invite already sent). */
  openCrewCard: (crewId: DiscoverTabId) => void;
  mutuals: Record<string, ReadonlyArray<DiscoverTabPerson> | undefined>;
  /** Tell App which real climbers the partner cards show, so their mutual friends are asked for. */
  askMutualsFor: (ids: string[], caller?: string) => void;
  myAreasQ: DiscoverTabQuery<ReadonlyArray<unknown>>;
  myProfileRowQ: DiscoverTabQuery<{ discoverable?: boolean | null }>;
  objDates: Record<string, unknown>;
  /** The objectives read failed: say so rather than "no objectives". */
  objectivesUnavailable: boolean;
  /** The objectives read has not answered yet. */
  objectivesLoading?: boolean;
  /** The route rows of the saved climbs could not be read. */
  objectiveRowsFailed?: boolean;
  /** The route rows of the saved climbs are being read. */
  objectiveRowsLoading?: boolean;
  openAreaById: (id: string | null | undefined) => void;
  openMyAreas: (prefill: { areaId?: string; name?: string; areaType?: string; disciplines?: ReadonlyArray<string> } | null) => void;
  openRoute: (route: DiscoverTabRoute) => void;
  /** An area the partner search should open on, or none. */
  partnerArea: unknown;
  /** A climb the partner search should open on, or none. */
  partnerClimb: unknown;
  /** "partners" or "crews". */
  partnersMode: string;
  profile: { gender?: string | null };
  reqJoin: (crewId: DiscoverTabId, name: string) => void;
  /** Ids of the crews the climber has asked to join. */
  requestedCrewIds: ReadonlyArray<DiscoverTabId>;
  routeById: (id: string) => DiscoverTabRoute | undefined;
  setCrewFinderArea: (area: null) => void;
  setCrewShare: (token: null) => void;
  setInvitePrompt: (prompt: { climber: unknown; route: unknown }) => void;
  setLogbookTab: (tab: string) => void;
  setLoginOpen: (open: boolean) => void;
  setMutualModal: (c: unknown) => void;
  setPartnerArea: (area: null) => void;
  setPartnerClimb: (climb: null) => void;
  setPartnersMode: (mode: string) => void;
  setPrivacyOpen: (open: boolean) => void;
  setProfileModal: (c: unknown) => void;
  setResumeFor: (c: unknown) => void;
  setSavedKind: (kind: string) => void;
  setSharedRoute: (route: DiscoverTabRoute | null) => void;
  setStartCrew: (start: { mode: string; area: { id: string; name: string; areaType: string | null; disciplines: string[] }; partners: unknown[] }) => void;
  showToast: (message: string) => void;
  /** Opens the Crew tab's "Start a crew with <name>" sheet with this climber invited: a partner card's way to start a crew when you have none to invite them to. */
  startCrewWith: (c: DiscoverTabPerson) => void;
  toggleFreeWknd: () => void;
  uid: string | null;
}

/* tab==="discover"&& — the body of that branch of App, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from App is a prop of the same name. */
export default function DiscoverTab({crewFigures,openGroupEvent,findReturn,onFindReturn,searchMemory,friendIds,connectionsUnavailable,connectionsLoading,onCrewsView,onStartHere,openEdit,startCrewWith,inviteCrew,invitePicked,endInviteMode,openCrewCard,activeCrews,areaCardById,blocked,bookmarks,connect,connections,crewFinderArea,crewListingsUnavailable,crewShare,dbOpenCrews,freeWknd,friendState,goTab,inviteToCrew,mutuals,askMutualsFor,myAreasQ,myProfileRowQ,objDates,objectivesLoading,objectiveRowsFailed,objectiveRowsLoading,objectivesUnavailable,openAreaById,openMyAreas,openRoute,partnerArea,partnerClimb,partnersMode,profile,reqJoin,requestedCrewIds,routeById,setCrewFinderArea,setCrewShare,setInvitePrompt,setLogbookTab,setLoginOpen,setMutualModal,setPartnerArea,setPartnerClimb,setPartnersMode,setPrivacyOpen,setProfileModal,setResumeFor,setSavedKind,setSharedRoute,setStartCrew,showToast,toggleFreeWknd,uid}: DiscoverTabProps){
  /* review 5: the way back takes focus once on arrival, not on every re-render (which pulled a keyboard user back to the top) */const _focusedBack=useRef(false);
  /* ONE SEARCH (owner 2026-12-02, PR 2 of the Crews redesign): no Find partners / Join a crew switch. The place picked finds open crews first, then climbers, then offers Start a crew here (PartnerSearch hosts it; CrewFinder draws the crews, embedded). A hand-off that asked for CREWS (Home's Find crews, a shared crew link: partnersMode "crews") scrolls the crews into view once, and is then reset so a later visit does not jump. */
  const wide=useWideScreen();
  const [crewsFocus,setCrewsFocus]=useState(0);useEffect(function(){if(partnersMode==="crews"){/* not past a shared crew's card, which sits above the search (audit 2026-12-09) */if(!crewShare)setCrewsFocus(Date.now());setPartnersMode("partners");}},[partnersMode]); // eslint-disable-line react-hooks/exhaustive-deps -- react to the hand-off only; setPartnersMode is App's unmemoized setter
  return <div style={{padding:16}}>{findReturn?<div style={{marginBottom:12}}><button type="button" ref={function(el){if(el&&!_focusedBack.current){_focusedBack.current=true;if(document.activeElement===document.body)el.focus({preventScroll:true});}}} onClick={onFindReturn} aria-label={"Back to "+findReturn.name} title={"Back to "+findReturn.name} style={POP_BACK}>{"←"}</button></div>:null}<div style={wide?undefined:{background:HOME_GLOW,margin:(findReturn?"0":"-16px")+" -16px 12px",padding:"16px 16px 0"}}>{/* THE SAME TOP AS MINE (2026-12-26): on a phone the contour band, the Crews figures and the switch, so Mine · Find does not move when it is tapped. A guest has no crews to count and gets the band and the switch. */}{crewFigures?<PageFigures figures={crewFigures}/>:null}<CrewsViewSwitch view="find" onPick={onCrewsView} mb={wide?12:0}/></div><ScreenHero C={C} quiet bar="Find" title="Find a crew or a partner" sub="One search finds open crews and climbers. Pick which to see."/>{crewShare?<CrewShareCard token={crewShare} signedIn={!!uid} onJoin={function(cid){return dbAddCrewMember(cid,uid,"pending").then(function(){showToast("Request sent — the organizer will see it in Requests");try{localStorage.removeItem("cm_crew_share");}catch(_e){/* storage unavailable: the token is simply not cleared */}});}} onSignIn={function(){setLoginOpen(true);}} onDismiss={function(){setCrewShare(null);try{localStorage.removeItem("cm_crew_share");}catch(_e){/* storage unavailable: the token is simply not cleared */}}}/>:null}<Suspense fallback={<ScreenSkeleton C={C} label="Loading crews and climbers…"/>}><PartnerSearch onGroupEvent={openGroupEvent} place={null} searchMemory={searchMemory} friendIds={friendIds} friendsUnavailable={!!connectionsUnavailable} friendsLoading={!!connectionsLoading} crewFinder={{dbCrews:(dbOpenCrews),dbCrewsUnavailable:(crewListingsUnavailable),routeById:(routeById),areaById:(areaCardById),onOpenArea:(openAreaById),myAreas:(myAreasQ.data),savedAreaIds:(uid?bookmarks:[]),onOpenRoute:(openRoute),connections:(connections),onViewProfile:(function(c: DiscoverTabPerson,oc: unknown){setProfileModal(Object.assign({},c,{_joinCrew:oc}));}),onRequestJoin:(reqJoin),requested:(requestedCrewIds)}} onStartHere={onStartHere} crewsFocus={crewsFocus} onEditProfile={uid&&openEdit?openEdit:undefined} onOpenProfileTab={uid?()=>goTab("me"):undefined} areaCardById={areaCardById} onStartCrew={uid?startCrewWith:null} inviteCrew={inviteCrew} onInvitePicked={invitePicked} onEndInvite={endInviteMode} onOpenCrew={openCrewCard} mutuals={mutuals} onAskMutuals={askMutualsFor} myGender={profile.gender||""} freeWknd={freeWknd} onToggleFreeWknd={uid?toggleFreeWknd:undefined} /* FOURTH surface fed by useMyObjectives. `objectiveIds` is written from `wishlist`, so a failed read leaves it empty and this screen tells a climber who HAS objectives that they have none -- and then asks them to go save one. Same flag as the Logbook, one screen further out. */objectivesLoading={objectivesLoading} objectiveRowsFailed={objectiveRowsFailed} objectiveRowsLoading={objectiveRowsLoading} objectivesUnavailable={objectivesUnavailable} meListed={myProfileRowQ.data?!!myProfileRowQ.data.discoverable:undefined} onOpenPrivacy={()=>setPrivacyOpen(true)} routeById={routeById} onShowMutuals={(c: DiscoverTabPerson)=>setMutualModal(c)} onResume={(c: DiscoverTabPerson)=>setResumeFor(c)} blocked={blocked} onConnect={connect} onViewProfile={(c: DiscoverTabPerson,tab?: string)=>{const _sid=(c.objectiveIds||[]).find((id: string)=>ME.objectiveIds.includes(id));const sr=_sid?routeById(_sid):null;setSharedRoute(sr||null);setProfileModal(tab?Object.assign({},c,{_tab:tab}):c);}} objDates={objDates} initialClimb={partnerClimb} onConsumeInitial={()=>setPartnerClimb(null)} initialArea={partnerArea||crewFinderArea} onConsumeInitialArea={()=>{setPartnerArea(null);setCrewFinderArea(null);}} myAreas={myAreasQ.data} myAreasError={!!(myAreasQ.isError&&!myAreasQ.data)} onListMe={openMyAreas} notify={showToast} savedAreaIds={bookmarks} onOpenSaved={()=>{goTab("logbook");setLogbookTab("lists");setSavedKind("areas");}} friendState={friendState} crews={activeCrews} onInvite={inviteToCrew} onPlan={(c: DiscoverTabPerson,route: DiscoverTabRoute)=>setInvitePrompt({climber:c,route})} onPlanArea={(c: DiscoverTabPerson,area: { id: string; name: string; areaType?: string | null })=>setStartCrew({mode:"area",area:{id:area.id,name:area.name,areaType:area.areaType||null,disciplines:[]},partners:[c]})}/></Suspense></div>;
}
