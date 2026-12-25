// What a climb is made of: one vocabulary for the route page, the contribute form, the conditions
// score and scripts/derive-area-rock.mjs (which classifies mapped bedrock with these patterns).
//
// The SPECIFIC rock is what a climber reads ("granodiorite", "dolomite", "welded tuff"). FAMILY is
// what the conditions score uses for how long a wall takes to dry. Each entry is
// [rock, pattern, family]; scripts/lib/mapped-rock.mjs explains the matching order.
export const ROCKS = [
  // crystalline intrusive
  ["monzogranite", /monzogranit/i, "granite"],
  ["granodiorite", /granodiorit/i, "granite"],
  ["quartz monzonite", /quartz monzonit/i, "granite"],
  ["monzonite", /monzonit/i, "granite"],
  ["tonalite", /tonalit/i, "granite"],
  ["quartz diorite", /quartz diorit/i, "granite"],
  ["diorite", /diorit/i, "granite"],
  ["syenite", /syenit/i, "granite"],
  ["pegmatite", /pegmatit/i, "granite"],
  ["gabbro", /gabbro/i, "granite"],
  ["norite", /\bnorite/i, "granite"],
  ["anorthosite", /anorthosit/i, "granite"],
  ["peridotite", /peridotit/i, "granite"],
  ["granite", /granit|batholith|plutonic/i, "granite"],
  // sedimentary
  ["quartzite", /quartzite/i, "quartzite"],
  ["conglomerate", /conglomerate/i, "sandstone"],
  ["breccia", /breccia/i, "sandstone"],
  ["arkose", /arkose/i, "sandstone"],
  ["greywacke", /greywacke|graywacke/i, "sandstone"],
  /* HARD SANDSTONE (owner, 2026-12-02): the quartz-cemented sandstone of the eastern plateaus (Red River Gorge's
     Corbin, the New's Nuttall, Chattanooga's Rockcastle and Sewanee...) is not weak when wet and dries in a day.
     Named on an area by research (areas.rock, basis 'researched'), never by region: Wisconsin's and Michigan's
     sandstone is soft. Before "sandstone", so the longer name wins at its position. */
  ["quartz-cemented sandstone", /quartz[- ]cemented sandstone/i, "hardsandstone"],
  ["sandstone", /sandstone/i, "sandstone"],
  ["dolomite", /dolomite|dolostone/i, "limestone"],
  ["travertine", /travertine/i, "limestone"],
  ["chert", /\bchert/i, "quartzite"],
  ["limestone", /limestone|carbonate/i, "limestone"],
  ["shale", /shale/i, "shale"],
  ["mudstone", /mudstone|claystone/i, "shale"],
  ["siltstone", /siltstone/i, "shale"],
  ["argillite", /argillite/i, "shale"],
  // volcanic
  ["welded tuff", /welded tuff|ignimbrite/i, "volcanic"],
  ["tuff", /tuff|pyroclastic/i, "volcanic"],
  ["rhyolite", /rhyolit/i, "volcanic"],
  ["dacite", /dacit/i, "volcanic"],
  ["latite", /\blatit/i, "volcanic"],
  ["trachyte", /trachyt/i, "volcanic"],
  ["andesite", /andesit/i, "volcanic"],
  ["phonolite", /phonolit/i, "volcanic"],
  ["perlite", /perlite/i, "volcanic"],
  ["felsite", /felsite/i, "volcanic"],
  ["basalt", /basalt|traprock/i, "basalt"],
  ["diabase", /diabase|dolerite/i, "basalt"],
  ["volcanic rock", /volcanic/i, "volcanic"],
  // metamorphic
  ["marble", /marble/i, "limestone"],
  ["gneiss", /gneiss/i, "metamorphic"],
  ["migmatite", /migmatit/i, "metamorphic"],
  ["schist", /schist/i, "metamorphic"],
  ["phyllite", /phyllit/i, "metamorphic"],
  ["slate", /\bslate/i, "shale"],
  ["amphibolite", /amphibolit/i, "metamorphic"],
  ["hornfels", /hornfels/i, "metamorphic"],
  ["serpentinite", /serpentin/i, "metamorphic"],
  ["greenstone", /greenstone/i, "metamorphic"],
  ["metasedimentary rock", /metasediment|metaturbidite/i, "metamorphic"],
  ["metavolcanic rock", /meta-?volcanic/i, "metamorphic"],
  ["metamorphic rock", /metamorphic/i, "metamorphic"],
];
export const FAMILY = Object.fromEntries(ROCKS.map(function (e) { return [e[0], e[2]]; }));

// Every rock named in `text`, in the order the text names them. At one position the LONGER name
// wins ("quartz monzonite" over "monzonite"), and a shorter name inside a longer one already taken
// ("diorite" inside "granodiorite") is the same word, not a second rock.
export function rocksIn(text) {
  const hits = [];
  for (const [rock, re] of ROCKS) { const m = re.exec(text || ""); if (m) hits.push([m.index, m[0].length, rock]); }
  hits.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
  const out = [], spans = [];
  for (const [i, len, rock] of hits) {
    if (spans.some(function (s) { return i >= s[0] && i + len <= s[1]; })) continue;
    spans.push([i, i + len]); out.push(rock);
  }
  return out;
}

// A free-text rock ("Granite", "soft sandstone", "volcanic tuff") -> its family, or null.
export function rockFamily(text) {
  const r = rocksIn(text)[0];
  return r ? FAMILY[r] : null;
}

/* HOW LONG A WALL OF THIS FAMILY TAKES TO DRY after rain, in hours of no further rain, used by the
   conditions score. No measured drying time exists for any climbing rock, so these are the
   climbing community's published conventions (checked 2026-10-07), as hours of drying CREDIT —
   the score earns credit faster in sun and wind and slower at night and in humid air, and scales
   the need by the rain that fell (0.5–1.75x):
     granite / quartzite 12  impermeable; sunny faces dry "within a few hours"
     metamorphic / limestone 24  "generally impermeable and dry quickly"; limestone seeps, so a day
     sandstone 48            porous: "36 hours with plenty of sunlight", "three or four days" in
                             winter, "several days or even a week" after a cool, humid downpour —
                             which is what 48 h of credit works out to under those conditions.
     hardsandstone 24        quartz-cemented (owner, 2026-12-02): limestone's day, not sandstone's two
   Wet sandstone is also WEAK (up to 75% of its strength lost), which the score caps separately; hard
   sandstone is not. Unknown rock uses the middle value. */
export const DRY_HOURS = { granite: 12, quartzite: 12, basalt: 24, limestone: 24, metamorphic: 24, volcanic: 36, hardsandstone: 24, sandstone: 48, shale: 48 };
export const DRY_HOURS_UNKNOWN = 36;

/* THE ROCK SLOT HOLDS THE ROCK TYPE AND NOTHING ELSE (owner, 2026-12-24: "we don't want this type of text: with slab
   and roof features"). A bare name is returned as written ("Navajo sandstone", "granite and gneiss"). A longer
   description ("Meta-volcanic rock with slab and roof features.") gives up the rocks it names, and one that names none
   ("Face climbing.") is no rock at all. The catalog was cut the same way; this is for what is written next. */
export function rockName(text) {
  const t = String(text == null ? "" : text).trim().replace(/\.$/, "");
  if (!t) return null;
  if (t.length <= 40 && !/[.;:,]|\b(?:with|features?|cracks?|slabs?|roofs?|faces?|facing|climbing|boulders?|holds?)\b/i.test(t)) return t;
  return rocksIn(t).join(" and ") || null;
}

const cap = function (s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; };

/* The rock a route is on, and how the app knows it:
     basis 'route'  — the route itself states it (routes.rock, or a seed route's rockType);
           'stated' — its area's own routes state it (areas.rock_basis='stated');
           'mapped' — the mapped bedrock at the crag (areas.rock_basis='mapped'). Agrees with what
                      routes state about 4 times in 5 (81% on rock family, 215 areas). Rendered
                      WITHOUT a "(mapped)" qualifier since 2026-10-15 (owner decision).
           areas.rock_basis='researched' (the crag's rock as stated online) reads as 'stated'.
   -> { rock, label, family, basis } or null. */
export function routeRock(route) {
  if (!route) return null;
  const own = rockName(route.rock || route.rockType);
  const a = route._dbArea;
  /* A route that says plain "sandstone" on a crag researched as quartz-cemented sandstone is on that rock: the
     area's word is the more specific one, and the route's alone would bring back the weak-when-wet cap. */
  if (own && a && a.rock && rockFamily(a.rock) === "hardsandstone" && rockFamily(own) === "sandstone" && /^\s*sandstone\s*$/i.test(String(own)))
    return { rock: a.rock, label: cap(a.rock), family: "hardsandstone", basis: a.rockBasis === "mapped" ? "mapped" : "stated" };
  if (own) return { rock: own, label: cap(own), family: rockFamily(own), basis: "route" };
  if (a && a.rock) return { rock: a.rock, label: cap(a.rock), family: rockFamily(a.rock), basis: a.rockBasis === "mapped" ? "mapped" : "stated" };
  return null;
}

// The rocks offered on the contribute form: every specific rock, as a climber writes it.
export const ROCK_OPTIONS = ROCKS.map(function (e) { return cap(e[0]); });
