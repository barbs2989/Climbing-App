# The research ledger: verify once, lock, never redo

Owner, 2026-11-14: research batches kept writing wrong values and the next agent "fixed" them
differently. The ledger records, per route field, the value, the sources and how it was confirmed;
a confirmed field is LOCKED and no later batch may change it. The owner's rules (what counts as
independent, tolerances, per-discipline rules) are in `.claude/skills/route-research/` —
`SKILL.md` and `disciplines.md`. This page is the mechanics.

## Pieces

| piece | what it does |
|---|---|
| `route_field_evidence` (migration 0437) | one row per (route, field): `value`, `method`, `level`, `evidence[]`, `expires_at`, `history[]`, `batch`. RLS on, **no policy**: service key only, because evidence URLs must never reach a screen and an anon read would see an empty ledger. |
| trigger `trg_route_field_evidence_mirror` | a locked row makes the field HIGH in `route_field_confidence` (via `contribution_fields.column_name`), so climbers can only flag it. Never touches a level the owner set or an owner-approved edit (`set_by` not null). |
| `scripts/lib/research-ledger.mjs` | the rules as pure functions: `validateEntry`, `lockViolations`, `ledgerValueMatches`, `nextLedgerRow`; `--selftest`. |
| `enrich:apply` (`scripts/enrich-approach-rappel-bivy.mjs`) | reads the ledger (service key) before writing; **refuses** any write that changes a locked field; validates the batch's `ledger` entries; stores evidence only after a verified re-read (or on the ledger-only path). |
| `audit:coverage` | rolls the ledger up with what is merely stored: per state × discipline × region, how much of each field is stored / sourced / locked, and which destinations to research next, most-used first (`audits/coverage/<date>.json`; notes in `docs/guards/route-prose.md`). |
| `check:research-locks` (build) | self-test, the writer's order (lock check before `patchRow`), the table's privacy, and an injection suite. |

## Batch format

Beside the usual `set` / `pitch_detail` / … keys, a batch entry may carry:

```json
"wa_mount_rainier_disappointment_cleaver": {
  "area": "wa_mount_rainier",
  "ledger": [
    { "field": "gain_ft", "value": 9000, "method": "measured", "level": "locked",
      "evidence": [
        { "measurement": "NPS 14,410 ft summit − USGS 3DEP 5,410 ft at the Paradise upper lot", "fact": "9000" },
        { "url": "https://www.theoutbound.com/…", "fact": "8993 ft", "retrieved_at": "2026-11-14" } ] },
    { "field": "access", "value": { … the whole stored object … }, "method": "official-1", "level": "locked",
      "expires_at": "2027-11-14T00:00:00Z",
      "evidence": [ { "url": "https://www.nps.gov/mora/planyourvisit/climbing-fee-faqs.htm", "official": true,
                      "fact": "$82 per person per climb, 2026", "retrieved_at": "2026-11-14" } ] }
  ],
  "overturn": { "<locked field>": [ evidence from 3+ independent publishers ] }
}
```

- `field` is a `routes` column, or `waypoints/<pin name>` for one pin (compared by name + lat/lng).
- `value` must equal what the row will hold after the write — the writer checks it.
- Methods: `agree-2` (2 independent publishers, or 1 + a measurement), `official-1` (an item marked
  `official: true` and an `expires_at`), `measured` (an item with a `measurement` description),
  `single-source` (level `locked-1src` only; never coordinates or a first ascent).
- Mountain Project, OpenBeta, Hiking Project and Powder Project are ONE publisher; MP coordinates
  are refused as evidence.
- A field locked at `locked` changes only with an `overturn` of 3+ independent publishers (2+ for
  `locked-1src`); an expired `official-1` lock no longer blocks.
- A ledger-only entry (no column changes) locks the value as it stands.
- `enrich:apply` also writes the PUBLISHED climb — `gain_ft`, `approach_loss_ft`, `return_gain_ft` (0449) —
  as whole feet, and refuses one that arrives without a `ledger` entry for that field (owner, 2026-11-14:
  "i dont want to have to do any of our own math, all the information should be online").
- **Never-lock fields** (owner, 2026-11-18; `NEVER_LOCK`): crowds, seasonal_guidance,
  seasonal_hazards, timing, itinerary, pro_tips, watch_out, what_to_bring, partner_requirements,
  difficulty — refused at `locked` / `locked-1src`, allowed as `unconfirmed` / `disputed`.
  **Paragraphs never lock either** (owner, 2026-11-18): overview, beta, description, approach,
  descent, descent_text, bail, turnaround, best_season, comms, face, pro_needs, detailed_rack,
  hazards, known_hazards, pitch_detail, rappel_detail, climbing_route, approach_variants, bivy.
- **`road` locks expire within 92 days** (`EXPIRY_MAX_DAYS`); a road lock without `expires_at`, or
  one further out, is refused.
- `enrich:apply` can still only WRITE its allow-listed prose columns; grades, discipline and other
  identity columns stay hand-written SQL. The ledger can lock them as they stand.

## An approved climber edit overturns the ledger (0624)

Owner, 2026-12-09. An edit approved on the Review desk used to leave the ledger untouched, so the page (the
approved value) and the ledger (the old value and its evidence) disagreed, and the next batch saw a locked
field contradicting the page. Since 0622 a climber can correct a locked field, so it is no longer rare.
Triggers on `contributions` now keep the ledger in step, for the column the edited field maps to
(`contribution_fields.column_name`):

- **The field is written to its column** (0623's allow-list, or the grade) and the column holds the
  approved value: the row takes that value with `method: "owner"`, evidence
  `[{ owner: true, contribution: <id>, fact: "Approved on the Review desk" }]` and `batch: "owner-approval"`.
  A locked row stays `locked`, so a batch needs the usual 3-publisher `overturn` to change it; an
  `unconfirmed` or `disputed` row keeps its level (never-lock fields and paragraphs are not locked by an approval).
- **The field is overlay-only** (waypoints, the rappel table, the rack…) or the column write was refused:
  the column still holds the old value, so the row's value stays and a locked row becomes `disputed`.
  That tells the next batch the page and the column disagree here. Per-pin rows (`waypoints/<pin>`) follow.
- Either way the previous state is pushed onto `history` with `overturned_by: <contribution id>`.
- **`withdraw_approval`** pops that entry and restores the row, skipping an owner state whose own approval
  has since been taken back.
- **One approval call over several climbers' rows** (`p_also`; the desk groups close values, not only
  identical ones): only the row that wins the column (the latest approved) speaks for the ledger, so
  there is one history entry and the row stays locked. Taking that row back while another approval of
  the field still stands turns the ledger row into THAT approval's, matching the column.
- **A hand-set `owner` row** (no contribution in its evidence) is a state to return to; only owner
  states that name a contribution are treated as an approval's own and re-derived.
- A route with no ledger row for the field gets none; `route_field_confidence`'s *Approved by ClimbMatch*
  row locks it, and `enrich:apply` refuses to overwrite an approved fix (0623).
- **A locked row is re-mirrored** when the owner-set `route_field_confidence` row that hid its mirror is
  deleted (taking an approval back, or *Unlock* on the desk). Before 0624 such a field read as unlocked.

Only an OWNER-set row's deletion re-mirrors: deleting the mirror row itself is the owner's Unlock of a
research lock on the desk, and stays unlocked until the ledger row next changes.

Proof: `scripts/oneoff/verify-0624-ledger-overturn-pglite.mjs` (37 checks).

## Before 0437 is applied

`enrich:apply` warns that no locks were checked (there can be none) and refuses any batch that
carries `ledger` entries.
