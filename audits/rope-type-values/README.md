# Rope type header: values only (2026-12-25)

Owner: "fix all 236" (the free-text rope types seen during the rope contradiction audit). A full pass of the
catalog found 287: the earlier count only covered routes that mention a rope somewhere else.

The route page prints the header as `Rope: <type> <length>`, so the type is a short value. 737 routes carry one;
450 already held `single` or `double`. The other 287 held a phrase.

| Stored phrase | Now | Routes |
|---|---|---|
| "none" | blank | 81 |
| "sport", "trad", "toprope" (a discipline) | blank | 57 |
| "single dynamic", "Single", "single rope", "single 60m dynamic", "single glacier rope", "single + tagline" and the like | `single` | 104 |
| "double ropes" | `double` | 10 |
| "half rope", "half-rope" | `half` | 2 |
| "twin ropes" | `twin` | 1 |
| "optional handline", "optional single", "optional rope", "handline" and the like | blank | 20 |
| "glacier rope", "light glacier rope" | blank | 8 |
| "single or twin", "dynamic", "double 60m x 9mm" | blank | 5 |

Rules kept:
- A value is only reduced to what its own phrase says. Nothing was added, and no rope length was written.
- Where the phrase carried a length ("single 60m"), the header length already held it on every route.
- The optional rope, the hand line and the glacier use were already told in each route's rope note or gear list,
  so no note was rewritten.
- "double 60m x 9mm" (two Gunsight routes) was cleared, not reduced: the rope audit found it standing against
  the single-rope rappel fields with no page behind it.
- No research-ledger lock covers `rope_type` on any of these routes.

Files: `rope-type-values.json` is the plan as applied (each entry keeps the old phrase in `was`); the undo file is
in `records/undo/`. Tools: `scripts/oneoff/rope-type-values/` (`pull.mjs`, `build-plan.mjs`), applied with
`scripts/oneoff/rope-contradictions/apply.mjs`.
