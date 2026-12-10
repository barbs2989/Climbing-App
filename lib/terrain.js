// What terrain does THIS route actually cross?
//
// The safety panels, the "watch out for" list and the packing checklist were all keyed on
// nothing but `catOf(route)`. So Southwest Rib on South Early Winters Spire — seven pitches
// of dry summer granite, rack of cams and stoppers, whose own row records
// `crevasses: "N/A - no glacier travel"` — was told to check the avalanche forecast, and its
// packing list assumed an ice axe and crampons. Every alpine route got the same advice, and
// every mountaineering route was additionally handed a glacier/crevasse kit.
//
// The answer has to come from the route's own data. Three-valued on purpose: "no" is only
// returned on positive evidence of absence, because the failure directions are not
// symmetric. Wrongly dropping a crevasse warning from a glaciated route is dangerous;
// wrongly keeping one on a rock route is merely noise. Absent evidence therefore stays
// "unknown" and the advice is kept — see `conditional()` for how callers soften it.

import { SNOW_DRY_IN_SEASON } from "./snowInSeasonDry.js";

const NEG_GLACIER =/\bnon-?\s*glaciat(?:ed|ion)\b|\bno\s+glacier(?:\s+travel)?\b|\bnot\s+glaciat(?:ed)\b|\bglacier[- ]free\b|\bno\s+crevasse/i;

// "snow bridge" is glacier evidence, so it is matched here and excluded from the snow set
// below by ordering, not by a lookahead — a bridge implies the crevasse it spans.
const GLACIER_RE = /\bglacier|glaciat(?:ed|ion)|crevasse|s[eé]racs?|icefall|bergschrund|schrund|snow\s*bridge|rope\s*team|picket\b/i;
// `couloir` is deliberately NOT here. It is a landform, not a snow report: Southwest Rib on
// South Early Winters Spire — a dry summer rock climb whose own row says "N/A - no glacier
// travel" — matched only because its beta names the adjacent "SW Couloir" as a landmark.
// Rockfall couloirs are dry most of the season. `snow` on its own already catches the real
// cases ("snow couloir", "the couloir holds snow into July").
// `névé` is fenced by letter lookarounds, not \b: unfenced it matched inside "never", "whenever" and
// "Nineveh" and put snow on dry Sierra walls (2026-11-12 review), and \b fails after "é" (not a JS word char).
const SNOW_RE = /\bsnowfield|\bsnow\s|\bsnowy|(?<![a-z])n[ée]v[ée](?![a-z])|\bfirn\b|cornice|ice\s*axe|crampon|self[- ]arrest|posthol|glissad|snowpack|\bavalanche|\bavy\b|\bwhippet\b/i;
const AVY_RE = /\bavalanche|\bavy\b|cornice|snowpack|wind\s*slab|freeze[- ]thaw\s+history|\bnwac\b/i;

// A YDS free grade plus rock protection and no snow/ice anywhere is a rock climb, whatever
// the catalog calls its discipline. Deliberately conservative: both halves are required.
const YDS_RE = /^5\.\d/;
const ROCK_PRO_RE = /\bcams?\b|camalot|\bnuts?\b|stoppers?|\bhexe?s?\b|tricam|quickdraw|\bdraws?\b|\brack\b|offwidth|\bcrack\b/i;

const str = v => {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return v.map(str).join("  ");
  if (typeof v === "object") return Object.values(v).map(str).join("  ");
  return String(v);
};

// Every field that could mention snow or ice. Kept wide on purpose: a false "yes" only
// preserves the status quo, while a missed mention could suppress a real warning.
// `timing`, `itinerary`, `road` and `climate` are excluded above, and that exclusion is
// load-bearing. They carry calendar and access logistics, which mention winter as a matter
// of course: Southwest Rib on South Early Winters Spire kept its ice axe and crampons purely
// because its itinerary notes that Highway 20 "closes with the first heavy snow". That is a
// fact about a road in November, not about a dry-rock climb in July.
//
// `approach_variants` is read by KEY rather than whole, and that is the same exclusion one
// level down. Each variant is {name, notes, hazards, baseFinding, season, hours, gainFt,
// distMi}, so flattening the object with str() would pull `season` -- a calendar field -- into
// the corpus and re-import the Highway 20 mistake under a new name. The four prose keys are
// read; the season and the three numerics are not. `whyThisWay` is left out for the same reason
// as `season`: it says WHEN a party takes a way in ("early season, while the gully holds snow"),
// which is calendar talk, not the terrain of the walk.
export const AV_PROSE_KEYS = ["name", "notes", "hazards", "baseFinding"];
function variantProse(v) {
  if (!v) return "";
  return [].concat(v).map(x => (x && typeof x === "object")
    ? AV_PROSE_KEYS.map(k => str(x[k])).join("  ")
    : str(x)).join("  ");
}

// The columns corpus() reads, as the single place that says so. Exported because the audit
// has to ask what this classifier can SEE -- restating the list there is how the two drifted
// apart in the first place, and a second copy would agree with itself whatever went wrong.
//
// `climbing_route` is on this list late, and the lateness IS the defect it repairs. Migration
// 0122 created it to re-home climbing prose OUT of `approach` -- which corpus() does read --
// so every route the enrichment touched moved its snow and glacier sentences into a column
// this classifier could not see. Same shape as `descent_text` populated on 1,021 routes and
// rendered on none: the data was right, the reader was never told.
export const CORPUS_COLUMNS = ["name", "description", "overview", "beta", "hazards", "obj_haz",
  "watch_out", "gear", "rack", "detailed_rack", "what_to_bring", "pro_needs", "assumed_gear",
  "approach", "descent", "descent_text", "bail", "turnaround", "pitch_detail",
  "seasonal_guidance", "pro_tips", "features", "difficulty", "climbing_route",
  // Same oversight, one family over. `gear`, `rack`, `detailed_rack`, `what_to_bring`,
  // `pro_needs` and `assumed_gear` were all read while these four gear columns were not; and
  // `descent` and `descent_text` were read while the two rappel columns beside them were not.
  // `face` describes the wall the route climbs, which is the question this file asks.
  "rope_note", "sling_rack", "rope_type", "ascender", "rappels", "rappel_count_note", "face"];

// Rows arrive both ways -- snake_case straight from PostgREST, camelCase through
// dbRouteToCamel -- and corpus() has always read both spellings of every name. Deriving the
// camel form beats listing it: a column added to CORPUS_COLUMNS cannot be half-wired.
const camelOf = c => c.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());

function corpus(r) {
  if (!r) return "";
  const parts = [];
  for (const c of CORPUS_COLUMNS) {
    parts.push(str(r[c]));
    const cc = camelOf(c);
    if (cc !== c) parts.push(str(r[cc]));
  }
  parts.push(variantProse(r.approachVariants), variantProse(r.approach_variants));
  return parts.join("  ");
}

function seasonalBlock(r) {
  return (r && (r.seasonalHazards || r.seasonal_hazards)) || null;
}

// "N/A - no glacier travel" is a positive statement of absence; an empty field is not.
export function saysNotApplicable(v) {
  const s = str(v).trim();
  if (!s) return false;
  return /^\s*(n\/a|na\b|none\b|not applicable)/i.test(s) || NEG_GLACIER.test(s);
}

// A reviewed column value: only the two settled answers count; null, "" and anything else is "not settled".
const reviewed = v => (v === "yes" || v === "no" ? v : null);

/* SNOW-FREE FROM A DATE (owner, 2026-11-24): "Forbidden West Ridge has 2 routes to get to the ridge and one of them
   is the couloir which is early season snow only, and then when it melts out you have to take the Cat Scratch
   Gully." routes.snow_free_from ('MM-DD', 0532) is the date from which, to the end of the season, the usual line
   (taking its late-season way in) needs no snow and no glacier travel. A real glacier never gets one
   (research-data/glacier-travel-2026-11-23/SEASONAL-RULE.md). The dry window runs from that date to the end of
   October; from November the stored answers apply again, and the forecast's own snowfall flags cover a storm.
   Returns null when the route has no date, else { from, label: "mid-August", out: is `on` inside the dry window }. */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function snowFreeOn(route, on) {
  const r = route || {};
  const v = String((r.snowFreeFrom != null ? r.snowFreeFrom : r.snow_free_from) || "");
  const m = /^(\d\d)-(\d\d)$/.exec(v);
  if (!m) return null;
  const mo = +m[1], d = +m[2];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const label = (d <= 10 ? "early " : d <= 20 ? "mid-" : "late ") + MONTHS[mo - 1];
  if (!on) return { from: v, label, out: false };
  const t = (on.getMonth() + 1) * 100 + on.getDate();
  return { from: v, label, out: t >= mo * 100 + d && t <= 1031 };
}

/* `opts.on` (a Date): read the route as it stands ON THAT DAY. Past its snow-free date the usual line is dry, so
   every snow and glacier answer reads "no" and `snowFree.out` is true. Without `opts.on` nothing changes, so the
   gear and packing readers keep the whole-season reading. */
export function routeTerrain(route, opts) {
  const t = routeTerrainSeason(route);
  const snowFree = snowFreeOn(route, opts && opts.on);
  if (!snowFree) return t;
  if (!snowFree.out) return Object.assign({}, t, { snowFree });
  return Object.assign({}, t, { snowFree, glacier: "no", glacierTravel: "no", snow: "no", snowInSeason: "no", glacierReviewed: "no", snowReviewed: "no" });
}

/* DOES THE ROUTE'S TEXT SAY IT CLIMBS TURF? (owner, 2026-12-09, round 6; three code reviews.) Each mention is read with
   the words just before it: a DENIAL there ("no", "not much/any/a", "without", "lacking", "hardly any", "free of/from",
   "little" but not "a little") makes it not count, unless the denial is itself denied ("never/not free of frozen moss"
   affirms it). "turfless" and "turf-free" deny it. One stripping regex kept trading one wrong answer for another.
   Checked against the 32 real crag-mixed routes that mention turf, moss or vegetation (2026-12-09): "turfy", "turfed"
   and "turfs" are turf, and the route's NAME is not evidence -- routeTerrainSeason removes it, wherever the text repeats
   it, before this runs ("Turf Wars is a bolted line" says nothing about turf). */
const TURF_RE = /\bturf(y|s|ed)?\b|frozen (moss|sod|vegetation)|\bneve[- ]?turf|vegetated (cracks?|grooves?|ledges?)/gi;
/* Fourth review (#4271): only "frozen" may stand between the denial and the mention ("not only turf", "not all turf",
   "barely frozen turf" name turf); "barely"/"hardly" deny only as "barely any"/"hardly any"; and "not without" and
   "no lack of" affirm it, as "never free of" does. */
const TURF_DENY = /\b(no|not(\s+(much|any|an?))?|without|lack(ing|s)?|hardly\s+any|barely\s+any|free\s+(of|from)|(?<!\ba\s)little)\s+(frozen\s+)?$/i;
const TURF_DOUBLE = /\b((never|not|hardly)\s+free\s+(of|from)|not\s+without|no\s+lack\s+of)\s+(frozen\s+)?$/i;
export function namesTurf(text) {
  const s = String(text || "");
  for (const m of s.matchAll(TURF_RE)) {
    const before = s.slice(Math.max(0, m.index - 40), m.index), after = s.slice(m.index + m[0].length, m.index + m[0].length + 6);
    if (/^-?(free|less)\b/i.test(after)) continue;                  // turf-free, turfless (not "turf less frozen")
    if (TURF_DENY.test(before) && !TURF_DOUBLE.test(before)) continue;
    return true;
  }
  return false;
}

function routeTerrainSeason(route) {
  const r = route || {};
  const disc = String(r.discipline || "").toLowerCase();
  const sh = seasonalBlock(r);
  const text = corpus(r);
  // Strip the explicit denials before looking for evidence, or "non-glaciated summer rock
  // route" reads as glacier evidence on the strength of the word it is denying.
  const clean = text.replace(NEG_GLACIER, " ");

  const explicitNoGlacier = !!sh && (saysNotApplicable(sh.crevasses) || saysNotApplicable(sh.glacier));
  const explicitNoAvy = !!sh && !!sh.avalanche && saysNotApplicable(sh.avalanche.zone || sh.avalanche);

  const glacierSeen = GLACIER_RE.test(clean);
  const snowSeen = SNOW_RE.test(clean);
  const avySeen = AVY_RE.test(clean);

  const looksLikeRock = YDS_RE.test(String(r.grade || "")) && ROCK_PRO_RE.test(clean)
    && !glacierSeen && !snowSeen;

  // ice and mixed are snow-and-ice disciplines by definition; never infer them dry.
  const frozenDiscipline = disc === "ice" || disc === "mixed";

  // A row can contradict itself, and Forbidden Peak's West Ridge is the case that proves it:
  // seasonal_hazards says "N/A - no glacier travel" while its own approach text describes
  // crossing the Quien Sabe Glacier remnant to a bergschrund, and its rack lists a picket.
  // Resolve a conflict UPWARD to "unknown" rather than trusting the summary field — the
  // whole point of three values is that suppression needs evidence nothing disputes.
  const glacierConflict = explicitNoGlacier && glacierSeen;
  /* THE REVIEWED ANSWER WINS (owner, 2026-11-23). routes.glacier_travel and routes.snow_in_season hold a
     per-route review of the NORMAL line in its NORMAL season (research-data/glacier-travel-2026-11-23/RULE.md):
     'yes', 'no', or null when nobody has settled it. The text reading below is only the fallback for null. */
  const colGlacier = reviewed(r.glacierTravel != null ? r.glacierTravel : r.glacier_travel);
  const colSnow = reviewed(r.snowInSeason != null ? r.snowInSeason : r.snow_in_season);
  const textGlacier = glacierConflict ? "unknown"
    : explicitNoGlacier ? "no"
      : glacierSeen ? "yes"
        : looksLikeRock ? "no"
          : (disc === "mountaineering" || disc === "alpine") ? "unknown" : "no";
  const glacier = colGlacier || textGlacier;
  /* GLACIER TRAVEL, for the Conditions card. A glacier WORD in the text ("views of the glacier", a picket for a
     steep snow slope, "Glacier Basin") is not the party on crevassed ice: of 328 WA routes the word match called
     glaciated, 64 were reviewed as no glacier travel. So the word match is "likely", never "yes": it keeps the
     glacier card, and the card says "any snow bridges" instead of stating bridges as fact. */
  const glacierTravel = colGlacier || (textGlacier === "yes" ? "likely" : textGlacier);

  const snowConflict = explicitNoAvy && (snowSeen || glacierSeen);
  const snow = frozenDiscipline ? "yes"
    : (snowSeen || glacier === "yes" || colSnow === "yes") ? "yes"
      : snowConflict ? "unknown"
        : (looksLikeRock || explicitNoAvy) ? "no"
          : (disc === "mountaineering" || disc === "alpine" || glacier === "unknown") ? "unknown" : "no";

  /* A SCRAMBLE IS NOT RULED OUT OF AVALANCHE TERRAIN BY SILENCE (owner, 2026-12-09, round 6). The `snow` reading above
     falls to "no" for any scrambling row whose text has no snow words, and the avalanche answer used to follow it, so
     the Avalanche section vanished from Borah's SW Ridge -- a winter objective with a snow traverse -- on no evidence.
     For a scramble "no" now needs evidence: the route reads as rock, its own data says no avalanche terrain, or its
     snow in season was REVIEWED as "no". Otherwise it is "unknown", which keeps the section. `snow` is unchanged. */
  const scrambleSilent = disc === "scrambling" && snow === "no" && !looksLikeRock && !explicitNoAvy && colSnow !== "no";
  const avalanche = snowConflict ? "unknown"
    : explicitNoAvy ? "no"
      : avySeen ? "yes"
        : scrambleSilent ? "unknown"
          : snow === "no" ? "no"
            : snow === "yes" ? "yes" : "unknown";

  // Snow on a NORMAL (peak-season) summit day. "no" only from a per-route review: the row's own
  // routes.snow_in_season, or, for a row that carries no answer (an offline copy saved before 0490, a row
  // the load has not reached), the frozen 2026-11-12 list. Everything else follows `snow`. A glacier is never dry.
  const snowInSeason = glacier === "yes" ? "yes"
    : colSnow ? colSnow
      : SNOW_DRY_IN_SEASON.has(String(r.id || "")) ? "no" : snow;

  // The two reviewed columns on their own ("yes" | "no" | null): condKind tells a route someone REVIEWED and left
  // unsure (snow settled, glacier not) from one nobody has looked at, which the merged fields above cannot.
  /* CRAG MIXED, two facts the Conditions card reads (owner, 2026-12-09, round 6): TURF named in the route's own text is
     what makes "turf needs weeks of cold" true -- bolted limestone dry-tooling (Vail, the Canmore crags) has none; and an
     ICE part in the grade (WI) is what makes the waterfall's thaw and rain flags apply to a mixed line. */
  /* Read against the 32 real crag-mixed routes that mention turf, moss or vegetation (2026-12-09): the route's NAME is
     not evidence ("Turf Wars", "Turf Builder" say nothing about turf in their text), and "turfy sections" is turf. */
  /* THE ROUTE'S NAME IS NOT EVIDENCE (reviews of #4342, #4357, #4364). It is removed where the text repeats it AS THE
     NAME: case-sensitive, as the title is written, so "Frozen-Turf" does not take "frozen-turf steps" with it and "Turf"
     does not take "steep frozen turf"; apostrophes are normalised (’ and ') and the name's own leading and trailing
     punctuation is optional ("Turf's Up!" matches "Turf’s Up is..."); a space and a hyphen are the same separator; whole
     words only (lookarounds); and a name under 4 characters ("A") is left alone, or it would cut letters out of words. */
  const apo = function (s) { return String(s || "").replace(/[\u2018\u2019\u02bc]/g, "'"); };
  const nm = apo(r.name).trim().replace(/^[^\w]+|[^\w]+$/g, "");
  const nameRe = nm.length >= 4 ? new RegExp("(?<![\\w])" + nm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[\s-]+/g, "[\\s-]+") + "[^\\w\\s]*(?![\\w])", "g") : null;
  const noName = apo(corpus(Object.assign({}, r, { name: "" }))).replace(nameRe || /$^/, " ");
  const turf = namesTurf(noName);
  // The WI part may sit in the ICE grade column (review of #4250): an MP row stores grade "M5" beside ice_grade "WI4",
  // as lib/iceKind.js's gOwn reads it.
  const iceGrade = /\bWI\s*\d/i.test([r.grade, r.iceGrade || r.ice_grade].filter(Boolean).map(String).join(" "));
  return { glacier, glacierTravel, snow, snowInSeason, avalanche, looksLikeRock, turf, iceGrade, glacierReviewed: colGlacier || null, snowReviewed: colSnow || null,
    // Callers that need to explain themselves; also what the audit script prints.
    evidence: { explicitNoGlacier, explicitNoAvy, glacierSeen, snowSeen, avySeen,
      glacierConflict, snowConflict, disc, reviewedGlacier: colGlacier, reviewedSnow: colSnow } };
}




// Gear the packing checklist should not assume. Same three-valued rule.
const GEAR_TERRAIN = [
  [/ice axe|ice tools?/i, "snow"],
  [/crampon/i, "snow"],
  [/mountaineering boots?|plastic boots?/i, "snow"],
  [/glacier|crevasse/i, "glacier"],
  [/picket|snow anchor/i, "glacier"],
  [/ice screws?/i, "snow"],
];

export function gearFit(item, terrain) {
  const t = terrain || {};
  for (const [re, need] of GEAR_TERRAIN) {
    if (re.test(String(item || ""))) {
      const v = t[need];
      return v === "no" ? "drop" : v === "unknown" ? "soften" : "keep";
    }
  }
  return "keep";
}

export function fitGear(items, terrain) {
  const kept = [], softened = [];
  (items || []).forEach(g => {
    const f = gearFit(g, terrain);
    if (f === "drop") return;
    if (f === "soften") softened.push(g);
    kept.push(g);
  });
  return { items: kept, softened, dropped: (items || []).length - kept.length };
}
