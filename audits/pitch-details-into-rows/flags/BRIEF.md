# Settle where a route's old description text and its pitch table disagree

`in.json` (this folder): climbing routes. `removed_text` is pitch-by-pitch text that used to be in the route's
description (our own rewording of a published page). `rows` is the route's pitch table. `question` says where
the two disagree: a pitch grade, a protection rating (R, X, S), a pitch length, a gear note, or how many pitches
the route has. `area_id` hints at the state and area (id prefixes: ak, az, ca, co, or, wy ...).

For each route find out what is TRUE, from published pages:
1. The route's Mountain Project page (WebSearch "<route name> <area> mountain project", then WebFetch). Read its
   header AND its pitch-by-pitch text; the text is the better witness when they disagree.
2. One independent second source where you can find one (a guidebook page, a club or land-manager page, a trip
   report, a topo). Search with route and area names only; never a person's name or any private detail.

Rules for the verdict:
- A GRADE or protection rating: when two readings exist for the same pitch, keep the HIGHER / more serious one,
  provided a published page states it for that pitch.
- A LENGTH or a PITCH COUNT: change it only when two sources agree, or when the route's page lists the pitches
  one by one and that list is unambiguous. Otherwise leave it and say why.
- A gear note, a crux location, a direction: fix the row's sentence only when the page clearly says otherwise.
- Any new sentence must be in YOUR OWN words, short and plain, never copied from the page.

Write `audits/pitch-details-into-rows/flags/out-<N>.json`: a JSON array, one object per route:
  { "id", "verdict": "change" | "leave", "why": "<one or two plain sentences: what each source says>",
    "sources": ["<url>", ...],
    "changes": [ { "pitch": "<row's pitch value>", "set": { "grade": "...", "lengthM": 17, "notes": "<the row's
                   FULL new notes text>" } } ],
    "rows_to_add": [ { "pitch": "5", "grade": "...", "lengthM": 30, "notes": "..." } ],
    "rows_to_remove": [ "<pitch value>" ] }
Give only the keys that change inside "set". Use rows_to_add / rows_to_remove only for a pitch-count verdict
that meets the rule above. Touch no other file; write to no database. Final message: counts of change / leave.
