// WHAT BELONGS IN RACK, AND WHAT BELONGS IN GEAR & SAFETY, BY DISCIPLINE (owner, 2026-12-24: "this is bad", on a
// RACK card reading "Traditional rack appropriate to the route; continuous cracks are uncommon"; "bolt count shouldn't
// go in rack section"; "it needs to be tailored to the discipline").
//
// RACK is what a party CARRIES for this discipline. Everything else a rack column says goes to one of these:
//   wall   already on the climb: bolts, anchors, fixed draws, pins in place -> GEAR & SAFETY
//   notes  how well it protects: "runout slab", "well protected"            -> GEAR & SAFETY
//   (gone) says nothing: "appropriate to the route", "sizes not recorded", a bare "Trad rack" on a trad line, or the
//          wrong discipline's stock item ("Trad rack" on a bolted line, "Quickdraws" on a boulder)
// Only text that states nothing is dropped. A SPECIFIC line is never dropped for its discipline: "a #2 protects
// the start" is real on a sport route and "small cams protect the corner" on a boulder. A climber's agreed rack edit
// does not come through here (lib/rack.js). check:gear-fit holds the rule; audit:gear-fit counts the live catalog.

const NUM = "(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|a|an|a few|several|some|many)";
const NUM_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20 };

/* A clause that admits it does not know, or tells the reader to go and find out. */
const FILLER = /\bno (?:\w+ )?(?:gear list|gear|rack|protection)\b[^.;]{0,60}\b(?:documented|recorded|listed on file)\b|\b(?:route[- ]appropriate|appropriate (?:to|for) (?:the|this|your)|suit(?:able|ed) (?:to|for) (?:the|this)|(?:not|un|isn't|aren't) ?(?:been )?(?:recorded|specified|listed|documented|stated|described|detailed|given|confirmed)|unknown|(?:exact )?(?:sizes?|counts?|quantit(?:y|ies)|placements?|details?|numbers?|requirements?|rack|gear)\b[^.;]{0,40}\b(?:depends?|var(?:y|ies)) (?:on|by|with)\b[^.;]*|route[- ]specific (?:rack|gear)|as appropriate|verify|confirm\b)/i;
const ADVICE = /^(?:please |always |and )?(?:verify|confirm|inspect|check|assess)\b/i;
/* The name of a discipline's own kit with nothing said about it. */
const BARE_TRAD = /^(?:a |bring (?:a |your )?)?(?:normal |typical )?(?:trad(?:itional)?|rock|natural|removable|crack)(?: (?:rack|gear|protection|pro|climbing (?:rack|gear)))+$/i;
const BARE_SPORT = /^(?:bring |standard |sport |normal )*(?:quick)?draws?$|^(?:standard |ordinary )?sport (?:rack|gear|climb|route)$|^(?:fully )?bolted (?:sport )?(?:route|climb|line)$|^sport$/i;
const BARE_PAD = /^(?:a |one |1 |bring )?(?:crash[- ]?|boulder(?:ing)? )?pads?$/i;
const BARE_PADS = /^(?:bring )?(?:crash[- ]?|boulder(?:ing)? )?pads$|^pad$/i;
const BARE_WORD = /^(?:some |bring )?(?:gear|rack|pro|protection|trad|tr|top[- ]?rope|a top[- ]?rope|n\/?a|none|anchors?|bring a full|and|x|route|boulder problem)$/i;

/* ON THE WALL: something already fixed to the climb. */
const FIXED = /\b(?:bolts?|bolted|bolting|eyebolts?|glue-?ins?|hangers?|rivets?|anchors?|chains?|cold[- ]?shuts?|shuts|muss(?:y|ies)|lower-?offs?|rap(?:pel)? rings?|ring anchors?|perma(?:s|draws?)?|fixed|ladder|re-?bolted|belays? (?:is|are)|hardware)\b/i;
/* CARRIED: hardware by name, or a size. */
const CARRY = /\b(?:cams?|camalots?|c[34]s?|[xz]4s?|tcus?|friends?|totems?|metolius|bd|aliens?|nuts?|stoppers?|wires?|wired|rps?|brassies|offsets?|hex(?:es|entrics?)?|tricams?|tri-cams?|ball ?nuts?|big ?bros?|chocks?|draws?|quickdraws?|qds?|slings?|runners?|cordelettes?|cord|webbing|screamers?|carabiners?|biners?|lockers?|stick[- ]?clips?|pickets?|flukes?|(?:ice )?screws?|stubb(?:y|ies)|v-?threads?|pitons?|pins?|knife ?blades?|blades?|lost arrows?|kbs?|las?|angles?|bongs?|beaks?|peckers?|heads?|copperheads?|hooks?|rurps?|specters?|hammer|wrench|nut (?:tool|key)|aiders?|jumars?|crash[- ]?pads?|pads?|spotters?|haul ?line|tag ?line|static line|ropes?|rack|singles|doubles?|triples?|(?:single|double|full|nuts?|cams?|one|two|three|1|2|3|a|small|wire|stopper|complete) sets?|sets? of|sizes?|pieces?|tat|spare hangers?)\b|#\s?\.?\d|(?:^|\s)\.\d|\b\d(?:\.\d+)?\s?(?:"|”|''|-?in\b|-?inch(?:es)?\b)|\b(?:gear|pro(?:tection)?|rack) (?:to|up to|from|through|in)\b|\b(?:small|medium|mid|large|big|wide|thin|finger|hand|fist|tips|micro|bigger|smaller)(?:[- ]siz\w+)? (?:gear|pro(?:tection)?|stuff|siz\w+)\b|\b(?:light|standard|alpine|ice|snow|glacier|rock|aid|natural|trad(?:itional)?|removable|clean|crack|mixed) (?:gear|kit|pro(?:tection)?|rack)\b/i;
/* The hardware above, but as a part of what is fixed there: "the anchors have biners", "four permadraws", "fixed
   carabiners", "fixed pin". Blanked before CARRY is asked. */
const FIXED_HARDWARE = /\brope[- ](?:drag|eating|stretch|length)\w*\b|\btop[- ]?rop(?:e|es|ed|ing)\b|\bmuss(?:y|ies)(?: hooks?)?\b|\bsets? of (?:chains|anchors?|bolts|shuts|rings)\b|\banchor bolts?\b|\b(?:fixed|perma(?:nent)?|in[- ]?situ|in[- ]place|steel|existing)[- ](?:quick)?(?:draws?|biners?|carabiners?|pins?|pitons?|slings?|ropes?|hooks?|gear|pro(?:tection)?|nuts?|cams?|heads?|chains?|lines?|webbing|tat|hardware)\b|\bpermadraws?\b|\bbolt(?:ed)? hangers?\b|\brivet hangers?\b(?= on)|\bno (?:fixed )?(?:gear|pro(?:tection)?|natural gear)\b/gi;
const ANCHOR_HARDWARE = /\b(?:anchors?|chains?|lower-?offs?|belays?|station)\b[^.;,]{0,40}\b(?:has|have|with|of|fitted|holds?|carr(?:y|ies)|includes?|is|are|hooks?)\b[^.;]*|\b(?:hooks?|biners?|carabiners?|webbing|slings?|cord|rings?) (?:at|on|for) (?:the|each|its) (?:top |fixed )?(?:anchors?|lower-?offs?|chains?|tree|belay)\b/gi;
const VERB = /\b(?:bring|carry|take|pack|need(?:s|ed)?|use|useful|helpful|helps?|recommended|require[sd]?|optional|enough|extra|worth|want|advised|consider|supplement\w*|plus|leave behind|extend\w*)\b/i;
/* HOW IT PROTECTS: not an item, but worth saying. */
const NO_RACK = /\b(?:no|not|without|none|nothing|never|little to no|minimal)\b/i;
/* On snow, scrambles and walk-ups "none needed" IS the rack answer. */
const NONE_NEEDED = /^(?:no|not|none|nothing|minimal|usually no|little to no|(?:generally |typically )?unroped|this is an? unroped|it is an? unroped|most (?:\w+ ){0,3}solo|many strong)\b/i;
/* A camming size written as a bare number: "a 3 is enough at the chockstone". */
const BARE_SIZE = /\b(?:a|an|the|optional|second|extra) (?:\d|\.\d+)\b(?!\s*(?:\w+ )?(?:bolts?|pitch|ft|feet|foot|m\b|star))/i;

const tidy = (s) => { const t = String(s).trim().replace(/^[\s,;:–—-]+|[\s,;:]+$/g, "").trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1) : ""; };
const bare = (s) => s.replace(/[.!\s]+$/, "").trim();
const ROCK = ["sport", "trad", "toprope", "bouldering", "aid"];

/** Is this value one that says nothing? `disc` decides the bare names: "Trad rack" is an answer on no trad route. */
export function saysNothing(s, disc) {
  const t = bare(String(s == null ? "" : s));
  if (!t) return true;
  if (BARE_WORD.test(t) || BARE_SPORT.test(t)) return true;
  /* On snow, ice and mixed ground "light rock rack" says which half of the kit to bring. */
  if (BARE_TRAD.test(t)) return ROCK.includes(disc);
  /* "One pad" is a count on a boulder; "Pads" there only names the discipline, and either is stray on a roped line. */
  return disc === "bouldering" ? BARE_PADS.test(t) : BARE_PAD.test(t);
}

/* Drop the words left hanging before an admission ("Quickdraws, sizes and |not recorded"). Word by word, not one
   regex: a repeated group of these words backtracks exponentially on "and and and ...", and climbers type this text. */
const TAIL = new Set(["", "but", "and", "the", "exact", "pad", "bolt", "anchor", "rack", "gear", "size", "sizes", "count", "counts", "quantity", "quantities", "detail", "details", "placement", "placements", "number", "hardware", "is", "are", "were", "was"]);
function dropTail(s) {
  const w = s.trim().split(/\s+/);
  while (w.length && TAIL.has(w[w.length - 1].toLowerCase().replace(/^[,(–—-]+/, ""))) w.pop();
  return w.join(" ");
}

function clauseKind(raw, disc) {
  const s = bare(raw);
  if (saysNothing(s, disc)) return null;
  if (ADVICE.test(s) && !/#|\d/.test(s)) return null;
  const f = FILLER.exec(s);
  if (f) {
    /* "Quickdraws, count not listed" / "Gear for a dihedral, sizes unspecified": what is left once the admission is gone. */
    const rest = tidy(dropTail(s.slice(0, f.index)));
    if (!rest || rest.split(/\s+/).length < 2 || !/#|\d|\b(?:screws?|cams?|nuts?|pads?|draws?|pickets?|slings?|bolts?)\b/i.test(rest)) return null;
    return clauseKind(rest, disc) && { ...clauseKind(rest, disc) };
  }
  const asCarried = s.replace(FIXED_HARDWARE, " ").replace(ANCHOR_HARDWARE, " ");
  if (!ROCK.includes(disc) && NONE_NEEDED.test(s)) return { rack: tidy(s) };
  const carry = CARRY.test(asCarried) || BARE_SIZE.test(asCarried);
  if (carry && !(NO_RACK.test(s) && /^(?:no|not|none|nothing|without)\b/i.test(s) && FIXED.test(s) && !VERB.test(s))) {
    /* "3 bolts, plus gear to 2 inches": the bolts are on the wall and the gear is in the pack. */
    const m = new RegExp("^((?:about |around |only |roughly )?" + NUM + " (?:\\w+ )?bolts?)(?:,? (?:plus|and|then|with)|,| ?[+&])\\s+(.+)$", "i").exec(s);
    if (m && CARRY.test(m[2].replace(FIXED_HARDWARE, " ").replace(ANCHOR_HARDWARE, " "))) return { rack: tidy(m[2].replace(/^(?:plus|some|then|so) /i, "")), wall: tidy(m[1]) };
    return { rack: tidy(s) };
  }
  if (FIXED.test(s)) return { wall: tidy(s) };
  return { notes: tidy(s) };
}

/** Sort a route's rack lines for its discipline: { rack, wall, notes }, each a list of short sentences. */
export function fitGearLines(lines, disc) {
  const out = { rack: [], wall: [], notes: [] };
  const push = (k, v) => { if (v && !out[k].some((x) => x.toLowerCase() === v.toLowerCase())) out[k].push(v); };
  const said = (Array.isArray(lines) ? lines : []).flatMap((l) => (typeof l === "string" ? l.split(/(?<=[a-z)"]\.)\s+(?=[A-Z])/) : []));
  said.forEach((line) => {
    if (!line.trim()) return;
    const stop = /[.!?]$/.test(line.trim()) ? "." : "";
    /* A clause is sorted alone, but the carried clauses of one line stay ONE line. */
    const got = { rack: [], wall: [], notes: [] };
    line.split(/;\s+/).forEach((c) => { const k = clauseKind(c, disc); if (k) for (const n of ["rack", "wall", "notes"]) if (k[n]) got[n].push(k[n]); });
    /* A remark that trails the gear it is about stays with it ("A #4 for the roof; the rest is easy"). */
    if (got.rack.length && got.notes.length && !got.wall.length) { got.rack = got.rack.concat(got.notes); got.notes = []; }
    for (const n of ["rack", "wall", "notes"]) if (got[n].length) push(n, got[n].map((x, i) => (i ? x.charAt(0).toLowerCase() + x.slice(1) : x)).join("; ") + stop);
  });
  return out;
}

/** The bolt count a wall line states and nothing more ("Six bolts.", "9 bolts to a 2-bolt anchor"), else null. */
export function statedBoltCount(wall) {
  for (const s of wall || []) {
    const m = new RegExp("^(\\d+|" + Object.keys(NUM_WORDS).join("|") + ") (?:lead |protection )?bolts?(?:$|[.;,]| (?:to|lead|and|then|plus)\\b)", "i").exec(s);
    if (m) return NUM_WORDS[m[1].toLowerCase()] || +m[1] || null;
  }
  return null;
}
const ONLY_COUNT = new RegExp("^" + NUM + " (?:lead |protection )?bolts?\\.?$", "i");
export function isOnlyBoltCount(s) { return ONLY_COUNT.test(String(s || "").trim()); }

/* ONE STORED GEAR & SAFETY VALUE, for its discipline: the value, or "" when it says nothing there. */
const FACT_NOTHING = {
  anchor: /^(?:(?:top |fixed |the )?anchors?|(?:set up a |a )?top[- ]?rope(?: set-?up| anchor| possible)?|\w+ pitch(?:es)?)$/i,
  fixedGear: /^(?:gear|top-?rope|gear or top-?rope|bolted (?:sport )?(?:route|face|climb)|bolted overhanging (?:route|face)|sport(?: route)?|trad(?: route)?|none stated)$/i,
  landing: /^(?:boulder(?:ing)?|problem)? ?landing$|^one pad listed$/i,
  ropeType: /^(?:sport|trad|toprope|top-?rope|none|n\/a|boulder(?:ing)?)$/i,
};
export function gearFact(field, value) {
  const v = String(value == null ? "" : value).trim();
  if (!v) return "";
  const kept = v.split(/;\s+|(?<=\.)\s+(?=[A-Z])/).filter((c) => { const b = bare(c); return b && !ADVICE.test(b) && !(FACT_NOTHING[field] && FACT_NOTHING[field].test(b)); });
  return kept.length === 0 ? "" : v.split(/;\s+|(?<=\.)\s+(?=[A-Z])/).length === kept.length ? v : tidy(kept.join(/\.$/.test(kept[0]) ? " " : "; "));
}

/** Does a packing-list entry say something for this discipline? ("Route-appropriate protection" and a stray "crash pads" do not.) */
export function fitsPackingList(s, disc) {
  const t = bare(String(s == null ? "" : s));
  return !!t && !FILLER.test(t) && !(disc !== "bouldering" && (BARE_PAD.test(t) || /^spotters?$/i.test(t)));
}
/** A line that answers "no rack needed", which is no item for a packing list. */
export function isNoneNeeded(s) { return NONE_NEEDED.test(bare(String(s == null ? "" : s))) && !VERB.test(String(s).replace(/\b(?:no|not|none)\b[^.;,]*/i, "")); }
