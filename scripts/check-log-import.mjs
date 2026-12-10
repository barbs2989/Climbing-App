#!/usr/bin/env node
// check:log-import — IMPORT A LOGBOOK reads another app's file the way a climber means it
// (lib/logImport.js; theCrag audit, owner-approved 2026-12-02). No browser, no database: every
// rule the sheet relies on is replayed here on sample files.
//
// What it guards, and why each one matters:
//   1. A quoted CSV cell keeps its commas, quotes and line breaks. Mountain Project writes notes
//      and locations with commas in them; a naive split shifts every later column, and the date
//      column then holds a place name.
//   2. The column guess for MP's real header is exact, and MP is recognised as MP (only MP's
//      stars are converted).
//   3. Dates: ISO as it stands; a slashed column is day-first or month-first by the WHOLE column;
//      a date the calendar does not have (31/02) is refused, never rolled into March.
//   4. Every tick word the importer can write is a word our log form uses. The vocabulary is read
//      from ClimbMatchCore.jsx's own TICKTYPES and tickTypesFor, not a copy, so a renamed word
//      ("Top-rope" -> "Toprope") fails here instead of writing a word no screen recognises.
//   5. A tick word the route's discipline cannot use steps down (Onsight on alpine -> Lead) or
//      stays blank; a bare "tick" never becomes a claimed style.
//   6. Matching: an exact name with an agreeing place is found; two of one name with nothing to
//      separate them are a CHOICE, never a guess; a name with a place that agrees with nothing is
//      a choice too; a different name is not found.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { parseCsv, guessColumns, exportKind, dateOrder, readDate, tickFor, starsFor, placeParts, judge } from "../lib/logImport.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
const fail = (m) => { console.log("  FAIL  " + m); failures++; };
const ok = (m) => console.log("  ok    " + m);
const eq = (got, want, what) => (JSON.stringify(got) === JSON.stringify(want) ? ok(what) : fail(what + " — got " + JSON.stringify(got) + ", want " + JSON.stringify(want)));

// 1 + 2. Mountain Project's tick export, header as MP writes it, with a comma inside a quoted
// location and a quote and a line break inside a note.
const MP = [
  "Date,Route,Rating,Notes,URL,Pitches,Location,\"Avg Stars\",\"Your Stars\",Style,\"Lead Style\",\"Route Type\",\"Your Rating\",Length,\"Rating Code\"",
  "2025-07-14,\"Outer Space\",5.9,\"Great day, \"\"classic\"\"\nwith Sam\",https://www.mountainproject.com/route/105790135/outer-space,6,\"Washington > Central-East Cascades, Wenatchee, & Leavenworth > Leavenworth > Icicle Creek Canyon > Snow Creek Wall\",3.8,4,Lead,Onsight,Trad,,,1600",
  "",
  "2024-05-02,Midway,V3,,https://x,1,\"Washington > Leavenworth > Forestland\",2.5,-1,Send,,Boulder,,,",
].join("\r\n");
const rows = parseCsv("﻿" + MP);
eq(rows.length, 3, "MP sample: header + 2 rows, blank line skipped, BOM dropped");
eq(rows[1][3], "Great day, \"classic\"\nwith Sam", "quoted cell keeps comma, doubled quote and line break");
eq(rows[1][6].split(" > ").length, 5, "quoted location with commas stays ONE cell");
const g = guessColumns(rows[0]);
eq([g.route, g.date, g.place, g.style, g.leadStyle, g.notes, g.stars, g.pitches], [1, 0, 6, 9, 10, 3, 8, 5], "MP columns guessed exactly");
eq(exportKind(rows[0]), "mp", "MP header recognised as Mountain Project");
eq(exportKind(["Ascent Date", "Route Name", "Crag Path", "Ascent Type"]), "thecrag", "theCrag header recognised");
eq([starsFor("mp", "4"), starsFor("mp", "0"), starsFor("mp", "-1"), starsFor("thecrag", "3")], [5, 1, null, null], "MP stars 0-4 -> 1-5; none and other sites stay blank");

// 3. Dates.
eq(readDate("2025-07-14", false), "2025-07-14", "ISO date as it stands");
eq(dateOrder(["03/04/2024", "14/07/2025"]), "dmy", "a first part over 12 makes the column day-first");
eq(dateOrder(["07/14/2025", "03/04/2024"]), "mdy", "a second part over 12 makes it month-first");
eq(dateOrder(["03/04/2024"]), "unknown", "a column that cannot tell says so");
eq(dateOrder(["2024-03-04", "2025-07-14", ""]), "none", "an ISO column (every Mountain Project export) has nothing to ask about");
eq([readDate("03/04/2024", true), readDate("03/04/2024", false)], ["2024-04-03", "2024-03-04"], "the climber's answer decides an ambiguous date");
eq(readDate("31/02/2024", true), null, "31 February is refused, not rolled into March");
eq(readDate("14 Jul 2025", false), "2025-07-14", "'14 Jul 2025' read");
eq(readDate("", false), null, "a blank date is no date");

// 4. The vocabulary, from the app's own source.
const core = fs.readFileSync(path.join(ROOT, "ClimbMatchCore.jsx"), "utf8");
const tt = /const TICKTYPES=(\{[^;]*\});/.exec(core);
const tf = /function tickTypesFor\(r\)\{[\s\S]*?return TICKTYPES\.walk;\}/.exec(core);
if (!tt || !tf) fail("could not find TICKTYPES / tickTypesFor in ClimbMatchCore.jsx — the check would be vacuous");
else {
  const vocab = new Set([...tt[1].matchAll(/"([^"]+)"/g), ...tf[0].matchAll(/"([A-Z][^"]*)"/g)].map((m) => m[1]));
  const LISTS = {
    roped: JSON.parse(tt[1].replace(/(\w+):/g, "\"$1\":")).roped,
    boulder: JSON.parse(tt[1].replace(/(\w+):/g, "\"$1\":")).boulder,
    walk: JSON.parse(tt[1].replace(/(\w+):/g, "\"$1\":")).walk,
    alpine: JSON.parse("[" + /if\(c==="alpine"\)return \[([^\]]*)\]/.exec(tf[0])[1] + "]"),
  };
  const words = ["onsight", "flash", "redpoint", "pinkpoint", "fell/hung", "follow", "second", "TR", "top rope", "send", "repeat", "attempt", "lead", "summit", "hang dog"];
  let bad = [];
  for (const [disc, list] of Object.entries(LISTS)) for (const w of words) for (const lead of ["", "Onsight", "Redpoint"]) {
    const out = tickFor(w, lead, list);
    if (out != null && !list.includes(out)) bad.push(disc + ":" + w + "/" + lead + "->" + out);
    if (out != null && !vocab.has(out)) bad.push("not a word of ours: " + out);
  }
  bad.length ? fail("tick words outside the route's own list: " + bad.slice(0, 6).join(", ")) : ok("every tick word written is in the route's own list and in TICKTYPES (" + Object.keys(LISTS).length + " disciplines x " + words.length + " words)");

  // 5. Stepping down, and leaving blank.
  eq(tickFor("Lead", "Onsight", LISTS.roped), "Onsight", "MP Lead + Onsight on a crag route is an Onsight");
  eq(tickFor("Lead", "Onsight", LISTS.alpine), "Lead", "an Onsight on an alpine route steps down to Lead");
  eq(tickFor("Lead", "Pinkpoint", LISTS.roped), "Lead", "Pinkpoint has no word of ours: Lead");
  eq(tickFor("Send", "", LISTS.boulder), "Send", "a boulder Send stays a Send");
  eq(tickFor("Attempt", "", LISTS.boulder), "Project", "a boulder Attempt is a Project");
  eq(tickFor("TR", "", LISTS.roped), "Top-rope", "MP TR is Top-rope");
  eq(tickFor("Tick", "", LISTS.roped), null, "a bare tick claims no style");
  eq(tickFor("Solo", "", LISTS.roped), null, "a style we have no word for stays blank");
}

// 6. Matching.
const osw = { id: "a", name: "Outer Space", chain: ["Leavenworth", "Icicle Creek Canyon", "Snow Creek Wall"], state: "Washington" };
const osc = { id: "b", name: "Outer Space", chain: ["Cochise Stronghold", "Westside"], state: "Arizona" };
const near = { id: "c", name: "Outer Space Direct", chain: ["Leavenworth", "Snow Creek Wall"], state: "Washington" };
const parts = placeParts(rows[1][6]);
eq(judge("Outer Space", parts, [osw, osc, near]).route?.id, "a", "an exact name whose place agrees is found, among a namesake and a longer name");
eq(judge("Outer Space", [], [osw, osc]).status, "choose", "two of one name and no place: the climber chooses");
eq(judge("Outer Space", placeParts("Colorado > Boulder Canyon"), [osw, osc]).status, "choose", "a place that agrees with neither: the climber chooses");
eq(judge("outer  space", parts, [osw]).route?.id, "a", "case and spacing do not matter");
eq(judge("Inner Space", parts, [osw, osc, near]).status, "none", "a different name is not found");
eq(judge("Outer Space", [], [osw]).status, "matched", "one route of that name and no place given: found");
// Live replay 2026-12-02: El Cap's Nose matched a Sequoia Nose on "California" alone.
const noseS = { id: "s", name: "The Nose", chain: ["Sequoia & Kings Canyon NP", "Danland"], state: "California" };
const noseE = { id: "e", name: "The Nose", chain: ["Yosemite National Park", "Yosemite Valley", "El Capitan"], state: "California" };
eq(judge("The Nose", placeParts("California > Yosemite National Park > Yosemite Valley > El Capitan"), [noseS]).status, "choose", "agreeing on the STATE alone is not a match: the climber chooses");
eq(judge("The Nose", placeParts("California > Yosemite National Park > Yosemite Valley > El Capitan"), [noseS, noseE]).route?.id, "e", "an AREA agreeing below the state picks the right one");
eq(judge("Outer Space", placeParts("Washington"), [osw]).status, "choose", "a place of only a state never confirms a namesake");

// 7. The catalog lookup's select is a string PostgREST parses at request time: an unbalanced
// embed there (7 opening, 6 closing, the first build) fails EVERY lookup with a 400, and every
// row of every import then reads "Couldn't be checked". No type-check or lint can see it.
{
  const db = fs.readFileSync(path.join(ROOT, "lib/db-logs.js"), "utf8");
  const sel = /const IMPORT_CAND_SEL = "([^"]+)"/.exec(db);
  if (!sel) fail("IMPORT_CAND_SEL not found in lib/db-logs.js — the select check would be vacuous");
  else {
    let depth = 0, bad = false;
    for (const ch of sel[1]) { if (ch === "(") depth++; else if (ch === ")") { depth--; if (depth < 0) bad = true; } }
    bad || depth !== 0 ? fail("IMPORT_CAND_SEL's parentheses do not balance (depth " + depth + ") — PostgREST refuses every lookup") : ok("IMPORT_CAND_SEL's embeds balance");
  }
}

console.log(failures ? `\ncheck:log-import FAILED — ${failures} finding(s).` : "\ncheck:log-import passed.");
process.exit(failures ? 1 : 0);
