/* IS THIS A WAY TO DRIVE TO THE TRAILHEAD, OR A DESCRIPTION OF THE WALK FROM IT?

   approach_logistics.trailheadDirection renders in the TRAILHEAD card (RouteDetail.jsx), directly
   under the trailhead's name and beside "Drive here", and the contribute form labels it "Driving
   directions". On 2026-09-24, 230 routes carried the WALK there instead: "From Slate Pass at the end
   of Harts Pass Road: backpack ~13 miles via the Whistler Cutoff", "South side from Paradise: Skyline
   Trail to the Muir Snowfield and Camp Muir", a bare "North", and two strings cut off mid-sentence.
   The column was populated, so every coverage guard read it as done. Its SHAPE was the defect.

   THE RULE: the value ENDS AT THE TRAILHEAD. It may name the trail you start on ("via Trail #677").
   It may not say where that trail goes, how far or how long it is on foot, what you cross, or what
   terrain you reach, and it must name somewhere you can drive to. The walk belongs in `approach`.

   Returns a short reason, or null when the value is fine. It is a deny-list over English, which
   docs/guards/ warns is the weak kind of test, so it is held to a MEASURED corpus rather than to
   intuition: scripts/trailhead-directions-reviewed.json is every distinct live value on 2026-09-24,
   each read by hand, and check:trailhead-direction-shape fails unless this function agrees with every
   verdict in BOTH directions. Agreement with that corpus is not proof on new prose; a phrasing none
   of those values used can slip it. That is why the live scan runs daily too, and why a new miss
   goes INTO the corpus with its verdict before the rule is widened to catch it. */
const ROAD = String.raw`\b(?:drive|driving|road|rd|roads|highway|hwy|street|exit|milepost|mile|fr|fs|sr|us|nf|wa|i|county|spur|ferry|shuttle)\b|\b(?:FR|FS|SR|US|NF|WA|I|CR)[- ]?\d`;
const ROAD_RE = new RegExp(ROAD, "i");
const DRIVE_TARGET = /\b(trailheads?|trail head|parking|park|parked|pullouts?|turnouts?|lot|campground|road|rd|highway|hwy|gate|gated|lodge|visitor center|ranger station|ferry|shuttle|sno-park|drive|exit|milepost|washout|picnic area|overlook|village|landing|bridge)\b|\b(SR|US|I|FR|FS|NF|WA)[- ]?\d|\b(US|State) Route \d/i;
// Place names that contain a terrain word but are somewhere you DRIVE: the town of Glacier, WA,
// its Public Service Center, Glacier Creek Road, the Nooksack Cirque and Climbers Bivouac trailheads.
const PLACE_NAMES = /\bGlacier,? WA\b|\bFrom Glacier\b|\bGlacier Public Service Center\b|\bGlacier Creek (Road|Rd)\b|\bClimbers Bivouac trailhead\b|\bSilver Lake(?=, West Virginia\b)/gi;
/* WORDS THAT LOOK LIKE THE WALK AND ARE THE DRIVE (2026-12-26: 30 live directions were refused, so the card
   hid them). Each rewrite takes out ONE such phrase before the rules read the value, and is held by a
   corpus row. Keep them narrow: a rewrite that swallows a walk un-hides it. */
const rewrite = (t, pairs) => pairs.reduce((s, [re, to]) => s.replace(re, to), t);
const ROAD_WORDS = [
  // A "Trail" the value itself numbers as a road is a road: "Apache Trail, which is State Route 88", "Caribou Trail (County Road 4)".
  [/\bTrail(?=(,? which is | \()(County Road|State Route|Forest Road)\s\d)/g, "Road"],
  // "the Nebo Bench trail parking area" is a parking area.
  [/(\bcontinue \d+ mi to the (?:[A-Z][\w'-]+ )+)trail (?=parking area\b)/g, "$1"],
  [/\b\d+(\.\d+)? (mi|miles?) drive\b/gi, "drive"],
  // Where a turn or a lot IS along the road.
  [/(\broad\b[\w ]{0,15})\b(about|roughly) a mile before(?= [A-Z])/g, "$1 just before"],
  [/\b(about|roughly) a mile on,(?= the [^.;]{0,40}\bparking\b)/gi, "Further on,"],
  // The mile at which a ROAD crosses the Appalachian Trail on its way to the lot.
  [/(\bRoad \([^)]*\)\. It crosses the AT )at 0?\.\d+ miles?(?= and ends at a large parking lot\b)/g, "$1on the way"],
  // The road walked from where you have to park: under a mile, in the same sentence as the ban.
  [/(\b[Pp]arking at the [\w ]{1,20} is not allowed, so you )walk about 0?\.\d+ mi of the ((?:[A-Z][\w'-]+ )+road)(?=\.)/g, "$1follow the $2"],
  // Where to park when the upper road is not usable.
  [/\bin some seasons the hike starts at (?=(?:[A-Z][\w'-]+ )+meadow\.)/g, "in some seasons the start is at "],
  // A minutes figure for a ride, or for the drive from a town, is not time on foot.
  [/\b((shuttle|bus|ferry)( bus)? (runs|takes)) (about |roughly )?\d+(\s*[-–]\s*\d+)? (minutes?|min)\b/gi, "$1"],
  [/(\((US|SR|CO) \d+\), about \d+ mi) and \d+ minutes(?= from [A-Z])/g, "$1"],
];
// Flying in is how you reach the start: no road to name, and the glacier is the landing strip. The WHOLE value
// must be the flight and where it lands, so nothing can follow it.
const flyIn = t => /^(Fly in to|Access is by ski plane to) (?:(?!\band\b|\bthen\b)[^.;,])+?(base camp|landing zone)( at about [\d,]+ ft)?(; [A-Z][\w ]+ flies to this peak)?\.$/.test(t);
// "4.5 miles north of Canyon Junction", said of a lot or trailhead, is where it is.
const locatesLot = (before, after) => /\b(parking( lot| area)?|trailhead|lot)\b( at [\w\s']+)?,\s*$/i.test(before) && /^\s*(north|south|east|west)\w* of [A-Z]/.test(after);
// A ford the text says is the ROAD's ("the road has several creek fords") is not one you wade on foot.
const roadFords = t => t.replace(/(\broad conditions last to the )(first|last) ford(?= of [A-Z])/gi, "$1crossing").replace(/(\broad has (several |a few )?)(creek|stream) fords\b/gi, "$1crossings");
// Split on ", " (comma SPACE) so an elevation like 5,050 ft stays one clause.
const clauses = t => t.split(/[;:—()]|, | - /);
// The text after a trail's "then", or null. A "then" that goes on to a ROAD or a TRAILHEAD is still
// driving ("turn at the Snowgrass Trail sign onto FR 2150, then follow signs to the trailhead").
const afterThen = t => { const m = t.match(/\b(trail|trails|path)\b(?!head)[^.;]*\bthen\b([^.;,]*)/i); return m ? m[2] : null; };
const RULES = [
  ["a compass bearing, not directions", t => /^(north|south|east|west)[\w/-]*\b/i.test(t) && !/\bdrive\b/i.test(t) && (t.length < 40 || /^(north|south|east|west)[\w/-]*\s*[(,;]/i.test(t))],
  ["a compass bearing, not directions", t => /^(north|south|east|west)[\w/-]*( side)?\s+(from|via|up|to|through|side of)\b/i.test(t) && !/\bdrive\b|\bhighway\b|\b(FS|Forest) Road\b/i.test(t)],
  // "turn left onto Mountain Rd." is a finished sentence; "drive Mt." is not.
  ["cut off mid-sentence", t => (/\b(Mt|St|Rd|Hwy|approx|Ft)\.?$/.test(t) && !/\bturn (left|right) onto (?!Forest |County |National )[A-Z][\w'-]+ Rd\.$/.test(t)) || /[,:—–-]$/.test(t) || /\b(and|or|the|to|via|of|at|then|runs|follow the trail)$/i.test(t)],
  ["names nowhere to drive to", t => !DRIVE_TARGET.test(t) && !flyIn(t)],
  ["an on-foot distance", v => {
    const t = rewrite(v, ROAD_WORDS);
    const m = t.match(/\b(trail|path|hike|hiking|backpack\w*|walk|road-walk|bike)\b([^.;:]{0,70}?)(~|about |roughly |approximately )?\d+(\.\d+)?(\s*[-–]\s*\d+(\.\d+)?)?\+?\s*(mi|miles?)\b([^.;]{0,40})/i);
    if (m && !ROAD_RE.test(m[2]) && !locatesLot(m[2], m[8]) && !/^\s*(to|from) the [\w\s'-]*trailhead\b/i.test(m[8]) && !/\bto the [\w\s'-]*trailhead\b/i.test(m[8])) return true;
    return /(~|about |roughly )?\d+(\.\d+)?\+?\s*(mi|miles?)\b\s+(up|along|of|on)\s+(the\s+)?[\w\s/'-]{0,40}\b(trail\b(?!head)|logging roads and ridge)/i.test(t)
      || /\b(about|roughly) a mile\b(?!\s+(east|west|north|south)\s+of\b)|\bat \d+(\.\d+)? miles?\b|\b\d+ yards (through|up|along)\b/i.test(t);
  }],
  ["an on-foot time", v => { const t = rewrite(v, ROAD_WORDS); return /\b\d+(\s*[-–]\s*\d+)?\s*(minutes?|min)\b/i.test(t) && !/\bdrive\b/i.test(t); }],
  ["travel beyond the trailhead", v => { const t = roadFords(v); return /\b(backpack\w*|bushwhack\w*|wad(e|ing)|ford(s|ed|ing)?|cross-country|off-trail|traverse|traversing|rappel\w*|glissad\w*|ascend\w*|descend\w*|contour\w*|true-(right|left)|leave the trail|no trail|no maintained trail)\b/.test(t) || /^(Backpack|Bushwhack|Traverse|Ascend|Descend)\b/.test(t); }],
  ["travel beyond the trailhead", v => { const t = rewrite(v, ROAD_WORDS); return /\bhike\b(?![- ]in\b| itself)/i.test(t) || /\b(short|direct) walk\b|\bwalk the road\b|\bwalk back\b/i.test(t) || /\bon logs\b|\blog crossing\b|\bcross the footbridge\b|\btrail bridge\b/i.test(t); }],
  ["travel beyond the trailhead", t => { const a = afterThen(t); return a != null && !ROAD_RE.test(a) && !/\btrailhead\b/i.test(a); }],
  // "heads east then north for about 11.8 mi to Forest Road 469" is a drive: the leg ends at a numbered road.
  ["travel beyond the trailhead", v => { const t = v.replace(/\bthen (north|south|east|west) for (about )?\d+(\.\d+)? (mi|miles?) to (?=(Forest Road|County Road|FR|SR|Highway)\b)/g, "to "); const m = t.match(/\bthen (north|south|east|west|right|left)\b(?! on\b| onto\b)([^.;]*)/i); return !!m && !/\bdrive\b/i.test(t) && !ROAD_RE.test(m[2]); }],
  ["travel beyond the trailhead", t => /\bTrails?\b(\s*(#|No\.?)\s*[\d.]+)?\)?\s+(to|toward|towards|over|past)\s+(?!the climbers'|the unsigned|the [\w\s-]*junction|the [\w\s-]*trailhead|the fork)/i.test(t)],
  // Harts Pass is a place you DRIVE to (the Harts Pass Road ends at its guard station), so "to Harts Pass" is not a pass crossed on foot.
  // Not a pass or meadow you walk to: a highway pass you drive over, and the fork you do NOT take. "Pass through the lot" is a verb.
  ["travel beyond the trailhead", t => clauses(rewrite(t.replace(PLACE_NAMES, "there"), [[/\bHarts Pass\b(?! Trail)/g, "Harts Pass Road"], [/(\bDrive (CO|US|SR|I|Highway|Hwy)[ -]?\d+\b[^.;,]*), over [A-Z][\w\s']+? Pass(?=, and keep going\b)/g, "$1"], [/\((left|right) goes to [^)]*\)/g, ""], [/\bPass through the ski area lot\b/g, "Drive through the ski area lot"]])).some(c => /\b(over|via|into|through|to)\b[\w\s.'&/-]{0,45}\b(Pass|Gap|Enchantments|Meadows|Basin|Lake)\b(?!\s+[A-Z]|\s*(Trailhead|Road|Rd|Highway|Hwy|trailhead|Campground|Trail\b|Ranger|Visitor|fork))/.test(c) && !ROAD_RE.test(c) && !/\btrailhead\b|\bwater[- ]taxi\b/i.test(c))],
  // A permit to bivouac, and where to park for a glacier approach, say nothing about the walk.
  ["terrain beyond the trailhead", t => { if (flyIn(t)) return false; const u = rewrite(t.replace(PLACE_NAMES, ""), [[/\bpermit from [^.;]{0,60}\bis needed to bivouac\b|\bbivouac camping permit\b/gi, "permit"], [/\bFor the [A-Z][\w-]+ Glacier approach, park at the toe of the glacier instead\./g, "Or park lower."], [/^Drive to Moraine Lake\b/, "Drive to the lake"]]); return /\b(couloir|snowfield|moraine|bivy|bivouac|high camp|base camp|glacier camp|a camp at|camp muir|to the base|the base of|base of the|switchback trail|talus|scree|boulder field|upper bench)\b/i.test(u) || /\b[A-Z][\w-]+ Glacier\b(?! (Creek|Road|Rd|Basin Trail|Peak|Meadows))/.test(u) || /\bglaciers?\b/.test(u) || /\b[A-Z][\w-]+ Col\b|\bcol\b/.test(u); }],
  // "Before it bends sharply right and climbs steeply" is the road, past the lot.
  ["travel beyond the trailhead", v => { const t = v.replace(/(\broad\b[\w ]{0,30}\bfor about [\d.]+ mi\. Before it bends [\w ]{0,20})and climbs steeply(?=,[^.;]{0,40}\bparking\b)/g, "$1"); return /\b(dropping|drops|climbs steadily|climbs steeply)\b/i.test(t) || /\bfrom (the )?trailhead\s*[:,]/i.test(t) || /\bthe approach (runs|goes|continues)\b/i.test(t); }],
  ["an approach, not a way to the trailhead", t => /\b(multi-day|two-day|three-day|car-to-summit|car-to-car)\b|\bno (dedicated|independent|short) (trailhead|start)\b|\bthere is no trail\b|\breached only by\b|\bestablished approaches\b|\bgive access\.?$|\bsame [\w\s]+ approach\b|\bas for the [\w\s]+route\b/i.test(t)],
];
export function trailheadDirectionProblem(s) {
  if (s == null) return null;
  const t = String(s).replace(/\s+/g, " ").trim();
  if (!t) return null;
  for (const [why, test] of RULES) if (test(t)) return why;
  return null;
}
