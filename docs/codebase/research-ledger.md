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

One function, `_ledger_sync(route, field)`, **recomputes** the route's ledger rows for the column the field
maps to (`contribution_fields.column_name`). It runs on every approval (a trigger, after 0623 has written
the column) and as the last step of `withdraw_approval`. It reads three facts, so the result does not
depend on the order approvals were made and taken back in:

- **Base**: the record underneath any approval. It is the deepest entry of the run of approval-pushed
  history entries on top of `history` (those carry `overturned_by`), or the row itself when there is no
  such run or a batch has re-recorded the row since.
- **Standing**: the approved edits of fields that map to this column.
- **Holder**: the latest standing approval whose value is what the column holds now. 0623 writes the latest
  approved value the column accepts; the grade does the same against its discipline's scale.

What it writes:

| situation | the row becomes |
|---|---|
| nothing standing | the base, as it was; the run is removed from `history` |
| a holder (a written field) | `value` = the column, `method: "owner"`, evidence `[{ owner: true, contribution: <id>, by: "owner" \| "reviewer" \| "ai", fact: "Approved on the Review desk" }]`, `batch: "owner-approval"`. Level: the base's own, except a locked base gives `locked` when the holder is the latest approval and `disputed` when a later approval stands that the column refused |
| standing, no holder | the base's content (overlay-only fields such as waypoints, a refused write, per-pin rows), `disputed` if the base was locked |

In the last two the base is kept as the single approval-pushed history entry, so the last take-back returns it.
A locked `owner` row needs the usual 3-publisher `overturn` from a batch. An `unconfirmed` or `disputed`
base keeps its level (never-lock fields and paragraphs are not locked by an approval). A hand-set `owner`
row (no contribution in its evidence) is a base like any other.

Also:

- A locked row a batch wrote **after** an approval, agreeing with it, is marked `disputed` when that
  approval is taken back and the column no longer matches.
- A route with no ledger row for the field gets none; `route_field_confidence`'s *Approved by ClimbMatch*
  row locks it, and `enrich:apply` refuses to overwrite an approved fix (0623).
- **Re-mirror.** A locked row is mirrored into `route_field_confidence` again when the OWNER-set row that
  hid its mirror is deleted (taking an approval back, or unlocking a hand-set level). Deleting the mirror
  row itself is the owner's Unlock of a research lock on the desk and stays unlocked until the ledger row
  next changes.
- **Known limit.** A batch that writes the `routes` column directly between two approvals is kept or
  undone depending on the order the approvals are taken back in.

Proof: `scripts/oneoff/verify-0624-ledger-overturn-pglite.mjs` (46 checks). Three independent reviews
attacked this; the last reviewer's brute force (1,638 sequences of 3 and 4 stacked or grouped approvals over
a text field, a number and the grade, with up to two refused by the column, in every take-back order,
checked after every step) passes with no failures.

## Before 0437 is applied

`enrich:apply` warns that no locks were checked (there can be none) and refuses any batch that
carries `ledger` entries.
