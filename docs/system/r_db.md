# Database updates

The database's structure (its tables, rules and built-in functions) changes through numbered files called migrations, in `supabase/migrations/`. Merging a change applies the ones the live database has not yet recorded.

## What it does

- Keeps every structure change as a file.
- On a pull request that touches the folder, the database host builds an empty preview copy and runs every file in order.
- On a merge to main, applies to the live database any file not yet recorded as applied.

## Step by step

The usual way, when applying by hand first:

1. Take the next free four-digit number, and check open pull requests for it.
2. Write the file.
3. Run `npm run check:migration-replay`, which rebuilds an empty database from all the files.
4. Apply the file to the live database and test it.
5. Record its number and name in `supabase_migrations.schema_migrations`, in the same step.
6. Open the pull request. The preview check runs.
7. Merge. The recorded file is not run again.

If it was not applied by hand, the merge applies it. Afterwards, `npm run gen:schema` rewrites `SUPABASE_SCHEMA.sql` and `SUPABASE_FUNCTIONS.sql` from the live database, and those are committed.

## States and edge cases

- **Applied but not recorded:** the merge runs it a second time. That is harmless for statements written to be repeatable and harmful for inserts, new access policies or data updates since corrected.
- **Recorded but not yet merged:** any live deployment in between stops and applies nothing, until the pull request merges.
- **Two files with one number:** refused. The record line is a plain insert, so a taken number fails and the whole apply rolls back.
- **A file that needs the climbing catalog** must skip itself on an empty database.
- A concurrent index cannot be built inside a migration; it is built by hand first.

## Rules

- Never write a column or index that no migration created.
- Read earlier migrations before changing something they touched.
- A hand-written data change should be checked with `npm run check:sql` first: the editor reports success even when nothing matched.
- In the agent team, any database change waits for the owner.
- A database change is not undone by reverting code.

## Reads and writes

- Writes the live database's structure and the `supabase_migrations.schema_migrations` record.
- Replays `supabase/seed.sql` on previews.

## What else changes

Policies and triggers change what climbers can read and do as soon as they are applied, which can be before the website's code changes. Database schedules are also created by migrations.

## Limits and known gaps

- The integration is a setting on the database host, not a workflow in this repository.
- The merge applies only migrations. Background functions are deployed by a command in each function's notes.
- `build-check.yml` checks numbering clashes, guest access and notification rules for pull requests that change the folder.
- Not confirmed: who is told when applying on merge fails, and what the host does with a failed file.

## Where the code is

- `supabase/migrations/` and `supabase/migrations/README-numbering.md`.
- `scripts/check-migration-replay.mjs`, `scripts/check-migration-claims.mjs`, `scripts/check-sql-targets.mjs`.
- `SUPABASE_SCHEMA.sql`, `SUPABASE_FUNCTIONS.sql`.
- `docs/codebase/hand-written-sql.md`, `docs/codebase/supabase-scripts.md`.
