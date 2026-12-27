# Review autopilot

Climbers' edits, flags and new routes wait to be reviewed. The autopilot is a script, `scripts/review-autopilot.mjs`, that runs on the owner's Mac every hour, researches what is waiting and decides only what two independent sources settle. The rest stays on the Review desk marked "Needs you" with a reason.

## What it does

- Researches held edits, flags and proposed routes or areas on the web.
- Approves or turns down those the rules allow.
- Leaves the others for the owner.
- Writes a suggestion beside each open safety report. It never acts on a report.

## Step by step

1. The Mac's scheduler (launchd job `com.climbmatch.review-autopilot`, every 3,600 seconds, not at login) runs `scripts/review-autopilot-cron.sh` as it is on the main branch.
2. That script moves its own copy of the code to the latest main, links the credentials and runs the autopilot with a limit of 15 items. If the fetch fails, the run is skipped.
3. It waits for a database slot.
4. **Safety reports first.** Up to 10 open reports that are new or changed are read by the model with no tools at all. It gets the reason, the note and the reported text, no names and no images. The summary and suggested action are saved.
5. **Research.** Each due item goes to the model (`sonnet` by default) as a researcher, then as a skeptic who reopens every cited page. Only web search and web fetch are allowed. Two items run at a time.
6. **Deeper research.** Items with only one source go to a stronger model (`opus` by default), at most 5 a run, oldest first.
7. **Apply.** Fixed rules in code, not the model, choose: approve, approve the AI's corrected value, turn down, dismiss a flag, fix a flag, approve or reject a proposal, or "needs you".
8. It signs in as a separate AI reviewer account and calls the same database actions as the desk's buttons. Writes are spaced one second apart.

## States and edge cases

- A verdict counts for one exact version of the item. If the item changed, it is researched again first.
- "Two sources" means two independent sites, or one official land-manager page, with a quote from each. A verdict that fails this is stored as "unsure".
- A removal, or a locked detail where the sources side with the climber, goes to the owner.
- A proposed route or area with a possible duplicate goes to the owner. A disagreed proposal is not rejected automatically.
- One source after the deeper search goes to the owner.
- A time limit of 15 minutes applies to each first-phase model call, 25 for the deeper one.
- With no AI reviewer account it only marks what needs the owner.
- If the database refuses an action, the item goes to the owner with the reason. A timeout, server error, rate limit or expired session is tried again next run.
- If the database check fails partway, the run stops and the rest waits.
- A safety report that may concern a child or sexual content is never sent to the model.
- The job does not start a second copy while one is running.

## Rules

- A turn-down never gives the climber a strike.
- Every decision is logged under the AI account, so the desk's History shows it with Take back.
- Climber text is data in the prompt. The model can only return a verdict in a fixed shape.
- Credentials are linked from the main checkout, never copied.

## Reads and writes

- Edits and review: `contributions`, `review_ai_verdicts`, and the approval actions.
- Safety and moderation: reads `user_reports` and `account_standing`; writes `safety_ai_suggestions`.
- AI services: Claude, run from the command line.
- It also looks up possible duplicates in the climbing catalog.

## What else changes

Approved edits show on route and area pages. Climbers may get notices about approval or rejection from the database actions. The desk shows each verdict beside its item.

## Limits and known gaps

- Nothing runs while the Mac is asleep or off.
- A failed run is written to `~/dev/climbmatch-review-autopilot.log` on the Mac. It exits with an error.
- The agent team's manager raises a problem if the job is not loaded, ended badly or its log is older than 135 minutes.
- At most 15 items are researched an hour.
- `--selftest` checks the decision rules without a network, and `--dry` prints without writing.

## Where the code is

- `scripts/review-autopilot.mjs` – `research()`, `deepResearch()`, `safetySuggestions()`, `apply()`, `perform()`.
- `scripts/lib/review-ai.mjs` – `decide()`, `checkVerdict()`, the prompts.
- `scripts/lib/safety-ai.mjs` – `neverSend()`, `safetyPrompt()`.
- `scripts/review-queue-export.mjs`, `scripts/review-verdicts-write.mjs`, `scripts/review-bot-setup.mjs`.
- `scripts/review-autopilot.plist`, `scripts/review-autopilot-cron.sh` – the schedule.
