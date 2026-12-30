# Deploy

Deploying means building the latest code and publishing it to GitHub Pages, the service that serves the website. It is done by the workflow `deploy.yml`, named "Deploy to GitHub Pages".

## What it does

Every push to main (or master) builds the app and publishes it at https://barbs2989.github.io/Climbing-App/. It can also be started by hand.

## Step by step

1. A change is merged into main.
2. The workflow checks the commit is still worth publishing (`scripts/ci/should-publish.sh`). It publishes if the commit is the newest on main, or if what is live now is older than it. It never moves the live site backwards.
3. It installs the packages with Node 22.
4. It stops if the database address or public key is missing, so a build with sample data is never published.
5. It checks no name is used that does not exist (`check:refs`).
6. It builds. This runs the guard scripts first, then builds the app and the Review desk page.
7. It copies in the newest offline state files from the nightly cache. If there are none, the app reads the database directly.
8. It writes the website's ready-made area pages and sitemap. A failure here is only a warning.
9. It moves the source maps (files that turn a crash position back into a line of code) out of the site and keeps them for 90 days.
10. It asks again whether to publish, because main may have moved.
11. It uploads the site and a second job publishes it.

## States and edge cases

- Only one deploy publishes at a time. A running one is not cancelled by a newer one.
- A run whose commit is superseded skips publishing and can still show as successful. Look at the deploy job, not just the run.
- If the currently published commit cannot be read, only the newest commit on main publishes.
- A failed step stops publishing; the old site stays live.
- Ads are included only if the advertising settings exist.

## Rules

- Any failing guard in the build stops the deploy.
- The build sets the database switch on, keeps guest viewing, and opens on the sign-in screen first.
- The built page carries a security policy that limits where scripts may come from.
- The site's address path is `/Climbing-App/` in `vite.config.js`; it must match the repository name. Paths inside files in `public/` are not rewritten for it.

## Reads and writes

- Reads the repository, the repository's secrets, and the offline files from GitHub's cache.
- Writes the published site and the source maps as a run file.
- It does not apply database changes and does not deploy background functions.

## What else changes

Climbers get the new version the next time the page is loaded. An open copy that asks for a removed file reloads itself. Database changes merged in the same commit are applied separately (see the Database updates page).

## Limits and known gaps

- Not confirmed: how long a deploy takes today. The drift check gives a merge 45 minutes before calling it stuck.
- The deploy does not run the browser checks; a screen fault can go live and be caught later.
- Lint and type checks are not steps of this workflow.
- To recover a stall, the drift check suggests starting the workflow by hand.
- The iPhone app is not updated by this.

## Where the code is

- `.github/workflows/deploy.yml`.
- `scripts/ci/should-publish.sh`, `scripts/ci/published-sha.py`.
- `vite.config.js`, `vite.review.config.js`, `scripts/lib/vite-csp.mjs`.
- `scripts/run-build-guards.mjs`.
- `scripts/build-area-pages.mjs`, `scripts/build-state-snapshots.mjs`.
- `docs/codebase/deploy-and-icons.md`.
