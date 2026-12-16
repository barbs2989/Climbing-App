# Aid grade beside the free grade (owner note, 2026-12-16)

"Blotter is my Spotter: it says 5.7 in the header but the route facts shows the aid grade. It needs
to say both with the rock grade first right? Audit all routes for this problem."

## What was wrong

The route page's grade panel draws a chip per breakdown column and fell back to `grade` only when no
column was stored. A route with `grade` "5.7" and `aid_grade` "A4-" therefore drew "Aid A4-" alone
under a header reading "5.7". Census over the nightly snapshot of 2026-12-15 (316,830 routes):
2,230 carry an `aid_grade`; on 1,023 the header named no aid grade, and on 1,946 routes (aid,
commitment-only and alpine-only panels together) the header's grade was missing from the panel.

## Display fix (code)

Header, lists and share lines: free grade, then aid grade, then protection rating ("5.7 A4-").
Grade panel: the header's grade is always the first chip. See `docs/features/route-page.md`.

## Data

- `grade-names-aid-no-aid-grade.json`: 41 routes whose `grade` names an aid grade while `aid_grade`
  was blank. `aid_grade` was filled with the token already in the row.
- Twelve routes whose columns disagreed were researched. Written (8):

| Route | Was | Now | Basis |
|---|---|---|---|
| The Lorax, Angel Wings (CA) | 5.9 A2 / aid A3 | aid A2 | the route's published grade is 5.9 A2; no A3 found |
| Premeditated, The Balconies (CA) | 5.6 A3 / aid A4 | aid A3 | published 5.6 A3; no A4 found |
| Dunn-Westbay, the Diamond (CO) | 5.10 C3 / aid A3 | aid C3 | published 5.10 C3 clean; hammered reports say A3 to A3+ |
| Rattler, Twin Owls (CO) | C3, rock 5.8 / aid A4 | aid C3 | published 5.8 C3; no A4 found |
| Blue Roof (IL) | 5.10 C1 / aid A1 | aid C1 | published 5.10 C1 |
| Organasm, The Organ, Zion (UT) | 5.8 C1 / aid C2 | grade 5.8 C2 | the third pitch is C2; the higher grade is kept |
| Norris' Aid Route, Great Falls (VA) | A1-2 / aid A1-3 | aid A1-2 | published A1-2; no A1-3 found |
| Energizer Bunny, Prusik Peak (WA) | 5.10+ A0 / aid C1 | aid A0 | the first ascent report gives 5.10+ A0 |

- Left alone (4): South Face of Peak 3986 (A1-2 and A2 agree at the top); Arm and Hammer, Twin Owls
  (C2 published, our 5.5 and A3 unconfirmed, no second source); Left Turn, Hobo Cave (A2+ against
  "A3/A1", route page not read); Checkered Demon, Witch Doctor Wall (rock 5.7 against a published
  5.6: the higher grade is kept).
- Blotter is my Spotter (Devils Tower, West Face) is 5.7 A4- in two sources; its row was right.

`rollback.json` holds each written row as it was. Script: `scripts/oneoff/fix-aid-grade-agreement.mjs`. `aid_grade_num` (the aid range filter's
column, which no trigger maintains) was then set from each written row's own aid grade by
`scripts/oneoff/fix-aid-grade-num-after-agreement.mjs`.
