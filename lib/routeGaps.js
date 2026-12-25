import { KM_PER_MI } from "./unitFactors.js";
import { uImp } from "../ClimbMatchCore.jsx";
import { recordedTrackPts } from "./track";

/* A track-coverage gap, in the reader's own units. Rounded to a tenth deliberately: the gap
   is a measurement between a hand-placed pin and a recorded line, and two decimals would
   claim a precision neither record has. uImp() is the real boolean — uDistMi is a FORMATTER
   and is always truthy, the #641 trap. */
export function _gapDist(m){return uImp()?((Math.round(m/1000/KM_PER_MI*10)/10)+" mi"):((Math.round(m/100)/10)+" km");}
/* A scramble or walk-up is never roped (owner, 2026-10-25), so a stored count there invites no pitch table. */
export function gapPitches(r){return !!r&&!["bouldering","scrambling","hiking","scramble","hike"].includes(r.discipline)&&(r.pitches>1)&&!(r.pitchDetail&&r.pitchDetail.length);}
// "No line" is the MAP's own test (recordedTrackPts: long enough, not the pins joined up): a stored
// line the map will not draw is no line, so the gap note, the caption, the download and the walk-in
// panel can never disagree about whether a trail exists.
export function gapTrack(r){return !!r&&!recordedTrackPts(r.gpxPts,r.waypoints);}
