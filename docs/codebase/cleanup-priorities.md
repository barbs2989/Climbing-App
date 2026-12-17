# Cleanup priorities (senior-engineer review, 2026-12-17)

Plain-English list of what to tidy first, most valuable first. Numbers were measured on `main` that day.
This is a review, not a rewrite: nothing here changes behaviour, and each item is a self-contained PR.

## 1. The three giant app files (biggest cost, already in progress)

`ClimbMatch.jsx` (628 KB), `ClimbMatchCore.jsx` (556 KB) and `RouteDetail.jsx` (102 KB) hold most of the app.
Lines run up to 37,000 characters; 81 lines are over 2,000 characters. `App` has about 298 `useState`
calls and 66 `useEffect`s. Effect: every edit is a hand-search in one huge line, merges between parallel
sessions collide, and a typo is hard to see in review.

- Keep doing the extraction into `src/components/` (246 files so far; see `docs/refactor-progress.md`).
- Next target: group `App`'s ~298 state values by screen (crew, groups, logbook, route page) into small
  custom hooks (`useCrewState()` and so on) that live next to the screen. That shrinks `App` without
  touching any screen's look.
- Do not reformat the dense files in one go: the guards read them as text, so a formatter pass would
  blind or break dozens of guards. Only reformat code as it moves out.

## 2. `lib/db.js` is 7,135 lines doing every job

Reads and writes for routes, areas, crews, messages, photos, logs, and more sit in one file. Split it by
topic (one file per topic in a new folder under `lib`) behind the same exports, so nothing that imports it
changes. `check:schema` and `check:read-failures` read it, so update their file lists in the same PR.

## 3. Thousands of one-off and rollback files committed to git

`scripts/oneoff/` tracks 2,956 files (637 of them row backups in one folder) and 473 `scripts/rollback-*.json`
files are tracked; the repo's `.git` is 732 MB and `scripts/` is 70 MB. These are finished data jobs.
- Stop committing new `rollback-*.json` (add to `.gitignore`; they pile up as untracked noise too: about
  1,160 entries in `git status`).
- Move finished `oneoff` folders to a release tag or an archive branch and delete them from `main`.
  Fresh clones and worktrees (every session makes one) get much faster.

## 4. Too many guard scripts, with hand-kept lists

209 `check:`/`audit:` commands and 11 workflows. Most earn their keep, but the cost shows: a 22 KB
`guard-sources.mjs` stitch table (`MOVED`) that must be edited on every extraction or guards silently go
blind, a screen list that several guards each need, and a build that starts ~135 scripts at once.
- Generate `MOVED` from the files themselves (every `src/components/*.tsx` with a registered parent) so
  forgetting to register is impossible.
- Fold guards that read the same thing (the several waypoint, outage and units guards) into shared
  runners; keep the one-line-per-guard notes in `docs/guards/`.
- Retire any `audit:` that reported zero for a month and whose area is closed.

## 5. Scripts that load the database key their own way

16 scripts mention Supabase without using `scripts/lib/supabase-env.mjs`, which is the only helper that
refuses to write with a read-only key (the "200 with nothing changed" trap). Move them onto it; add a
guard line so a new script cannot skip it.

## 6. Silent error handling

About 32 empty `catch {}` blocks in the app files and `lib/`. Some are right (a failed haptic), but each
should either say why in a comment or report to `app_errors` like the stalls do. Review them one by one;
the ones on read paths are the dangerous class the "failed read looks empty" guards were built for.

## 7. Lint exemptions

104 `eslint-disable` comments. They all name a reason, which is good, but the 93 on hook dependency arrays
mean `App` leans on effects that run only when someone remembers a value. Fixing item 1 (state into
hooks) removes most of them.

## 8. Documentation sprawl

`CURRENT_STATE.md` is 527 lines plus 253 feature docs and a 5 MB `docs/` tree; `CLAUDE.md` is a very long
command index. Trim `CURRENT_STATE.md`'s "recent changes" to the last month (history is in git) and move the
guard command index out of `CLAUDE.md` into `docs/guards/README.md` with a one-paragraph summary left.

## Order of work
1 (continue) -> 3 (fast, no risk, speeds every session) -> 5 -> 2 -> 4 -> 6 -> 8 -> 7.
