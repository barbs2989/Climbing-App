# Live site

This is what climbers are actually served: the published website, and whether it matches the newest code.

## What it does

The site at https://barbs2989.github.io/Climbing-App/ serves:

- the app (`index.html` and its code files);
- the Review desk (`review.html`);
- ready-made climbing area pages under `areas/`, with a sitemap, for search engines;
- offline state files under `states/`;
- icons, fonts and the service worker (a small program in the browser that keeps copies for use without signal).

## Step by step

What happens when a climber opens it:

1. The browser asks the network for the page first.
2. If there is no signal, the service worker answers with the last copy.
3. A successful load saves copies of the files. When the main file name changes (a new release), old code files are dropped and the new ones fetched.
4. An open tab that needs a file a release removed reloads once.

How it is watched:

1. `deploy-drift.yml` every 30 minutes: is the newest code published, and does the site answer?
2. `live-site-check.yml` every 6 hours: a browser walks the published app, twice if needed.
3. The agent team's manager every 5 minutes: does the site answer, and does it serve main's latest commit (45 minutes' grace)? It also notes which builds are live, so it acts only on crashes from them.

## States and edge cases

- "Live" means the most recent deployment that succeeded, not just the newest attempt.
- The offline state files and the Review desk are not kept in the service worker's cache.
- A missing code file is answered from the saved copy if there is one.
- The app's code notes that the host lets browsers keep the page for up to 10 minutes; the reload for updates fetches past that.
- If the site is framed by another website, the app does not draw.

## Rules

- Publishing only moves the site forward.
- The site is static files: it has no server of its own, so it cannot send its own security headers. The policy is written inside the page.
- Data and permissions are enforced by the database, not by the site.

## Reads and writes

The site itself only serves files. The app in the browser talks to the database, the sign-in service and outside map and weather services. The checks read GitHub's deployment records and the site's pages.

## What else changes

A red live check shows in the ops-status issue and can open a problem for the team. Crash reports name the build, so `npm run errors:read` can turn a position into a file and line while the source maps are kept (90 days).

## Limits and known gaps

- A phone keeps an old copy until it loads the page again. Crashes from old copies are stored but the team does not start on them.
- The live walk covers the app as the check's script drives it, not every action.
- The host can be down; nothing of ours can fix that.
- Not confirmed: the current state of the site; this page was written from the code only.

## Where the code is

- `public/sw.js` – offline copies; `main.jsx` – registration and the update reload; `lib/chunkReload.js`.
- `.github/workflows/deploy-drift.yml`, `.github/workflows/live-site-check.yml`.
- `scripts/check-deploy-drift.mjs`, `scripts/system-watch.mjs` – `testRelease()`.
- `scripts/build-area-pages.mjs`, `scripts/build-state-snapshots.mjs`.
