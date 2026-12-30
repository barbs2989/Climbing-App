// lib/routeEditFields.js — the fields of a climb that a climber's edit may change, and what each edit becomes on the
// route. Three tables, read by lib/routeWithEdits.js and imported by the guards (check:contrib-fields,
// check:contrib-shapes, check:contrib-field-columns, check:add-route-fields, check:correction-readers).
//
// ADDING A FIELD to the edit sheet (SuggestFix) means adding it to MERGED_FIELDS. A field that is offered but missing
// here is accepted, stored, and never shown to anybody. Then: if the route calls it something else, PROPERTY_OF; if
// the sheet hands over text and the route holds a list or a number, TO_STORED.
import { rackEditValue } from "./rack.js";

/* Every field an edit may change, by the name the edit sheet uses. */
export const MERGED_FIELDS = [
  /* the header and the facts */
  "name", "altNames", "variations", "grade", "discipline", "alpineGrade", "rockGrade", "iceGrade", "aidGrade", "commit",
  "protRating", "fa", "ffa", "fwa", "highPointFt", "length", "dist", "gain", "loss", "angle", "pitchCount", "outingShape",
  "location", "face", "aspect", "sun", "extraFacts", "style", "topo",
  /* the climb */
  "overview", "crux", "beta", "proTips", "pitchDetail", "startType", "landing", "timing", "itinerary",
  "descentText", "rap", "rappelDetail", "rappelCountNote",
  /* the rock and what protects it */
  "rock", "rockStyle", "rockQuality", "wet", "bolts", "anchor", "fixedGear",
  /* the rack. `gear` is no longer offered; edits sent before that still arrive under it */
  "rack", "rackItems", "gear", "draws", "alpineDraws", "screws", "pads", "ascender", "ropeLen", "ropeType", "ropeNote",
  "whatToBring",
  /* getting there and staying there */
  "approach", "approachVariants", "approachLogistics", "road", "access", "permit", "permitUrl", "bivy", "waypoints", "gpxPts",
  /* conditions and safety. glacierTravel and snowInSeason also decide the Conditions card's kind (lib/terrain.js) */
  "season", "bestSeason", "condWindow", "climate", "seasonalHazards", "seasonalGuidance", "glacierTravel", "snowInSeason",
  "snowFreeFrom", "haz", "objHaz", "watchOut", "crowds", "partnerRequirements", "emergency", "comms",
];

/* The route's own name for a field, where it differs from the edit sheet's. */
export const PROPERTY_OF = {
  pitchCount: "pitches",
  rock: "rockType",
  rockStyle: "style",
  style: "features", /* not offered since 2026-11-05; one approved before that belongs here, not on the rock's style */
  descentText: "descent",
  permit: "permits",
  length: "routeFt",
  dist: "distKm",
  gain: "gainM",
  loss: "lossM",
  angle: "maxAngle",
  commit: "commitment",
  rap: "rappels",
  haz: "hazards",
  gear: "rack",
};

const text = function (v) { return v ? String(v) : ""; };
const trimmed = function (items) { return items.map(function (s) { return s.trim(); }).filter(Boolean); };
const listOr = function (split) { return function (v) { return Array.isArray(v) ? v : split(text(v)); }; };

const commaList = listOr(function (s) { return trimmed(s.split(",")); });
const lineList = listOr(function (s) { return trimmed(s.split("\n")); });
/* These hold sentences with commas in them, so one per LINE; a line of nothing but punctuation is a slip (#780). */
const sentenceList = listOr(function (s) { return trimmed(s.split("\n")).filter(function (line) { return line.replace(/[;,.\s—–-]/g, "").length > 0; }); });
/* ONE entry, never split: beta is shown by how long each entry is, so splitting would scatter its paragraphs. */
const oneEntry = listOr(function (s) { return trimmed([s]); });
const wholeNumber = function (v) { return parseInt(v) || null; };

/* "3 x 30 m" is a count and a length; anything with neither stays the words the climber typed. */
const rappels = function (v) {
  if (v == null || typeof v === "object") return v == null ? null : v;
  const s = String(v).trim();
  if (!s) return null;
  const count = s.match(/(\d+)\s*(?:x|×)/i) || s.match(/^(\d+)\b(?!\s*(?:m|ft|meters?|metres?|foot|feet)\b)/i);
  const metres = s.match(/(\d+(?:\.\d+)?)\s*(?:m\b|meters?\b|metres?\b)/i);
  const feet = s.match(/(\d+(?:\.\d+)?)\s*(?:ft\b|foot\b|feet\b|')/i);
  const out = {};
  if (count) out.count = parseInt(count[1], 10);
  if (metres) out.lengthM = parseFloat(metres[1]);
  else if (feet) out.lengthFt = parseFloat(feet[1]);
  return Object.keys(out).length ? out : s;
};

/* One fact per line, "Label: value" (0461). A line missing either half is dropped; the limits are the column's. */
const factRows = listOr(function (s) {
  return s.split("\n").map(function (line) {
    const colon = line.indexOf(":");
    return colon < 0 ? null : { label: line.slice(0, colon).trim().slice(0, 60), value: line.slice(colon + 1).trim().slice(0, 300) };
  }).filter(function (row) { return row && row.label && row.value; }).slice(0, 20);
});

/* What the sheet hands over, turned into what the route holds. A field that is not here is stored as it was sent.
   LENGTH, DIST, GAIN AND LOSS ARE NOT HERE ON PURPOSE: the sheet converts them from the sender's units before it
   sends them. Converting again would use the READER's, 3.28 times out. */
export const TO_STORED = {
  altNames: commaList,
  variations: commaList,
  gear: commaList,
  style: commaList,
  haz: commaList,
  objHaz: commaList,
  proTips: lineList,
  whatToBring: sentenceList,
  watchOut: sentenceList,
  beta: oneEntry,
  extraFacts: factRows,
  rack: function (v) { return rackEditValue(v).lines; },
  rap: rappels,
  angle: wholeNumber,
  pitchCount: wholeNumber,
  draws: wholeNumber,
  alpineDraws: wholeNumber,
  screws: wholeNumber,
  pads: wholeNumber,
  topo: function (v) { return { photo: v }; },
};

/** @param {string} field @param {any} value */
export function storedValue(field, value) { return TO_STORED[field] ? TO_STORED[field](value) : value; }
/** @param {string} field */
export function propertyOf(field) { return PROPERTY_OF[field] || field; }
