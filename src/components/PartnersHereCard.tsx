import { tx } from "../../lib/tapWords.js";
import { usePartnerAreaCount, usePartnersInArea, removePartnerArea, addPartnerArea, useCragRegular, useMyBlocked, useMatchObjectivesOfUsers, usePartnerAreasOfUsers } from "../../lib/db";
import { useState, useEffect } from "react";
import Chevron from "./Chevron.tsx";
import GroupEventsHere from "./GroupEventsHere.tsx";
import Av from "./Av.tsx";
import { clickable } from "../../lib/clickable";
import { BTN_LINK, BTN } from "../../lib/buttonStyles.js";
import type { ComponentType } from "react";
import type { C as Palette } from "../../ClimbMatchCore.jsx";
import type { PartnerRow, RealClimberRowProps } from "./RealClimberRow.tsx";
import PlaceFind from "./PlaceFind.tsx";
import type { PlaceFindKit } from "./PlaceFind.tsx";

export interface PartnersHereCardArea { id: string; name: string; area_type?: string | null; disciplines?: string[] | null }
export interface PartnersHereCardListing { areaId?: string; [column: string]: unknown }
export interface PartnersHereCardProps {
  area: PartnersHereCardArea;
  C: typeof Palette;
  /** The signed-in climber's id; absent means signed out and the card asks to sign in. */
  uid?: string | null;
  /** The climber's own partner-area listings. */
  myListings?: PartnersHereCardListing[] | null;
  /** Opens the listing editor preset to this area (dates and climbing types). */
  onListMe?: (pre: { areaId: string; name: string; areaType?: string | null; disciplines: string[] }) => void;
  onFindPartnersInArea?: (a: { id: string; name: string; areaType?: string | null }) => void;
  onViewProfile?: RealClimberRowProps["onOpen"];
  PartnerRow?: ComponentType<RealClimberRowProps>;
  notify?: (msg: string) => void;
  onStartCrew?: (area: PartnersHereCardArea) => void;
  onCrewsHere?: (area: PartnersHereCardArea) => void;
  /** Opens Groups Discover listing the groups near this area (0396). */
  onGroupsHere?: (area: PartnersHereCardArea) => void;
  /** Opens a public group's event listed here (0570): the event for a member, its group for anyone else. */
  onGroupEvent?: (groupId: string, eventId: string, groupName: string) => void;
  openCrewCountAt?: (areaId: string) => number;
  /** Crews › Find's search, minus the place (App's findKit); signed in only. With it the card draws that search set to this area in place of its three rows, See all and the crew buttons. */
  findKit?: PlaceFindKit | null;
}

const CRAG_FAMILY = ["trad", "sport", "toprope", "aid", "bouldering"];
export default function PartnersHereCard({ area, C, uid, myListings, onListMe, onFindPartnersInArea, onViewProfile, PartnerRow, notify, onStartCrew, onCrewsHere, onGroupsHere, onGroupEvent, openCrewCountAt, findKit }: PartnersHereCardProps) {
  // CREWS HERE (0302): a crag session is a crew bound to this area. Start one from the page you are on, or
  // see the open ones in Join a crew → By Area, preset to this area.
  const crewN = openCrewCountAt ? openCrewCountAt(area.id) : 0;
  const on = !!uid;
  /* CREWS › FIND, SET TO THIS AREA (owner 2026-12-02, PR 3 of the Crews redesign): signed in, the card keeps List me here on top and then draws the Crews tab's own search locked here -- open crews, climbers (the first five), Start a crew here -- with See more in Crews for the rest. */
  const _pf = on && !!findKit;
  const countQ = usePartnerAreaCount(area.id, on);
  const rowsQ = usePartnersInArea(area.id, null, null, on && !_pf, 3);
  const [busy, setBusy] = useState(false);
  // OPTIMISTIC: the tap flips the button and the count at once; `optListed` holds the guess until the
  // refetched listings agree (the effect drops it then), and a failed write drops it straight away.
  const [optListed, setOptListed] = useState<boolean | null>(null);
  const serverListed = !!(myListings || []).find((l: PartnersHereCardListing) => l && l.areaId === area.id);
  useEffect(() => { setOptListed(null); }, [serverListed]);
  const listed = optListed == null ? serverListed : optListed;
  /* The count is of OTHER climbers (partner_area_counts leaves the caller out), so your own tap does not move it. It added one for your own listing, read "1 climber listed here" at an empty crag, then "Nobody listed here yet" beside "Listed ✓" once the refetch landed (review 2026-11-23). */
  const count = countQ.data;
  /* CLIMBERS YOU BLOCKED are not shown here (review 2026-11-23): the search hides a climber who blocked YOU; the other
     direction is filtered on the screen, as Partners and the route page do, and this card did neither. Its count leaves
     them out in the database since 0498. */
  const blockedQ = useMyBlocked(on ? uid : null);
  /* Their match objectives, one read for the rows shown: without it every row said "Scoring match…" and never finished (review 2026-11-23). */
  const objQ = useMatchObjectivesOfUsers(on ? (rowsQ.data || []).map((p: PartnerRow) => p.id) : []);
  const blockedIds = new Set(((blockedQ.data || []) as Array<{ blockedId?: string }>).map((b) => String(b.blockedId)));
  const rows = (rowsQ.data || []).filter((p: PartnerRow) => p && p.id && String(p.id) !== String(uid) && !blockedIds.has(String(p.id)));
  /* THEIR LISTINGS, each with its own climbing types, dates and note (owner note 2026-11-26): the row's own columns merge
     every listing that matched and carry no note, so the card read the listing here, as Find partners does. */
  const lstQ = usePartnerAreasOfUsers(on ? rows.map((p: PartnerRow) => p.id) : []);
  const toggle = async () => {
    if (!on || busy) return;
    setBusy(true);
    setOptListed(!listed);
    try {
      if (listed) await removePartnerArea(uid, area.id);
      else await addPartnerArea(uid, area.id, []); /* ANY CRAG TYPE, as the other one-tap List me buttons write (ListMeInAreaBox, ListMeSwitch). This one wrote every type the AREA has, so a boulderer's one tap at a trad-and-sport crag listed them for trad and sport and the search's type filter found them under both (2026-11-26). The editor still offers the area's types. */
    } catch (e: unknown) { setOptListed(null); if (notify) notify((listed ? "Couldn’t remove your listing — " : "Couldn’t list you here — ") + ((e && (e as Error).message) || "try again")); }
    finally { setBusy(false); }
  };
  const openAll = () => onFindPartnersInArea && onFindPartnersInArea({ id: area.id, name: area.name, areaType: area.area_type });
  // CRAG REGULAR (competitor review item 22, 2026-11-05 — Strava's Local Legend): the climber with the most logged
  // days under this area in the last 90, two at least. Signed-in only, the same people the boards rank; a failed
  // read shows nothing rather than a wrong name. Opens their profile like a partner row does.
  const regularQ = useCragRegular(area.id, on);
  const reg = regularQ.data || null;
  const regName = reg ? (reg.show_name && reg.name ? reg.name : "@" + (reg.username || String(reg.name || "climber").toLowerCase().replace(/[^a-z0-9]/g, ""))) : "";
  const openRegular = () => { if (reg && onViewProfile) onViewProfile({ id: reg.user_id, name: reg.name || "Climber", username: reg.username, showName: !!reg.show_name, resumePublic: false, avatar: reg.avatar, disciplines: [], availability: [] } as unknown as Parameters<NonNullable<typeof onViewProfile>>[0]); };
  return (
    <div style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "12px 12px", marginBottom: 14 }}>
      <div style={{ marginBottom: 6 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: C.text, letterSpacing: 0.4, textTransform: "uppercase" }}>Partners here</div>
        <div style={{ fontSize: 12.5, color: C.textSub, marginTop: 2 }}>{!on ? "Sign in to see who climbs here." : countQ.isError ? "Couldn’t load who’s listed." : count == null ? "Counting…" : count === 0 ? (listed ? "You’re listed. Nobody else is yet." : "Nobody listed here yet — be the first.") : count + (listed ? " other climber" : " climber") + (count === 1 ? "" : "s") + " listed here or nearby"}</div>
      </div>
      {on && reg ? (
        <div {...(onViewProfile ? clickable(openRegular) : {})} aria-label={"Crag regular: " + regName + ", " + reg.days + " days here in the last 90" + (onViewProfile ? " — open their profile" : "")} style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8, padding: "8px 12px", borderRadius: 12, background: C.surface, border: "1px solid " + C.border, cursor: onViewProfile ? "pointer" : "default" }}>
          <Av src={reg.avatar} size={32} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 10.5, fontWeight: 800, color: C.amber, letterSpacing: 0.4, textTransform: "uppercase" }}>Crag regular</div>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: C.text, overflowWrap: "anywhere" }}>{regName}{reg.is_me ? <span style={{ fontWeight: 500, color: C.textMuted }}>{" — you"}</span> : null}</div>
            <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 1 }}>{reg.days + " days here in the last 90"}</div>
          </div>
          {onViewProfile ? <span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}><Chevron size={16} color={C.textMuted} /></span> : null}
        </div>
      ) : null}
      {!_pf && on && rows.length && PartnerRow ? <div style={{ marginTop: 6 }}>{rows.map((p: PartnerRow) => <PartnerRow key={p.id} p={p} listing={lstQ.data ? (lstQ.data as Record<string, RealClimberRowProps["listing"]>)[p.id] : undefined} objIds={objQ.data ? (objQ.data as Record<string, string[]>)[p.id] || [] : undefined} objErr={objQ.isError} onOpen={onViewProfile} />)}</div> : null}
      {!_pf && on && (count > 0 || rows.length) ? <button onClick={openAll} style={{ ...BTN_LINK(C), padding: "8px 0 0", fontSize: 12.5 }}>{"See all at " + area.name + " →"}</button> : null}
      {/* ACTIONS (owner 2026-11-23): List me here is a full-width button on its own line, ABOVE Start a crew here / Crews here. */}
      {on || onStartCrew || onCrewsHere ? <div style={{ marginTop: 10, paddingTop: 12, borderTop: "1px solid " + C.border }}>
      {on ? <button data-cm-fill="" onClick={toggle} disabled={busy} aria-pressed={listed} aria-label={listed ? "Listed at " + area.name + tx(" — tap to remove") : "List me at " + area.name} style={{ width: "100%", boxSizing: "border-box", minHeight: 44, padding: "0 12px", borderRadius: 8, border: "1px solid " + (listed ? C.green : C.blueDim), background: listed ? C.greenBg : C.blueBg, color: listed ? C.green : "#fff", fontSize: 13.5, fontWeight: 800, cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1 }}>{listed ? "Listed ✓" : "List me here"}</button> : null}
      {/* SAVE vs LIST ME (owner 2026-11-14: "whats the difference between saved areas and my areas?"). The page's
          Save area button is private: it adds the place to YOUR partner searches (My climbs & areas) but never lists you; this listing is what other climbers can see. One line says so. */}
      {on ? <div style={{ fontSize: 11.5, color: C.textMuted, lineHeight: 1.45, marginTop: 6, marginBottom: 2 }}>{listed ? "Climbers searching for partners here can find you. Saving an area doesn’t list you — it only adds the place to your own partner searches." : "Listing makes you findable by climbers searching here. Saving an area doesn’t — it only adds the place to your own partner searches."}</div> : null}
      {/* Once listed, the follow-up — when you can climb here and what — is a real, full-width
          control, not a bare word. It and "See all" used to spread `BTN_LINK` as an object; it is a
          FUNCTION of C, so both rendered as the browser's default grey button: tiny, hard to see,
          and the owner's first complaint about this card. */}
      {on && listed && onListMe ? (
        <button onClick={() => onListMe({ areaId: area.id, name: area.name, areaType: area.area_type, disciplines: (area.disciplines || []).filter((d: string) => CRAG_FAMILY.includes(d)) })} aria-label={"Add the dates and climbing types for your listing at " + area.name} style={{ width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: 12, marginTop: 8, marginBottom: 4, padding: "12px 12px", borderRadius: 8, border: "1px solid " + C.border, background: C.surface, color: C.text, cursor: "pointer", textAlign: "left" }}>
          <span aria-hidden="true" style={{ width: 32, height: 32, borderRadius: 8, background: C.blueBg, border: "1px solid " + C.blueDim, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></svg>
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 13.5, fontWeight: 800, color: C.text }}>Add dates or climbing types</span>
            <span style={{ display: "block", fontSize: 11.5, color: C.textMuted, marginTop: 2, lineHeight: 1.4 }}>When you can climb here, and what.</span>
          </span>
          <span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span>
        </button>
      ) : null}
      {!_pf && (onStartCrew || onCrewsHere) ? <div style={{ display: "flex", gap: 8, marginTop: on ? 8 : 0 }}>
        {onStartCrew ? <button onClick={() => onStartCrew(area)} style={{ ...BTN, flex: 1, border: "1px solid " + C.blueDim, background: C.blueBg, color:C.onSolid }}>Start a crew here</button> : null}
        {onCrewsHere ? <button onClick={() => onCrewsHere(area)} style={{ ...BTN, flex: 1, border: "1px solid " + C.border, background: C.surface, color: C.textSub }}>{"Crews here" + (crewN ? " · " + crewN : "")}</button> : null}
      </div> : null}
      </div> : null}
      {_pf && findKit ? <div style={{ marginTop: 12 }}><PlaceFind kit={findKit} place={{ mode: "area", area: { id: area.id, name: area.name, areaType: area.area_type || null }, limit: 5 }} onStartHere={onStartCrew ? () => onStartCrew(area) : null} onSeeMore={onFindPartnersInArea ? openAll : null} /></div> : null}
      {/* GROUPS NEAR HERE (0396): a climber looking at a crag they are travelling to can find the local groups from it. */}
      {onGroupEvent ? <GroupEventsHere areaId={area.id} uid={uid} onOpen={onGroupEvent} /> : null}
      {onGroupsHere ? <button onClick={() => onGroupsHere(area)} style={{ ...BTN_LINK(C), padding: "12px 0 0", fontSize: 12.5 }}>{"Climbing groups near " + area.name + " →"}</button> : null}
    </div>
  );
}
