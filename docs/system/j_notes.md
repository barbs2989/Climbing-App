# Note runner

The note runner turns each item of the owner's to-do note into its own working session with Claude. It runs on the owner's Mac under the job name `com.climbmatch.note-sessions`. Its program is not part of this repository, so this page covers only what the repository says about it.

## What it does

It takes the items on the owner's note and gives each one its own session to work on. The app does not use it, and climbers never see it.

## Step by step

What the repository does with it, on each pass of the agent team's manager (every 5 minutes):

1. It asks the Mac's scheduler whether the job is loaded.
2. If it is, it checks that the last run ended cleanly (or that it is still running).
3. It checks whether the runner has stopped itself, by looking for a file named `STOPPED` under `~/dev/note-sessions/state/`. The first 200 characters of that file become the reason shown.
4. A test that has failed for at least 4 minutes is opened as a problem. The title names the Note runner and the failing test, and the details give the time the failure began.

What happens to that problem:

1. If the job is merely not loaded, or stopped itself, it goes straight to "waiting for the owner". No session starts.
2. If the owner presses Approve, the Jobs agent (Claude Sonnet at medium effort) is started. It reads the runner's state folder first, and may load the job again with `launchctl load` and confirm it with `launchctl list`.
3. Once the tests pass and have held for a few minutes, the problem is closed.

## States and edge cases

- **Not loaded.** "launchd has no job called com.climbmatch.note-sessions". The problem waits for the owner, because a job does not unload itself. Approving has the Jobs agent load it again.
- **Stopped itself.** The problem waits for the owner, with the reason from the file. The Jobs agent is told not to remove the file.
- **Ended badly.** The last exit status is reported.

## Rules

- The team never removes the `STOPPED` file.
- A job someone unloaded is not loaded again without the owner.
- The Jobs agent reads the runner's state folder before doing anything about it.

## Reads and writes

The map lists no tables, files or outside services for this part. The manager only reads the job's status and the `STOPPED` file.

## What else changes

Problems with it show on the System map and on the Review desk.

## Limits and known gaps

- Not confirmed: how often the runner looks at the note, how it splits items, what limits it keeps, what it writes and how it reports. That code is outside the repository.
- The manager does not test how recently the runner worked, only that it is loaded, ended cleanly and has not stopped itself.
- Nothing is checked while the Mac is asleep or off.

## Where the code is

- `scripts/system-watch.mjs` – `testLocalJobs()`.
- `scripts/system-team/jobs.md` – what the Jobs agent may do.
- `lib/system-map-parts.mjs` – the part's entry.
- The runner itself is in the owner's home folder, outside this repository.
