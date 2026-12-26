/* Which route fields a climber can EDIT, per discipline — one rule, read by the edit sheet (SuggestFix) and by
   the route-page sections that render those fields, so the two cannot drift again.

   Why it exists (owner, 2026-11-18): "I only want to show options for editing that fits the situation or
   discipline." The sheet's old DROP map was written apart from the page's own section gates; measured that day
   (every chip × all 76 fields, page readers traced), a single-pitch sport or trad route was offered Trip shape,
   Published times, Camping & bivy, High point, First winter ascent, Ways in, Climbing route sections, Seasonal
   hazards and the descent/rappel set — none of which its page draws. Competitors agree on the line drawn here:
   Mountain Project, theCrag, OpenBeta and 27 Crags keep a crag ROUTE to its climbing facts (grade, length,
   pitches, bolts, protection, FA/FFA, location on the wall, rack); trip shape is a mountain/hike field (WTA,
   Camptocamp) and time estimates a mountain/big-wall one (SummitPost, SuperTopo).

   `cat` is the discipline the sheet is tailored to: the route's catOf() (so a trad line on a peak is "alpine"),
   or the chip an admin / an unfiled route picked. "hiking" is accepted here although the sheet has no hiking
   chip: SuggestFix passes it for a hiking route, whose page has no length or crux tile.
   `multiPitch` is true when the route (or the pitch count being entered) has more than one pitch.

   Every key in SuggestFix's FIELDS must have an entry; check:edit-scope fails on one that does not, and
   fieldScope() answers false for an unknown key rather than defaulting to "offer it". */

import { isNoRopeClass } from "./rack.js";
import { multiPitchByLength } from "./pitchCount.js";
import { iceCragShaped } from "./iceKind.js";

/** The crag disciplines — must equal CRAG_CATS in ClimbMatchCore.jsx (check:edit-scope compares them). */
export const CRAG = ["trad", "sport", "toprope", "aid", "bouldering"];
/** Roped crag disciplines: a crag minus bouldering. */
export const ROCK_CRAG = ["trad", "sport", "toprope", "aid"];
/** The mountain family: the disciplines with a Plan tab (and hiking). */
export const MOUNTAIN = ["alpine", "ice", "mixed", "mountaineering", "scrambling", "hiking"];

const all = () => true;
const inList = (list) => (c) => list.includes(c.cat);
const notIn = (list) => (c) => !list.includes(c.cat);
const mountain = inList(MOUNTAIN);
/* WATERFALL ICE AND CRAG MIXED take the crag page (lib/iceKind.js; owner, 2026-12-02): no Plan tab, so no trip plan,
   published times, trip shape or GEAR & ESSENTIALS, and their TECHNICAL STATS draw no gain or slope. They stay in the
   mountain family for everything their page still draws (approach, descent, rappels, camping, distance, base). */
const mountainPlan = (c) => mountain(c) && !c.iceCrag;
const crag = inList(CRAG);
/* The descent / rappel / pitch-by-pitch set. A single-pitch crag line is lowered off its anchor, so these
   have no section on its page (owner, 2026-11-18: DESCENT shows on MULTI-pitch sport and trad only). A crag
   line that already STORES one keeps it: its page still shows the value, so it must stay correctable. */
const pitchedSet = (c, k) => mountain(c) || (ROCK_CRAG.includes(c.cat) && (!!c.multiPitch || !!(c.has && c.has[k])));
/** Does the route already store field `k`? (scopeCtx().has) */
const stored = (c, k) => !!(c.has && c.has[k]);
/* Rappels: the pitched set minus the unroped disciplines (a scramble, a hike), unless one is stored. */
const roped = (c, k) => (pitchedSet(c, k) && !["scrambling", "hiking"].includes(c.cat) && !c.noRope) || stored(c, k);
/* A Class 1-3 route that crosses no glacier is not roped (lib/rack.js isNoRopeClass): it is asked no rope
   length, rope type or ropework, even when it stores one, because its page no longer draws ROPEWORK. Measured
   2026-11-25: 106 such routes store a rope note, and nearly every one says "no rope needed". */
const ropeAsked = (list) => (c, k) => !c.noRope && (list.includes(c.cat) || stored(c, k));

/** @typedef {{cat: string, iceCrag?: boolean, multiPitch?: boolean, singlePitch?: boolean, cragPin?: boolean, noRope?: boolean, has?: Record<string, boolean>}} ScopeCtx */
/** @type {Record<string, (c: ScopeCtx, k: string) => boolean>} */
export const FIELD_SCOPE = {
  // ── every discipline ──
  name: all, grade: all, fa: all, altNames: all, variations: all, rock: all, aspect: all, season: all,
  seasonalGuidance: all, climate: all, haz: all, watchOut: all, overview: all, beta: all,
  road: all, access: all, permit: all, permitUrl: all, approach: all, comms: all, emergency: all,
  crowds: all, partnerRequirements: all,
  /* OVERLAPPING FIELDS, merged into one editor each (owner, 2026-11-18): each of these renders into the same
     slot as the field named beside it, so a climber was asked the same thing twice. New text goes to the one
     editor; a route that already STORES the old field keeps its editor, because the page still shows that value
     (1,000+ routes hold pro tips and a when-to-go note, 220 a rappel count note — not migrated, so nothing is
     lost and nothing is bulk-written).
       proTips    → beta              (short beta already prints as PRO TIPS; one pencil opened both)
       bestSeason → seasonalGuidance  (enrichRoute already promotes it to the Best window when that is empty) */
  proTips: (c, k) => stored(c, k),
  bestSeason: (c, k) => stored(c, k),

  // ── basics ──
  /* FIRST FREE ASCENT only where a line can go up with aid first and free later (trad, aid, alpine, mixed). A
     sport or top-rope line is free from its first ascent; so is a boulder, a pure ice line, a walk-up and a
     scramble (add-a-climb audit, 2026-11-18: theCrag and OpenBeta record FFA against aided rock; 0 of 1,000
     sampled ice routes, 0 of 419 mountaineering and 0 of 565 scrambles carry one). Kept where one is stored. */
  ffa: (c, k) => inList(["trad", "aid", "alpine", "mixed"])(c) || stored(c, k),
  fwa: mountain,
  highPointFt: mountain,
  length: notIn(["mountaineering", "hiking"]),
  /* WHERE THE CRUX IS (`routes.crux`, owner 2026-11-18): the catalog holds a place, not a grade ("bulge about
     halfway up", "first bolt", "Roman Wall"), and it prints as a facts row on every discipline, so every
     discipline can state it — a boulder and a single pitch have a crux too. It was offered as a "Crux grade",
     which wrote a grade into a column of descriptions; the difficulty is the grade. */
  crux: all,
  /* OTHER DETAILS (0461; owner, 2026-11-18): a fact this discipline has no field for, as the climber's own label
     and value. Every discipline, because the gap it fills is whatever the tailoring above leaves out. */
  extraFacts: all,
  location: crag, rockQuality: crag, wet: crag, sun: crag,
  /* The SPLIT grades (add-a-climb audit, 2026-11-18). Hardest rock: an aid line's free climbing is its own grade
     beside the aid grade ("5.9 C1", Mountain Project), so aid asks it; a scramble's headline grade already IS its
     class, so a second rock grade only repeats it. Hardest ice: never on a scramble (0 of 565 carry one). Each is
     kept where one is stored. */
  rockGrade: (c, k) => inList(["alpine", "ice", "mixed", "mountaineering", "aid"])(c) || stored(c, k),
  iceGrade: (c, k) => inList(["alpine", "ice", "mixed", "mountaineering"])(c) || stored(c, k),
  face: mountain,
  alpineGrade: inList(["alpine", "mountaineering", "ice", "mixed"]),
  commit: (c) => mountain(c) || c.cat === "aid",
  aidGrade: inList(["aid", "alpine"]),
  pitchCount: inList(["trad", "sport", "alpine", "ice", "mixed", "aid", "mountaineering"]),

  // ── protection & gear ──
  protRating: inList(["trad", "sport", "aid", "alpine", "ice", "mixed"]),
  bolts: inList(["sport", "trad", "aid"]),
  anchor: inList(ROCK_CRAG),
  fixedGear: inList(["trad", "aid", "sport"]),
  ropeLen: ropeAsked(["trad", "sport", "alpine", "ice", "mixed", "aid", "mountaineering"]),
  ropeType: ropeAsked(["trad", "sport", "alpine", "ice", "mixed", "aid", "mountaineering"]),
  /* A scramble is never roped (the mountaineering rule, audit:mountaineering-rule), so it is asked no ropework,
     no rack and no rappels; a scramble that already stores one keeps its editor. */
  ropeNote: (c, k) => !c.noRope && (notIn(["toprope", "bouldering", "scrambling", "hiking"])(c) || stored(c, k)),
  draws: inList(["sport", "trad", "mixed", "aid"]),
  alpineDraws: inList(["trad", "aid", "alpine", "mixed"]),
  screws: inList(["ice", "mixed"]),
  /* Bouldering and sport edit their own count instead (pads, draws) — CragRack's pencil opens those. */
  rack: (c, k) => notIn(["bouldering", "sport", "scrambling", "hiking"])(c) || stored(c, k),
  /* GEAR & ESSENTIALS is mounted off CRAG_CATS only (owner 2026-10-21). */
  whatToBring: mountainPlan,
  pitchDetail: pitchedSet,

  // ── bouldering ──
  landing: inList(["bouldering"]), pads: inList(["bouldering"]), startType: inList(["bouldering"]),

  // ── approach, descent & camping ──
  /* Aid walls always show DESCENT (their page has, since before 2026-11-11); sport, trad and top-rope only
     when multi-pitch. */
  descentText: (c, k) => c.cat === "aid" || pitchedSet(c, k),
  /* rappelCountNote → rappelDetail: the note prints only INSIDE the station-by-station table, so the table is
     where a rappel count is told; the note stays editable where one is stored. */
  rap: (c, k) => roped(c, k), rappelDetail: (c, k) => roped(c, k), rappelCountNote: (c, k) => pitchedSet(c, k) && stored(c, k),
  dist: mountain, gain: mountainPlan, loss: mountainPlan, angle: mountainPlan,
  /* A crag climb is reached by its CRAG's walk-in (areas.approach), so it is not asked for ways in of its own;
     the 84 crag climbs that already store them (Zig Zag on Mount Erie) keep the editor, because their page
     draws those cards and the pencil on them opened nothing (2026-12-25). */
  approachVariants: (c, k) => mountain(c) || stored(c, k),
  /* A crag route's parking is the CRAG's pin (owner, 2026-11-18; areas.parking_*, 0378): the crag parking
     card edits it in the area's own editor, and one edit fills every route at that crag — as Mountain
     Project and theCrag hold parking on the crag. So a crag route offers no route waypoints, unless its
     crag cannot be edited (no catalog area, or one the area page does not edit), where the route pin is
     the only way to set parking — or the route already STORES its own pin, which trailheadPoint() shows
     ahead of the crag's, so it must stay correctable (the card's pencil opens it). The directions line
     follows: kept where the route stores one. */
  waypoints: (c) => mountain(c) || !c.cragPin || !!(c.has && c.has.waypoints),
  approachLogistics: (c) => mountain(c) || !c.cragPin || !!(c.has && c.has.approachLogistics),
  /* CAMPING & BIVY lives on the Plan tab. Follows the discipline the sheet is tailored to, not the route,
     so the crag "Parking spot" label and the camp editor never show together. */
  bivy: inList(["alpine", "mountaineering", "scrambling", "ice", "mixed"]),
  /* The two reviewed terrain facts the Conditions card reads (0490; lib/terrain.js): the disciplines that carry
     an alpine Conditions card, and no other. */
  glacierTravel: inList(["alpine", "mountaineering", "scrambling", "ice", "mixed"]), snowInSeason: inList(["alpine", "mountaineering", "scrambling", "ice", "mixed"]),
  // The date the usual line goes dry (0532): the same disciplines as the two facts it refines.
  snowFreeFrom: inList(["alpine", "mountaineering", "scrambling", "ice", "mixed"]),

  // ── conditions & logistics ──
  /* condWindow → seasonalGuidance: an overlay with no routes column, saying when conditions are in — what the
     Best window says. Kept where one is stored. */
  condWindow: (c, k) => inList(["alpine", "mountaineering", "ice", "mixed"])(c) && stored(c, k),
  objHaz: mountain,
  seasonalHazards: mountain,
  /* Trip shape, Published times and the Trip plan are planner facts; a crag page has no Plan tab, and no
     competitor offers them on a crag route. */
  outingShape: mountainPlan, timing: mountainPlan, itinerary: mountainPlan,
};

/**
 * Is field `k` offered for editing on a route of this discipline?
 * @param {string} k
 * @param {ScopeCtx} ctx
 * @returns {boolean}
 */
export function fieldScope(k, ctx) {
  const rule = FIELD_SCOPE[k];
  return rule ? !!rule(ctx, k) : false;
}

/** @param {unknown} v */
const _filled = (v) => Array.isArray(v) ? v.length > 0 : (v != null && String(v).trim() !== "");

/**
 * The scope context for a route, from its discipline category (catOf, or the sheet's chip) and its stored
 * fields. `pitchCount` overrides the stored pitch count (the sheet passes the one being typed).
 * @param {any} route
 * @param {string} cat
 * @param {number | null} [pitchCount]
 * @returns {ScopeCtx}
 */
export function scopeCtx(route, cat, pitchCount) {
  const r = route || {};
  const n = pitchCount != null && !Number.isNaN(pitchCount) ? pitchCount : (r.pitches != null ? Number(r.pitches) : null);
  const al = r.approachLogistics || {};
  /* No pitch count (or a placeholder 1) on a roped climb longer than a rope reaches is multi-pitch
     (lib/pitchCount.js multiPitchByLength, owner note 2026-11-25). A count the climber is TYPING decides alone. */
  const long = pitchCount == null && multiPitchByLength(r);
  return {
    cat,
    iceCrag: iceCragShaped(r, cat),
    multiPitch: (n != null && n > 1) || long,
    singlePitch: cat === "bouldering" || (n != null && n <= 1 && !long),
    cragPin: CRAG.includes(cat) && cragAreaEditable(r),
    noRope: isNoRopeClass(r),
    has: {
      descentText: _filled(r.descentText) || _filled(r.descent), rap: _filled(r.rappels), rappelDetail: _filled(r.rappelDetail),
      rappelCountNote: _filled(r.rappelCountNote), pitchDetail: _filled(r.pitchDetail),
      proTips: _filled(r.proTips), bestSeason: _filled(r.bestSeason), condWindow: _filled(r.condWindow),
      approachLogistics: _filled(al.trailheadDirection), waypoints: _filled(r.waypoints), approachVariants: _filled(r.approachVariants),
      ffa: _filled(r.ffa), rockGrade: _filled(r.rockGrade || r.rock_grade), iceGrade: _filled(r.iceGrade || r.ice_grade),
      rack: _filled(r.rack), ropeNote: _filled(r.ropeNote), ropeLen: _filled(r.ropeLen) || _filled(r.ropeLengthM), ropeType: _filled(r.ropeType),
    },
  };
}

/** The area types whose page lets climbers edit them (AreaSuggestFix). */
export const EDITABLE_AREA_TYPES = ["crag", "wall", "peak"];

/**
 * Can this route's own catalog area be edited in the area editor? RouteDetail's crag-wide facts
 * (`areaFactEdit`) and the crag parking card open it; the sheet then stops offering the route-level copy.
 * @param {any} route
 * @returns {boolean}
 */
export function cragAreaEditable(route) {
  const a = route && route._dbArea;
  return !!(a && a.id && EDITABLE_AREA_TYPES.includes(a.areaType));
}
