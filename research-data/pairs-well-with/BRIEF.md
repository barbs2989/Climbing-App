# Pairs-well-with research brief (shared by every batch)

Goal: for each climb in the input batch, find the OTHER climbs in our catalog that climbers
commonly combine with it on the same trip: a second peak off the same high camp, a neighbouring
summit bagged the same day, a short route that fills the spare day at a shared basin. The result is
the researched half of the route page's PAIRS WELL WITH section (the other half is what climbers
suggest themselves).

The input file is `{ clusters: [[climb, ...], ...] }`. A cluster is a set of climbs that share a
trailhead or sit within a few kilometres; pairs may only join two climbs of the SAME cluster (both
ids must appear in the input). Each climb has: id, name (the route), peak, region, discipline,
grade, trailhead, camps, a clipped approach description, and a coordinate.

## What counts as a pair

INCLUDE a pair only when BOTH hold:
1. The catalog data agrees: the two climbs share a trailhead, an approach, a camp or a basin, or
   their summits are joined by a ridge or col that parties actually cross.
2. An outside page says climbers do them on the same trip or day: a guidebook, a guide service
   itinerary, a club (Mountaineers, Mazamas, WAC) trip listing, a land-agency page, or a trip report
   (Peakbagger, CascadeClimbers, NWHikers, SummitPost, WTA, personal blogs). Two independent pages
   where they exist; one clear page is the minimum ("confidence": "medium").

DO NOT include:
- Two routes on the SAME peak. The page already lists them under "More on <peak>". The one
  exception is a pair of routes on one massif that lead to DIFFERENT summits or towers.
- Neighbours that merely sit close together. Proximity is not a pairing: no outside page, no pair.
- Ice or mixed climbs paired only because they stand in the same ice venue.
- A pair joined only by a drive.
- Anything you would call low confidence. An honest "no pairs" for a climb is a good answer; most
  remote or one-route peaks will have none.

Which routes: pair the routes a party would actually use on the combined trip (usually each peak's
standard route from the shared camp). When a peak has several routes that all start from the shared
camp, you may pair each of them, but keep it to the ones the combination really applies to. At most
4 pairs per climb; keep the best-attested.

## For each pair return

- a, b: the two route ids, exactly as in the input.
- note: ONE or TWO sentences, at most 200 characters, IN YOUR OWN WORDS, saying why they pair: what
  they share (the camp, the basin, the approach, the col between them) and how the second fits
  (same day, the spare day, on the way out). It prints on BOTH climbs' pages, so write it to read
  correctly from either side and name both peaks rather than saying "this climb".
- sources: the URLs you actually used (our research log ONLY, never the app).
- confidence: "high" (two independent pages) or "medium" (one page plus the catalog agreeing).
- evidence: one short line for the reviewer: what the pages say.

## Rules (hard)

- Every sentence in your own words. Never copy a run of 8+ words from a page.
- Never name a website, guidebook, club, guide service or person in `note`.
- No ALL CAPS words, no emoji, no exclamation marks. Plain hyphen or en dash only.
- No numbers in `note` unless the input data states them (no invented hours, miles or feet).
- Do not state grades in `note`; the card prints the grade itself.
- Never say "commonly", "popular" or "often" unless a page supports it; prefer the concrete fact
  ("both leave from the Boston Basin high camp").
- Use WebSearch first (extended mode when standard comes back thin) and WebFetch to read a page
  when it loads. Several climbing sites refuse WebFetch; do not try to get around a refusal, use
  another page or the search result's own text. A search result that plainly describes both climbs
  on one trip is acceptable evidence for this light claim; a guess from memory is not.
- Work cluster by cluster. Skip a cluster of one climb, and a cluster whose climbs are all on one
  peak or one ice venue.
- COVERAGE IS REQUIRED. In every other cluster, run at least one search for EVERY peak (for example
  "<peak> <neighbour peak> same trip", "<peak> trip report camp", "<peak> and <neighbour> climb").
  List each peak under `searched` with what you found ("pair", "no page joins it to a neighbour").
  A batch is not finished until every peak in it is in `searched`; do not stop early and do not
  report a group as "lightly searched".
- The two ROUTES must really share the camp or side of the mountain the note names. A route on a
  peak's far side (a north face reached from another valley) does not pair with a neighbour's route
  just because the two peaks were climbed on one traverse; pick the routes that start from the
  shared camp, or leave the pair out.
- Write `note` in the present tense as a standing fact ("both start from", "fit one stay at"), never
  as a report of one trip ("were climbed on one trip", "a camp below X served a climb of Y").
- `note` states the shared fact, not one party's story: never "one group did X first". Do not say
  which order or direction is easier, quicker or better unless a page says so.

## Output

Write a JSON object (valid JSON, UTF-8) to the output path you are given:

```
{ "batch": <n>,
  "pairs": [ { "a": "...", "b": "...", "note": "...", "sources": ["..."], "confidence": "high", "evidence": "..." } ],
  "searched": [ { "peak": "...", "result": "pair | no page joins it to a neighbour | skipped: one-peak cluster" } ],
  "none": <count of climbs you looked at and found no pair for>,
  "remarks": "anything a reviewer should know: a climb filed under the wrong peak, a duplicate, a cluster you could not research" }
```

Then reply with only: the output path, the number of pairs, and one line of remarks.
