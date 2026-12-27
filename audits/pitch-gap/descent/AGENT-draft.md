# Drafter task: the way down, for routes whose text was only ever read for pitches (round 6)

Work from the repo root you were given. No database, no git, no web, no other agents. You are given one list, `dNNN`.

1. Read `audits/pitch-gap/descent/BRIEF.md` (all of it). LIST = `audits/pitch-gap/descent/lists/dNNN.txt`,
   CTX_DIR = `/Users/nathanbarber/dev/mp-data/_mp/_pitchtext/ctx`, OUT_FILE = `audits/pitch-gap/drafts/dNNN.json`.
   Its "Before you reply" commands run from the root you were given, not from the path it names.
2. Read the row and the text of every id (print them all with one short node script, in two or three parts).
3. Stricter rules, which win over the brief:
   - A one-rope `rappels` line needs the NUMBER of rappels, where they start or their stations, AND a rope length the
     text ties to the descent. Doubled, a rope reaches half its length: 60 m reaches 30 m, 70 m reaches 35 m. A rope
     length that is only in the gear list does not count. If the stored length_m says the count cannot work, leave it out.
     A rappel that ends near the rope ends, or needs stretch, gets no line. The same length check covers `descent_text`:
     "rappel the route" with no rope length, or on a route whose pitches average over half the rope, stays out.
   - The fixed two-rope sentence needs the text to say outright that THE DESCENT takes two ropes or a rope over 70 m, or
     to state a rappel over 35 m. Not when there is also a walk-off, not for a bail or retreat,
     and not when only a side trip (a summit tower past the usual finish) takes the long rappel.
   - "None." only for a plain walk-off or an easy, graded scramble the text calls the way down. Not where the text also
     offers a normal rappel, not over a glacier, snow or a gully that may hold snow, not for a downclimb with no grade.
   - `descent_text` must give a direction or a landmark. "Walk off" alone, a pointer to another route or wall, a way the
     writer did not take, or a bail from part-way up: leave it out. Never tell a climber to trust fixed gear or a fixed rope.
   - A note a reader could not follow on the ground without the source beside it stays out.
   - A route whose text calls it closed goes in `skip_reasons`.
4. Every id ends up as an entry or in `skip_reasons` (a few words each).

Reply with counts only: entries, rappels lines (None / one rope / two-rope sentence), descent notes, skips.
