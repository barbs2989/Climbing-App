# Supabase — schema + seed history

The database: its migrations, a small seed for local work, and the edge functions. The schema began as a port of the
in-memory `MOUNTAINS`/`ROUTES` in `ClimbMatch.jsx` and the catalog was then loaded state by state with
`scripts/pipeline/`.

The app reads from this DB today behind the `USE_DB` flag (see `lib/supabase.js`) — this
is not just a staging area anymore.

## Files
- `migrations/` — every schema change, applied in filename order. Read
  [README-numbering.md](migrations/README-numbering.md) before adding one: a merge to `main` applies it to production.
- What the live schema looks like NOW is `SUPABASE_SCHEMA.sql` (tables, access rules) and `SUPABASE_FUNCTIONS.sql` (functions, triggers) at the repo root, both written by `npm run gen:schema`, not any one migration.
- `seed.sql` — 24 areas and 14 routes for a local or preview database; the migration replay loads it. It was generated
  once from the in-memory data and is edited by hand if it ever must change.

## Apply it
```bash
# one-time: install CLI + link your project
brew install supabase/tap/supabase        # or: npm i -g supabase
supabase login
supabase init                              # if not already initialised
supabase link --project-ref <your-ref>

# apply schema + seed (local dev DB)
supabase db reset                          # runs migrations/*.sql then seed.sql
# …or against a remote project:
supabase db push
psql "$DATABASE_URL" -f supabase/seed.sql
```

## Deploy edge functions
CI does **not** deploy `functions/` — merging only changes the repo. Deploy by hand:
```bash
npm run deploy:functions          # all of them, to production
```
Use the script, not a bare `supabase functions deploy`. There is no `config.toml`, so each
function's `verify_jwt` lives only on the server, and a bare deploy resets it to `true`.
`screen-content` and `notify-accessibility-report` run with `verify_jwt=false`
(`deploy:functions:public`); the rest keep `true` (`deploy:functions:jwt`). A new
function goes into one of those two scripts. Check what is live with
`supabase functions list --remote=ofuofhojhbcrcahuotya`.

(Why not a `config.toml`? The Supabase GitHub integration reads it, and a partial one
could reset production auth/API settings to defaults. Keep these flags in the scripts
until someone writes a complete config pulled from the live project.)

## Verify it worked
This originally verified the tiny demo seed (world => 14 total routes, utah => 11). Against
the current DB (WA catalog loaded), use these to sanity-check the tree instead:
```sql
-- route counts aggregated up the whole tree
select id, route_count from areas where parent_id is null;        -- world => total across all loaded states

-- a state rolls up its descendants
select route_count from areas where id = 'wa';                    -- => WA's total route count

-- breadcrumb for a crag (ancestors, root → leaf)
select id, name from areas
 where path @> (select path from areas where id='lcc_hellgate')
 order by nlevel(path);

-- routes in a crag, in cliff order ("by area")
select name, grade, sort_order from routes
 where area_id='lcc_secret_garden' order by sort_order nulls last, name;

-- the rules are live — these should ERROR:
insert into routes(id,area_id,name) values ('x','lcc','X');        -- lcc has sub-areas → rejected
insert into areas(id,name,parent_id) values ('y','Y','lcc_egg');   -- lcc_egg has routes → rejected
```

## Notes
- **IDs are slugs** (`lcc_hellgate`) used as primary keys — readable URLs and a
  direct 1:1 port from the existing data. They must be valid `ltree` labels
  (letters, digits, `_`; no dots or hyphens). The client-side `auditAreaData()`
  validator already guards the same invariants on the seed side.
- `route_count` and `path` are maintained automatically by triggers — never set them
  by hand.

## Status: done, and beyond
The "migrate one flow behind a flag" step this section used to describe is complete —
`lib/supabase.js` (client + `USE_DB` flag), `lib/db.js` (`useAreaRoutes`,
`submitContribution`), and `lib/DbAreaBrowser.jsx` are live and wired into `ClimbMatch.jsx`'s
Climbs tab. See `BACKEND.md` for what's built vs. still pending (social tables, offline,
national scale).
