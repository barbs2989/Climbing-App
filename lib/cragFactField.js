// Which field the editor opens at for a crag fact row. Moved verbatim out of RouteDetail.jsx (2026-10-29, PR56 of
// the component extraction): CragFactRows and CragFactSection in src/components/ both read it.

/** @type {Record<string, string>} */
export const FACT_FIELD={"Pitches":"pitchCount","Route length":"length","Wall height":"length","Rope":"ropeLen","Location":"location","Bolts":"bolts","Protection":"protRating","Anchor":"anchor","Aspect":"aspect","Season":"season","Rock quality":"rockQuality","Wet":"wet","Fixed gear":"fixedGear","Landing":"landing","Crash pads":"pads","Start":"startType","Crux":"crux","Rack":"rack",
  /* The TECHNICAL STATS tiles a climber can fill (owner note 2026-11-25: every stat shows, empty or not, as an Add). */
  "Boulder height":"length","Climb length":"length","Scramble section":"length","Total ascent":"gain","Approach gain":"gain","Distance":"dist","High point":"highPointFt","Base elevation":"highPointFt","Max slope":"angle","Rock":"rock"};

/* Facts that belong to the CRAG, WALL or PEAK, not to each line on it (owner, 2026-11-13: "if we don't need to
   have things on every route and can just consolidate it to the specific crag or subarea, that is better — or
   peak"). A route that does not state one shows its area's (or an ancestor's), and its Add opens the AREA's
   editor at that field, so one edit fills every route there. Value: the areas column AreaSuggestFix edits. */
/** @type {Record<string, string>} */
export const AREA_FACT_FIELD={"Aspect":"aspect","Season":"season_months","Rock":"rock"};

/* WHAT A FLAG ON A WHOLE CARD COVERS (owner, 2026-12-30: "it should be flagging for everything within those technical
   stats"). A card's flag carries the edit-form key of every fact the card shows. FACT_FIELD names most of them; these
   are the labels it does not hold because no Add button opens them. A derived tile (Avg grade, Vertical relief, Water
   sources, Prominence) has no key of its own: the flag's note and section name still say it. */
/** @type {Record<string, string[]>} */
const MORE_FACT_FIELDS={"Composite grade":["grade","rockGrade","alpineGrade","iceGrade","aidGrade","commit"],"Crux grade":["grade"],"Rock grade":["rockGrade"],"Round trip":["dist","outingShape"],"Total distance":["dist","outingShape"],"Avg grade":["gain","dist"],"Glacier":["glacierTravel"],"Trip length":["itinerary"],"Also called":["altNames"],"Other details":["extraFacts"],"Variations":["variations"],"First ascent":["fa","ffa","fwa"],"Rope":["ropeLen","ropeType"],"Rope notes":["ropeNote"],"Pitches link":["ropeNote"],"Simul-climbing":["ropeNote"],"Protection notes":["rack"],"Descent":["descentText"]};
/** The edit-form keys behind a card's fact labels, each once.
 * @param {string[]} labels
 * @returns {string[]} */
export function factFields(labels){return [...new Set(labels.flatMap(function(l){return MORE_FACT_FIELDS[l]||(FACT_FIELD[l]?[FACT_FIELD[l]]:[]);}))];}
