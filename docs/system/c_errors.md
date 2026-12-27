# Crash reporting

When the app breaks on somebody's phone, this code sends a short report to our own database so the team can see it. It also reports a read or a save that our server refused or broke on. It works quietly: the climber sees nothing from it, and a failure here never causes another.

## What it does

`lib/errorReport.js` exports five functions.

- `reportError()` sends one report.
- `reportFailedRead()` reports a read of our data that failed after its retries.
- `reportFailedSave()` reports a save that failed for a reason that is not the climber's to fix.
- `installErrorReporting()` starts listening for crashes and frozen screens. The app and the Review desk each call it once at start.
- `setErrorScreen()` remembers which screen is open, so a report can name it.

**The five kinds of report**

| Kind | What happened |
|---|---|
| `render` | A screen broke while it was being drawn |
| `error` | Something broke after a tap or on a timer, or the screen froze |
| `rejection` | A background task failed and nothing handled it |
| `read` | Our server did not give data it was asked for |
| `save` | A save failed |

**Exactly what the phone sends**

- The kind.
- The error's message.
- The "stack": the list of places in the code that led to it. Reads, saves and freezes send none.
- For `render`, the list of screen pieces around the fault, with the section's name in front.
- The page path only. The part of the address after `?` or `#` is never sent.
- The build: the name of the app's main script file, which changes with each release, or "dev".
- The browser's own description of itself (the user agent).
- The screen's short name, such as `crew` or `route:planner`.
- For a read, its name in our code. For a save, the first word of what it was doing.

The database adds the time and, if you are signed in, your account id.

## Step by step

**A crash**

1. A screen's safety net catches it: `lib/SectionErrorBoundary.jsx` for one section, or `AppErrorBoundary.jsx` for the whole app. Crashes outside drawing are caught by two listeners on the window.
2. `reportError()` drops it if it is on the ignore list, was already sent since this page loaded, or is past the limit of 10.
3. The database code is loaded only at this moment, so it does not slow the app's start.
4. The database function `file_app_error()` is called. If the database is too old to know the screen and read name, the report is sent again without them.

**A failed read.** `main.jsx` hears of every read that failed after its retries: up to three tries again, none if the phone is offline or the read timed out. The report reads "Read failed (name): reason [code]".

**A failed save.** `saveChange()` in `lib/save.js` calls `reportFailedSave()`. It does not when the server refused in words meant for the climber, or when the screen already had its own answer. The report reads "Save failed (word): reason [code]".

**A frozen screen.** If the page cannot respond for 2 seconds or more while it is in view, a report says "Screen stalled 2.5 s", rounded to half a second, and adds "with a popup open" when one was.

## States and edge cases

- **Offline or no signal:** a failed read or save is not reported. A crash is tried, but if it cannot be sent it is lost. Nothing is saved to send later.
- **Limit on the phone:** 10 reports per page load, and each different message once. Reloading starts again.
- **Limits in the database:** the same message from the same page, screen and climber within 10 minutes is dropped. A signed-in climber can file 30 an hour. All guests together can file 300 an hour.
- **Lengths kept:** message 1,000 characters; stack 4,000; screen pieces 4,000; path 300; build 80; browser 300; screen 40; read or save name 120. The rest is cut.
- **A screen name** must be up to 40 lower-case letters, digits, `:`, `_` or `-`, starting with a letter. Anything else is sent as empty.
- **A read or save name** with a space in it is dropped by the database. The rest of the report is kept.
- **A guest's** report has no account id.
- **A build with no database** sends nothing.
- **Safari** does not report frozen screens, because it does not time them.

Ignored on purpose:

- The browser's harmless "ResizeObserver loop" notice.
- A screen file that a new release removed. The app reloads for that.
- Errors from another site's script, such as a browser extension.

## Rules

- **Never added by this code:** your name, your location, what you typed, the page's `?` and `#` parts, or the full sentence of a failed save. Only its first word goes, because the sentence can end in somebody's name.
- The error message itself is sent as the browser or server wrote it.
- Anyone can file a report, signed in or not. They do it through `file_app_error()`; nobody can write to the table directly.
- Only an admin can read or delete reports.
- Reports older than 90 days are deleted each time a new one is filed.
- The Privacy Policy describes error reports and the 90 days.
- If an account is deleted, its reports go with it.

## Reads and writes

- **Table `app_errors`:** one row per report, written by the database function `file_app_error()`.
- No file store, no background function and no outside service. Reports go only to our own database.

## What else changes

- The Review desk's System map shows the last 24 hours of reports, up to 1,000, on the part of the app each belongs to. Reports from a development build (`build` is `dev`: a local server or a test walk) are left out there, in the desk's count of app errors, and in what the agent team's manager reads.
- `npm run errors:read` lists them for the team, through `scripts/read-app-errors.mjs`.
- `app_errors` is not part of **Download my data**. That file's own list of what is left out says why.

## Limits and known gaps

- Only the same exact message is treated as a repeat. A message with a changing number in it can use up the 10.
- The crash screen does not promise that anyone was told, because the report may not arrive.
- Old reports are deleted only when a new one comes in.
- Looks wrong: `lib/LogAscent.jsx:186`, `lib/LogAscent.jsx:193` and `lib/CrewCard.jsx:207` name what they were doing with a phrase, "closing the log form" and "saving the crew step drafts". `file_app_error()` drops any name with a space, so those reports lose it.

## Where the code is

- `lib/errorReport.js`: all five functions, and `installStallReporting()` for frozen screens.
- `AppErrorBoundary.jsx` and `lib/SectionErrorBoundary.jsx`: the safety nets.
- `main.jsx` and `review/main.jsx`: where it is started.
- `lib/save.js`: `saveChange()`.
- `ClimbMatch.jsx` and `RouteDetail.jsx`: where the screen's name is set.
- `SUPABASE_FUNCTIONS.sql`: `file_app_error()` as the live database has it.
