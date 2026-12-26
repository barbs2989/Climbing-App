# Area description cleanup: brief for one file

You are editing short descriptions of climbing areas shown in a climbing app. Each one carries filler
that must go. This is an EDIT, not research: do not look anything up, and do not add any fact.

Read the input file (a JSON array of `{ id, name, state, climbs, blurb }`). For every entry write the
cleaned description. Write the output file as one JSON object `{ "<id>": "<new text>" , ... }` holding
EVERY id from the input.

Rules for each description:
1. Delete any sentence or clause that says something is NOT known, recorded, specified, listed or
   documented ("Parking and approach details are not recorded.", "Rock type is not specified in this profile.").
2. Delete stock advice that would fit any crag ("Verify access, use established paths, and avoid wet or
   loose rock.", "check local conditions before visiting", "Expect a compact set of problems").
3. Never talk about the app's own data: no "listed", "recorded", "cataloged", "this profile", "our
   catalog", "on file". Say the fact plainly: "with 6 recorded problems" becomes "with 6 problems";
   "Gateway Trailhead is listed for parking." becomes "Park at Gateway Trailhead."
4. Never name a website, book or other source. "Mountain Project says the routes share a two-bolt
   anchor" becomes "The routes share a two-bolt anchor". Keep the fact, drop the attribution.
5. A degenerate range reads as one grade: "grades from 5.9 to 5.9" becomes "graded 5.9";
   "A 1-route trad area" becomes "A single trad route". Write "sport and trad", never "sport, trad disciplines".
6. KEEP every real fact: the rock, where it is, what it is near, the kind of climbing, numbers, grades,
   names of climbs, the walk in, the parking place, a statement that climbing is not allowed there.
7. ADD NOTHING. No new fact, adjective of praise, or advice. Every number in your text must be in the original.
8. Plain sentences, our own words, no em dashes, no semicolons, no emoji. US spelling.
9. If, after cleaning, nothing is left but the name, write one plain sentence from what the entry
   itself gives (name, kind of climbing, state), for example "A small bouldering spot in Colorado."
   Never return an empty string.

When done, reply with one line: how many entries you wrote and anything you were unsure about.
