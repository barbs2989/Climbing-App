# Climbs filed on the wrong wall — 2026-12-25

Owner note: *"We are missing sport and trad routes. Ie 7 mile crag in Washington"*, then *"fix 7 Mile Rock, then do the 156 shared walls"*.

**Cause.** 7 Mile Rock looked empty because migration 0349 moved its climbs to "Main Wall" by name, and the Main Wall it found was
Coal Mt. Crag's. The whole-catalog order run logged 154 walls (156 log lines, two of them a dry run) as `shared`: two source walls
voting for one area of ours. Every one was read, with the ~60 other groups filed over 1 km from their own wall.

| File | What it is |
|---|---|
| `01`–`06*.sql` | 632 climbs moved from 100-odd areas to their own wall, 91 of them new areas; each file refuses to run unless every climb is where the plan read it |
| `07-*.sql` | 47 descriptions that counted climbs which left; 33 more climbs moved; climbs the importer cannot add (below 5.x) |
| `08`, `09` | three corrections found by the read-back |
| `10-*.sql` | three emptied catch-all lists deleted, only where nothing pointed at them |
| `undo-*.json`, `undo-07.json` | every moved climb's old area, position and text |
| `moves.json` | each group: from, to, source wall |
| `still-missing-by-wall.json` | source wall id → sport/trad climbs we hold nowhere nearby (1,413 before this run, on 887 walls) |

**After.** 259 walls re-read against the live source pages: 2,379 of 2,398 climbs on the right wall, in order. About 90 climbs added by the order
tool, or by hand where it cannot (below 5.x). The 19 left are second spellings, climbs held next door, or 4th-class lines.

**Left alone on purpose:** the source's holding and placeholder pages, one formation listed twice, one mountain's ice and rock
listings, ice-only walls. Climbs on two sub-walls of one crag under 1 km apart, outside the 154, were not split (about 300 groups).

The added climbs have facts (grade, length, pitches, place, stars) and no prose yet.
