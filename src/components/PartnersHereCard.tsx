import type { AreaRow } from "../types/app.ts";
import { tx } from "../../lib/tapWords.js";
import { usePartnerAreaCount, removePartnerArea, addPartnerArea, useFullProfile } from "../../lib/db";
import { okToUnlist } from "../../lib/listing-details.js";
import { useState, useEffect } from "react";
import Chevron from "./Chevron.tsx";
import { BTN_LINK, BTN } from "../../lib/buttonStyles.js";
import type { C as Palette } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY } from "../../lib/fonts.js";

export interface PartnersHereCardArea extends Pick<AreaRow, "id" | "name" | "area_type"> { disciplines?: string[] | null }
export interface PartnersHereCardListing { areaId?: string; disciplines?: unknown; freeFrom?: unknown; note?: unknown; [column: string]: unknown }
export interface PartnersHereCardProps {
  area: PartnersHereCardArea;
  C: typeof Palette;
  /** The signed-in climber's id; absent means signed out and the card asks to sign in. */
  uid?: string | null;
  /** The climber's own partner-area listings. */
  myListings?: PartnersHereCardListing[] | null;
  /** Opens the listing editor preset to this area (dates and climbing types). */
  onListMe?: (pre: { areaId: string; name: string; areaType?: string | null; disciplines: string[] }) => void;
  /** Opens Crews › Find already searching this area (the area page's two buttons). */
  onFindPartnersInArea?: (a: { id: string; name: string; areaType?: string | null }) => void;
  notify?: (msg: string) => void;
  /** Opens Groups Discover listing the groups near this area (0396). */
  onGroupsHere?: (area: PartnersHereCardArea) => void;
  openCrewCountAt?: (areaId: string) => number;
}

const CRAG_FAMILY = ["trad", "sport", "toprope", "aid", "bouldering"];
/**
 * PARTNERS HERE (owner 2026-12-17): the area page lists nobody. Two buttons open Crews › Find already searching this
 * area (its crews first, then its climbers, with the filters there); what stays is the count, List me here and the
 * groups link.
 */
export default function PartnersHereCard({ area, C, uid, myListings, onListMe, onFindPartnersInArea, notify, onGroupsHere, openCrewCountAt }: PartnersHereCardProps) {
  // CREWS HERE (0302): a crag session is a crew bound to this area; the number rides on the button.
  const crewN = openCrewCountAt ? openCrewCountAt(area.id) : 0;
  const on = !!uid;
  const countQ = usePartnerAreaCount(area.id, on);
  const [busy, setBusy] = useState(false);
  // OPTIMISTIC: the tap flips the button and the count at once; `optListed` holds the guess until the
  // refetched listings agree (the effect drops it then), and a failed write drops it straight away.
  const [optListed, setOptListed] = useState<boolean | null>(null);
  const serverListed = !!(myListings || []).find((l: PartnersHereCardListing) => l && l.areaId === area.id);
  useEffect(() => { setOptListed(null); }, [serverListed]);
  const listed = optListed == null ? serverListed : optListed;
  /* HIDDEN FROM PARTNER SEARCH (Settings): a listing is stored but shown to nobody, so the card may not say climbers can find you. */
  const meQ = useFullProfile(uid || null), hidden = !!(meQ.data && meQ.data.discoverable === false);
  /* The count is of OTHER climbers (partner_area_counts leaves the caller out), so your own tap does not move it. It added one for your own listing, read "1 climber listed here" at an empty crag, then "Nobody listed here yet" beside "Listed ✓" once the refetch landed (review 2026-11-23). */
  const count = countQ.data;
  const toggle = async () => {
    if (!on || busy) return;
    if (listed && !(await okToUnlist((myListings || []).find((l: PartnersHereCardListing) => l && l.areaId === area.id), area.name))) return;
    setBusy(true);
    setOptListed(!listed);
    try {
      if (listed) await removePartnerArea(uid, area.id);
      else await addPartnerArea(uid, area.id, []); /* ANY CRAG TYPE, as the other one-tap List me buttons write (ListMeInAreaBox, ListMeSwitch). This one wrote every type the AREA has, so a boulderer's one tap at a trad-and-sport crag listed them for trad and sport and the search's type filter found them under both (2026-11-26). The editor still offers the area's types. */
    } catch (e: unknown) { setOptListed(null); if (notify) notify((listed ? "Couldn’t remove your listing — " : "Couldn’t list you here — ") + ((e && (e as Error).message) || "try again")); }
    finally { setBusy(false); }
  };
  const openFind = () => onFindPartnersInArea && onFindPartnersInArea({ id: area.id, name: area.name, areaType: area.area_type });
  const findBtn = { ...BTN, width: "100%", boxSizing: "border-box" as const, minHeight: 44, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, border: "1px solid " + C.border, background: C.surface, color: C.text, fontSize: 14, fontWeight: 700, textAlign: "left" as const };
  return (
    <div style={{background: C.card,borderRadius: 12,padding: "12px 12px",marginBottom: 16}}>
      <div style={{ marginBottom: 8 }}>
        <div style={{fontFamily:FONT_DISPLAY,fontSize:18,fontWeight:600,letterSpacing:0.7,textTransform:"uppercase",color:C.text,lineHeight:1.2}}>Partners here</div>
        <div style={{ fontSize: 13, color: C.textSub, marginTop: 2 }}>{!on ? "Sign in to find crews and partners here." : countQ.isError ? "Couldn’t load who’s listed." : count == null ? "Counting…" : count === 0 ? (listed ? "You’re listed. Nobody else is yet." : "Nobody listed here yet — be the first.") : count + (listed ? " other climber" : " climber") + (count === 1 ? "" : "s") + " listed here or nearby"}</div>
      </div>
      {/* TWO WAYS INTO CREWS › FIND, set to this area (owner 2026-12-17): the page draws no crew or climber, and no filter. */}
      {on && onFindPartnersInArea ? <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
        <button onClick={openFind} aria-label={"Find crews at " + area.name + (crewN ? ", " + crewN + " open" : "")} style={findBtn}><span>{"Find crews here" + (crewN ? " · " + crewN + " open" : "")}</span><span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}><Chevron size={16} color={C.textMuted} /></span></button>
        <button onClick={openFind} aria-label={"Find partners at " + area.name} style={findBtn}><span>Find partners here</span><span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}><Chevron size={16} color={C.textMuted} /></span></button>
      </div> : null}
      {/* List me here is a full-width button on its own line (owner 2026-11-23). */}
      {on ? <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid " + C.border }}>
      <button data-cm-fill="" onClick={toggle} disabled={busy} aria-pressed={listed} aria-label={listed ? "Listed at " + area.name + tx(" — tap to remove") : "List me at " + area.name} style={{ width: "100%", boxSizing: "border-box", minHeight: 44, padding: "0 12px", borderRadius: 8, border: "1px solid " + (listed ? C.green : C.border), background: listed ? C.greenBg : "transparent", color: listed ? C.green : C.text, fontSize: 14, fontWeight: 800, cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1 }}>{listed ? "Listed ✓" : "List me here"}</button>
      {/* SAVE vs LIST ME (owner 2026-11-14: "whats the difference between saved areas and my areas?"). The page's
          Save area button is private: it adds the place to YOUR partner searches (My climbs & areas) but never lists you; this listing is what other climbers can see. One line says so. */}
      <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.45, marginTop: 8, marginBottom: 2 }}>{hidden ? "You’re hidden from partner search, so a listing here isn’t shown to anyone. Turn it on in Settings › Privacy & safety. Saving an area only adds the place to your own partner searches." : listed ? "Climbers searching for partners here can find you. Saving an area doesn’t list you — it only adds the place to your own partner searches." : "Listing makes you findable by climbers searching here. Saving an area doesn’t — it only adds the place to your own partner searches."}</div>
      {/* Once listed, the follow-up — when you can climb here and what — is a real, full-width control, not a bare word. */}
      {listed && onListMe ? (
        <button onClick={() => onListMe({ areaId: area.id, name: area.name, areaType: area.area_type, disciplines: (area.disciplines || []).filter((d: string) => CRAG_FAMILY.includes(d)) })} aria-label={"Add the dates and climbing types for your listing at " + area.name} style={{ width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: 12, marginTop: 8, marginBottom: 4, padding: "12px 12px", borderRadius: 8, border: "1px solid " + C.border, background: C.surface, color: C.text, cursor: "pointer", textAlign: "left" }}>
          <span aria-hidden="true" style={{ width: 32, height: 32, borderRadius: 8, background: C.blueBg, border: "1px solid " + C.blueDim, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></svg>
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 14, fontWeight: 800, color: C.text }}>Add dates or climbing types</span>
            <span style={{ display: "block", fontSize: 12, color: C.textMuted, marginTop: 2, lineHeight: 1.4 }}>When you can climb here, and what.</span>
          </span>
          <span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span>
        </button>
      ) : null}
      </div> : null}
      {/* GROUPS NEAR HERE (0396): a climber looking at a crag they are travelling to can find the local groups from it. */}
      {onGroupsHere ? <button onClick={() => onGroupsHere(area)} style={{ ...BTN_LINK(C), padding: "12px 0 0", fontSize: 13 }}>{"Climbing groups near " + area.name + " →"}</button> : null}
    </div>
  );
}
