import { approachKeyOf } from "./approaches.js";
/* A crossing is read from the way in's own HAZARDS, never its notes or name: "Icicle Creek Road"
   and "Mountaineer Creek trail" are places, not fords. The chip only repeats a hazard already
   recorded on the card, so it can never claim a crossing nobody wrote down. */
export const APPROACH_CROSSING_RE=/\b(?:ford(?:s|ed|ing)?|wad(?:e|es|ed|ing)|(?:creek|river|stream) crossings?|cross(?:es|ed|ing)? (?:the )?[\w'’ -]{0,30}?(?:creek|river|stream|fork))\b/i;
/* A LOG bridge or log crossing over a creek is a crossing too, and the first pattern missed it:
   "Slick or partly submerged log bridges over Mountaineer Creek early season" is the Colchuck
   outlet hazard every Let it Burn party meets. It counts only when the same hazard names the water,
   so "downed logs" in an avalanche path does not. Measured over all 4,634 stored hazards; the
   remaining non-matches that say "crossing" are railway, glacier, moat, rib and border crossings. */
export const APPROACH_LOG_CROSSING_RE=/\blog (?:bridges?|crossings?)\b/i;
export const approachHasCrossing=haz=>haz.some(h=>{const t=String(h||"");return APPROACH_CROSSING_RE.test(t)||(APPROACH_LOG_CROSSING_RE.test(t)&&/\b(?:creek|river|stream)\b/i.test(t));});
export const primaryApproachIndex=vars=>{const i=vars.findIndex(v=>v&&v.primary===true);return i>=0?i:0;};
export const longFormApproachIndex=vars=>{const i=vars.findIndex(v=>v&&v.longForm===true);return i>=0?i:primaryApproachIndex(vars);};
/* WHICH CARD LEADS, AND WHICH CARRIES WHAT, for the APPROACH cards and the printed route sheet. With a way in PICKED
   (route._approach) it leads and the route-level numbers are its own. The paragraph is the picked way in's too,
   except on the way in the row itself stores when `longForm` marks another one: the row's paragraph then stays under
   the way in it describes. A DESCRIBED way in (no trailhead or numbers of its own) leads when picked, and the row's
   paragraph and numbers stay with the way in they describe, which the section then does not draw.
   `order` is [] when the route has no ways in listed. The APPROACH section and the printed sheet show order[0]
   ALONE once a route has two or more ways in (owner, 2026-12-25: only the way in picked under HOW YOU GET THERE).
   @param {any} route @returns {{ order: number[], prose: number, nums: number }} */
export function approachCards(route){
  const vars=(route&&Array.isArray(route.approachVariants)?route.approachVariants:[]).filter(Boolean);
  if(!vars.length)return {order:[],prose:-1,nums:-1};
  const ap=route._approach,sel=ap?vars.findIndex((v,i)=>approachKeyOf(v,i)===ap.key):-1,lf=longFormApproachIndex(vars);
  const lead=sel>=0?sel:primaryApproachIndex(vars);
  const marked=vars.some(v=>v.longForm===true);
  /* The row's NUMBERS are the stored (main) way in's; its PARAGRAPH is the longForm way in's when one is marked, else the main one's. */
  const mainCard=sel>=0&&ap.described?(ap.mainIndex!=null&&ap.mainIndex>=0&&ap.mainIndex<vars.length?ap.mainIndex:primaryApproachIndex(vars)):-1;
  return {order:[lead,...vars.map((_,i)=>i).filter(i=>i!==lead)],prose:mainCard>=0?(marked?lf:mainCard):sel<0||(ap.stored&&marked)?lf:sel,nums:mainCard>=0?mainCard:sel>=0?sel:lf};
}
/* A way in's `hours` is free text as often as a number: "Multi-day", "2 days", "4–5 from camp", "About 25 minutes from
   Glacier Notch". A value that names its unit is left alone (whole words: a bare \bh matched "high camp"); otherwise the
   unit goes after the FIRST number range ("under 1" -> "under 1 hr"). The page and the printed sheet both read this. */
export const approachHours=v=>/\b(?:hrs?|hours?|days?|mins?|minutes?)\b|\d\s*(?:h|m|min)\b/i.test(String(v))?String(v):String(v).replace(/(~?\d+(?:\.\d+)?(?:\s*(?:[-–]|to)\s*\d+(?:\.\d+)?)?)/,"$1 hr");
