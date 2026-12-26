#!/bin/bash
# The agent team's manager, on its schedule (launchd: scripts/system-watch.plist, every 5 minutes).
#
# Like the review autopilot it runs from its OWN checkout, ~/dev/climbmatch-system-watch, a detached worktree of the
# main repo moved to origin/main at the start of every run: the code that decides what is broken, who may merge
# and what waits for the owner is always the MERGED code, never a session's work in progress. The credentials are
# the main checkout's .env / .env.local, linked in (never copied).
#
# INSTALL (once, on the owner's Mac):
#   cp scripts/system-watch.plist ~/Library/LaunchAgents/com.climbmatch.system-watch.plist
#   launchctl load ~/Library/LaunchAgents/com.climbmatch.system-watch.plist
# STOP:      launchctl unload ~/Library/LaunchAgents/com.climbmatch.system-watch.plist
#            (the Review desk's "Pause the team" stops agents from starting and keeps the measuring)
# LOG:       ~/dev/climbmatch-system-watch.log
# BY HAND:   cd ~/dev/climbmatch-system-watch && node scripts/system-watch.mjs status
set -u
REPO="$HOME/dev/Climbing-App"
WT="$HOME/dev/climbmatch-system-watch"
LOG="$HOME/dev/climbmatch-system-watch.log"
# keep the log to its last part: 288 runs a day would otherwise grow it without end
if [ -f "$LOG" ] && [ "$(wc -c < "$LOG")" -gt 2000000 ]; then tail -c 400000 "$LOG" > "$LOG.tail" && cat "$LOG.tail" > "$LOG"; rm -f "$LOG.tail"; fi
git -C "$REPO" fetch -q origin main || echo "$(date '+%H:%M:%S') fetch failed; running the code already here"
if [ ! -d "$WT" ]; then git -C "$REPO" worktree add -q --detach "$WT" origin/main || exit 1; fi
git -C "$WT" checkout -q --detach origin/main || exit 1
ln -sf "$REPO/.env" "$WT/.env"; ln -sf "$REPO/.env.local" "$WT/.env.local"
cd "$WT" && exec node scripts/system-watch.mjs
