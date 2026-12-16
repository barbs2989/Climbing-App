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

## Second pass (same day): odd-scale grades and the Rock chip

Display: on 102 mountain routes the stored rock grade is prose or a lower grade than the researched
header, so the panel drew "Rock Loose" or "Rock Class 3" under a 5.5 or Class 4 header. The chip now
shows the header's grade and the stored text is the note under it.

Data (`scripts/oneoff/fix-odd-scale-grades.mjs`, rows as they were in `rollback-odd-scale.json`).
Twenty rows whose grade mixes scales were read against their own published pages. The extra grades
are nearly all type boxes ticked on import (Boulder plus Aid, Ice or Mixed):

| Route | Was | Now | Basis |
|---|---|---|---|
| Magdalene (NE) | boulder V2-3, aid C1- | aid grade cleared | a highball roof problem; no aid |
| Tick the Brick (UT) | boulder V4-5, aid A5+, ice AI6 | aid and ice cleared | joke stack (lifting a block) |
| Little Monster (SD) | boulder "5.15d", aid C0, ice M1 | aid and ice cleared | joke stack; the V grade is disputed, so the grade is left |
| Guardian of Death (WY) | boulder 5.10+, aid C0- | trad 5.10+ C0-1 | a four-pitch route, aid on the last roof |
| Gherkin Spire (CO) | top-rope "5.15d V17 A5+" | grade blank, aid cleared | joke stack; no real grade published |
| Ice caves at the Skillet Glacier (BC) | "5.0 V16 WI1 M1 C0 Easy Snow" | WI1, aid cleared | placeholder stack on an ice-tunnel feature |
| The Sherminator (UT) | aid "V4 A5+" | boulder V4 | a one-move problem |
| The Phantom Testicle (WA) | aid "V1+ A1" | boulder V1+ | a one-move problem |
| Up to the Boss's Office (CO) | boulder V2, mixed M5- | mixed grade cleared | the mixed version is stated as unclimbed |
| Hit by a Wheeler (NV) | boulder V2, mixed M6 | mixed M6 | an alpine mixed route on Wheeler Peak; the V2 is the first ascensionists' joke |
| Ms. Inferno (CO) | boulder 5.10+, mixed M7 | mixed (5.10+, M7) | a two-pitch mixed route on Hallett Peak |
| Mount Triumph, Northeast Ridge (WA) | 5.6, rock "5.7 (crux offwidth)" | 5.7 | three sources give 5.7; the higher grade is kept |
| Left Turn, Hobo Cave (IL) | A2+, aid "A3/A1" | aid A2+ | the route's page gives A2+ only |
| Checkered Demon (WA) | 5.6 A3, rock 5.7 | rock 5.6 | 5.7 belongs to the neighbouring Witch Doctor Route |

Left alone: Bolt Ladder to Upper Deck (WI; the A0 is a real bolt ladder). Not found on any page:
Crack in the Track (WY), Whiskey Throttle TR (PA), Militant Mind (MN), Swanson Pyramid of Greatness
(WA), Green Wall and Toad Abode (NM), Teabag (MN), Royal Air (NC). Unresolved: Ghost Peak South
Route (first-ascent report says easy to moderate fifth class against our Class 4 header; a
mountaineering row cannot hold a 5.x grade, so it needs refiling as alpine first), Forbidden Peak
Northeast Face (AI2 against AI3; the only published AI2 "Northeast Face" found is on Mount Redoubt),
Bonanza Northeast Buttress and Mushroom Tower (no source found), Arm and Hammer (only C2 published;
our 5.5 and A3 unconfirmed). Mount Index North Face and the Olympus traverse already headline the
supported grade.
