# Per-approach hazard lists: the "unsure" ones, researched (2026-12-02)

Follow-up to PR #2819 (KNOWN HAZARDS follows the picked way in). That pass wrote a hazard list onto
every switchable way in from stored text only and flagged 67 lists on 58 routes as thin. This pass
researched each flagged way in against outside pages and rewrote or confirmed its list. Four more
routes the earlier sweep had called borderline (Mount Ellinor, Mount Hopper, Mount Maude, Mount
Seattle) were read the same way.

## What was written

- `decisions.json` — every replaced list: route, way-in index, the list before, the list after, one
  line on what changed, and the pages read. Also every contradiction the research raised.
- `rollback/` — the stored `approach_variants` (and, for text fixes, the touched columns) of every
  row immediately before it was written. To undo a row, write its saved value back.
- Writes went through `scripts/oneoff/apply-approach-hazards.mjs` (paced 1 s, re-read to reconcile)
  and `scripts/oneoff/approach-variant-text-fixes-2026-12-02.mjs` (exact-substring text fixes).

Counts: batches 1-6 (the 67 flagged lists): 64 lists replaced on 52 routes (a few unflagged ways in
on the same routes were corrected with them), 7 confirmed as they stood (no page describes that way
in, or the list was already right). Batch 7 (borderline four): 6 lists replaced on Ellinor, Hopper
and Seattle; Maude's two and Ellinor's winter chute confirmed.

## Rules the lists follow

- A way in's list = the climb's own hazards that apply however you arrive + the hazards of that way in.
  Nothing that belongs only to another way in.
- Our own words, no source named, no dated one-season closure (those live in the road and closure
  notes). An old burn with standing dead trees is terrain and stays.
- Where research would have lowered a stated difficulty (Fernow's summit block) or removed a shared
  climb hazard on thin evidence (Seattle Creek brush), the stored item was kept.

## Text fixes made beside the lists

| Route | Fix |
|---|---|
| `wa_cannon_mountain_south_slopes` | The north-side way in named a "Cannon Creek basin" that does not exist; it now goes by Coney Lake and the gully on its south-west side to the Druid Plateau (way-in name, notes, base finding, and the route's beta). |
| `wa_lake_mountain_pasayten_scramble` | The Slate Pass way in said it "avoids the Eureka Creek ford"; it fords the Middle Fork Pasayten and still crosses upper Eureka Creek. |
| `wa_north_ridge_2` | The Little Beaver camp permit note overstated the fire closure; it now names the closed stretch. |

## Looked at and left as stored (evidence not firm enough to change a stat)

- **Windy Peak, Trail 342 from Long Swamp: 11 mi one way.** One trail page states 11.0 miles one way;
  one GPS listing gives about 7; the agency's 11.5 covers the whole trail to Horseshoe Basin. Sources
  disagree, so the stored figure stays. The Windy Creek way in's "about five miles" is confirmed.
- **Cutthroat North Ridge (`wa_north_ridge_3`): 5.6 or 5.7 PG13.** Both are right: the ridge is about
  5.6 with 5.7 variations; the PG13 pitch is the loose one gaining the notch from the south.
- **Point Success (`wa_point_success_south_side`).** The low-fifth rock band below the summit is real
  (two pages agree); the row already described it and both ways in now list it.
- **Lichtenberg West Face - West Rib: Class 4.** The one documented face ascent was roped (about 5.8).
  The lists now say the face needs a rope; the grade is unchanged because the row covers the rib too.
- **Mount Adams, Mazama Glacier Headwall (Class 3) and the circumnavigation's grade**: the headwall
  holds snow to about 60 degrees and the circuit is glacier and moraine travel; grades left as stored.
- **Kololo Peaks distance** (25 vs 28-30 miles round trip), **Cathedral walk-in distance** (17/18/19
  miles across fields), **Earl Peak's Standup Creek ridge name**, **Monument Peak's Slate Pass camp**
  (lists Lake of the Woods, which sits on the Pistol Pass side): one source each, not changed.
- **Mount Hopper**: the dated Bear Gulch fire closure lines left the hazard lists; the burn scar itself
  stays on the Staircase way in.
