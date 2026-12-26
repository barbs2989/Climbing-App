# Approach follows the picker: the route audit (2026-12-25)

The route page now draws only the way in picked under HOW YOU GET THERE, and the picker lists every way in a
route has. This folder holds the research behind matching the two on every route.

- `batch-01..10`: routes that already had two or more approach cards with some missing from the picker (set A).
- `batch-11..13`: routes whose only card was a link-up from another peak (set B).
- `batch-14..33`: routes whose approach paragraph named a second way in (set C). A passing mention stays one way in.
- `second-pass.json`: a second try at the starts the first pass could not place.

Each verdict places a way in as `main` (the row's own data), `same` (same trailhead as the main way in),
`trailhead` (its own trailhead, two agreeing sources for the pin), `via` (reached over another catalog climb) or
leaves it unplaced, which the page says plainly. `scripts/oneoff/approach-follows-picker/apply.mjs --batch NN`
previews a batch and `--apply` writes it; a batch that adds a main card cannot be run twice.

Result, read from the live table after the last write: 399 routes have two or more ways in, every one of them in
the picker. 17 routes keep one way in with no start on file (10 Reids Peak ice routes, Fingers and Blades,
Y Couloir, The Kraken, Le Triolet, Chikamin, Challenger, Shuksan North Face). `node scripts/census-approach-picker.mjs`
recounts this from the nightly snapshot, no database needed.
