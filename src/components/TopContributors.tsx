import type { Climber } from "../types/app.ts";
import { useState } from "react";
import { C, DB_UID, ME, pubName, seedAuthor, topContributors } from "../../ClimbMatchCore.jsx";
import { useAreaTopContributors, useProfilesByIds } from "../../lib/db.js";
import { USE_DB } from "../../lib/supabase.js";
import { clickable } from "../../lib/clickable";
import ActionIcon from "./ActionIcon.tsx";
import Av from "./Av.tsx";
import { FONT_DISPLAY } from "../../lib/fonts.js";

/** Points a first-placed contributor needs before the card calls them ★ Top Contributor. Must equal the floor in user_top_contributor_areas (0558). */
const TOP_CONTRIBUTOR_MIN_POINTS = 10;

/** One row of the `area_top_contributors` rpc: a contributor's uid and their POINTS (`n`, from contribution_points()). */
interface TopRow { contributor: string; n: number; }
/** The slice of a `useAreaTopContributors` result this component reads. */
interface TopQuery { data?: TopRow[] | null; isLoading?: boolean; isError?: boolean; }
/** A `profiles` row as `fetchProfilesByIds` maps it (snake_case kept, `showName` added). */
interface ProfileRow extends Pick<Climber, "name" | "username" | "avatar"> { id: string; showName?: boolean; }
interface ProfilesQuery { data?: ProfileRow[] | null; }
/** One board entry: a resolved real profile (`_real`, `count` is points) or a seed name (`count` is a tally). */
interface TopEntry { id?: string; name: string; username?: string; showName?: boolean; avatar?: string; count: number; _real?: boolean; }
/** What `onViewProfile` is handed: the signed-in account (`ME`), a resolved real profile, or a seed climber. */
export interface ViewableClimber { id?: number | string | null; name?: string | null; username?: string; showName?: boolean; avatar?: string; _real?: boolean; }
/** A seed-path contribution: only its route matters here. */
export interface SeedContribution { routeId?: string | number | null; }
/** Seed-path sun reports, keyed by route id. */
export interface SeedSunReport { uid?: number | string | null; name?: string | null; avatar?: string | null; }

export interface TopContributorsProps {
  /** The DB area id (or the seed mountainId) whose board this is; empty renders the seed tally over nothing. */
  areaId?: string | number | null;
  contribs?: SeedContribution[] | null;
  sunReports?: Record<string, SeedSunReport[]> | null;
  /** Bottom margin in px (default 8). */
  mb?: number | null;
  /** Replaces the TOP CONTRIBUTORS heading. */
  title?: string | null;
  onViewProfile?: (climber: ViewableClimber) => void;
  /** The route page's tighter variant: smaller type, no ★ Top Contributor pill. */
  compact?: boolean;
}

/* The area's contributor leaderboard. Its job (owner, 2026-12-02): THANK the climbers who
   improve this area's data, and let a reader see who knows it — not a second Ranks. Two
   callers: the area page gets the full card; the route page shows it on Overview only, above
   the Discussion, and passes `compact` — the same three rows, quieter, with no gold pill.
   It is mounted from ClimbMatch.jsx, not inside RouteDetail, so it can sit below panels
   mounted after RouteDetail.

   What the number counts, DB path: POINTS from contribution_points(), the one scorer behind
   this card, Ranks › Contributions and the profile badge (0333; trip reports 0338; wall
   orders 0485) — new climb 10, photo 5 per route, topo 5 per area, approved edit 2 per
   (place, field), new area 2, topo line 2, base check-in 2 per route once its
   spot is confirmed and is the route's Base pin (0672), trip report 2 per route per month, anything else 1. A
   bare logged climb scores nothing (0559: it counts on the climbing boards instead). New climbs, edits, areas and wall orders score only once
   APPROVED; logs and reports only when shared with Everyone. Climbers hidden from
   leaderboards, or blocked either way, are left off (0486). Seed fallback: one per
   activity/comment/photo row, a bare tally; the two paths never mix.

   The ★ Top Contributor pill (and the profile badge, user_top_contributor_areas, 0558) needs
   first place, a second contributor on the board, and at least TOP_CONTRIBUTOR_MIN_POINTS —
   so 2 points against 1 is not "the area's top contributor".

   The row opens a profile only when there IS one to open. It used to carry cursor:pointer
   and an onClick unconditionally, and the DB path names contributors by auth uid, so a real
   contributor never matched the old sample climber list and the click did nothing at all — the
   dead-interaction shape. Resolution goes through seedAuthor rather than a bare
   `ME.name===c.name?ME`, so a real account that happens to share a seed climber's display
   name does not open its own profile from someone else's row. */
/**
 * TOP CONTRIBUTORS for an area: the three climbers with the most contribution points (the DB rpc), or on the seed
 * path a tally of seed activity. Always renders once the read settles — an empty board invites the first
 * contribution, a failed read says it failed — and a row opens that climber's profile.
 */
export default function TopContributors({ areaId, contribs, sunReports, mb, title, onViewProfile, compact }: TopContributorsProps) {
  const dbTop: TopQuery = useAreaTopContributors(USE_DB ? areaId : null, 10);
  const [showAll, setShowAll] = useState(false);
  const dbIds = (USE_DB && dbTop.data) ? dbTop.data.map(function (r) { return r.contributor; }) : [];
  const dbProfiles: ProfilesQuery = useProfilesByIds(dbIds);
  /* Rows from the rpc carry POINTS whether or not the profile read resolved a name; the seed tally is a bare count. */
  const fromDb = !!(USE_DB && dbTop.data && dbTop.data.length);
  const all: TopEntry[] = (USE_DB && dbTop.data && dbTop.data.length) ? dbTop.data.map(function (r) { const p = (dbProfiles.data || []).find(function (pp) { return pp.id === r.contributor; }); return { id: r.contributor, name: p ? (pubName(p) || "Climber") : "Climber", username: (p && p.username) || "", showName: !!(p && p.showName), avatar: (p && p.avatar) || "", count: r.n, _real: !!p }; }) : topContributors(areaId, contribs, sunReports, 10);
  /* Three rows until the climber opens the rest; places and the pill are always judged over ALL fetched rows so expanding never changes them. */
  const top = showAll ? all : all.slice(0, 3);
  /* The board used to return null when empty — and the live contributions ledger IS empty, so it had vanished from every area in every state. It now always renders once the read settles: an empty board says so and invites the first contribution, a failed read says it failed (never "nobody yet"), and only an in-flight read renders nothing. */
  if (USE_DB && areaId && dbTop.isLoading) return null;
  const contribsUnavailable = USE_DB && !!areaId && dbTop.isError && !top.length;
  const medal = ["#d4af37", "#c0c0c0", "#cd7f32"];
  /* Climbers level on points share a place, as on Ranks (1, 1, 3): each gets that place’s medal, and everyone level with the leader gets the pill. Before 0495 the order (account id) decided which of two equals was the Top Contributor. */
  const placeOf = function (c: TopEntry) { return all.filter(function (o) { return o.count > c.count; }).length; };
  /* The pill is a claim about the area, so it needs a rival and real work: first place, more than one contributor, and on the DB path at least TOP_CONTRIBUTOR_MIN_POINTS (0558 holds the profile badge to the same). The medal colours still show first place either way. */
  const isTop = function (c: TopEntry) { return placeOf(c) === 0 && all.length > 1 && (!fromDb || c.count >= TOP_CONTRIBUTOR_MIN_POINTS); };
  return <div style={{background:compact?C.surface:C.card,borderRadius:12,padding:compact?"12px 12px":"12px 16px",border:"1px solid "+C.border,marginBottom:mb!=null?mb:8}}><div style={{marginBottom:compact?8:12,fontFamily:FONT_DISPLAY,fontSize:18,fontWeight:600,letterSpacing:0.7,textTransform:"uppercase",color:C.text,lineHeight:1.2}}>{title||"TOP CONTRIBUTORS"}</div>{contribsUnavailable?<div style={{fontSize:13,color:C.textMuted,lineHeight:1.5}}>Couldn't load contributors just now — check your connection and try again.</div>:!top.length?<div style={{display:"flex",alignItems:"center",gap:8}}><span style={{width:18,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center"}}><ActionIcon name="award" size={15} color={C.textMuted}/></span><div style={{fontSize:compact?12:13,color:C.textSub,lineHeight:1.5}}>No contributors here yet. Add a photo or a correction to a climb in this area and you'll be first on this board.</div></div>:null}{top.map(function(c){/* EACH ROW THAT OPENS A PROFILE IS 44px (mobile audit, 2026-12-23): they were 26px, 9px apart. */ /* A real contributor opens THEIR profile by uid (a resolved row only); your own row opens yours. */const cl: ViewableClimber | null = c._real?(c.id===DB_UID?ME:{id:c.id,name:c.name,username:c.username,showName:c.showName,avatar:c.avatar,_real:true}):seedAuthor(c.name);const open=(onViewProfile&&cl)?function(){onViewProfile(cl);}:undefined;return <div key={c.id||c.name} {...(open?clickable(open):{})} style={{display:"flex",alignItems:"center",gap:8,minHeight:open?44:35,cursor:open?"pointer":"default"}}><span style={{width:18,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center"}}>{placeOf(c)<3?<ActionIcon name="award" size={15} color={medal[placeOf(c)]}/>:<span style={{fontSize:12,fontWeight:700,color:C.textMuted}}>{placeOf(c)+1}</span>}</span><Av src={c.avatar} size={compact?22:26}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:compact?13:14,fontWeight:700,color:C.text,overflowWrap:"anywhere"}}>{c.name}</div>{(isTop(c)&&!compact)?<span style={{display:"inline-block",fontSize:12,fontWeight:700,color:C.amber,background:C.amberBg,padding:"1px 8px",borderRadius:8,letterSpacing:0.3,marginTop:2}}>★ Top Contributor</span>:null}</div><span style={{fontSize:12,fontWeight:700,color:C.textMuted,flexShrink:0}}>{fromDb?c.count+" pts":c.count}</span></div>;})}{all.length>3?<button type="button" aria-expanded={showAll} onClick={function(){setShowAll(!showAll);}} style={{marginTop:12,minHeight:44,width:"100%",background:"transparent",border:"none",color:C.blue,fontSize:13,fontWeight:700,cursor:"pointer",padding:0}}>{showAll?"Show top 3":"Show top "+all.length}</button>:null}</div>;
}
