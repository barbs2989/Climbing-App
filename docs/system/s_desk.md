# Review desk

The Review desk is a separate page, `review.html`, for the owner and reviewers. Everything climbers send that needs a person waits here: edits, flags, reports, proposals, trails and requests. It also holds the System map. The app's Menu does not link to it, and search engines are told to skip it.

## What it does

**The health strip** at the top has five figures: the oldest item waiting, the median time to decide over 30 days, when the AI check last ran, app errors in the last 24 hours (from climbers' devices only: reports from a development build, such as a test walk, are left out), and whether the live site is serving the latest code. A figure that could not be read says "couldn't check".

**The sections**, each a tab with its count:

- **Needs you.** The start page. It lists what is waiting as numbered steps in the order to work them, with *Start*. Below are what the AI is still working on and what is clear.
- **System map.** Every part of the app, how the parts connect, what is tested, and what the agent team is fixing.
- **Edits, flags & wall orders.** One table of climbers' suggested edits, climbers' flags and suggested wall orders.
- **Safety reports.** Reports about climbers and content, reported photos, appeals, closed reports, and "How to decide".
- **Proposed climbs & areas.** New places climbers want added.
- **Wrong place claims.** An area or climb filed in the wrong place.
- **Area warnings.** Closures and hazards climbers raised. They are already showing.
- **Trails & GPS tracks.** Lines climbers drew or recorded, each on a map.
- **Base check-ins.** Spots climbers confirmed as a climb's start, when they disagree with the pin we hold.
- **Accessibility reports**, **Data requests**, **Feedback & ratings.** Each has *Reply by email* and a button that marks it done.
- **History.** Every decision, with *Take back…* on an approval that is still on the page.
- **Climbers.** Everyone who has contributed, with their approval rate and standing.
- **Appeals.** Climbers whose contributing was paused or closed.
- **Locks.** Details set by hand or locked by an approval, each with *Unlock*.
- **Worklist.** What the data audits found.
- **From trip reports.** Facts in public trip reports that a climb's page lacks.

## Step by step

**Deciding an edit.**
1. Open a row. It shows what is on the page now, what the climber suggests, and what the AI thinks, with its sources.
2. Two texts are compared word by word. *Show every edit* gives that detail's history.
3. Choose one:
   - *Approve climber's edit*: it goes on the page and the detail is locked.
   - *Use AI value* or *Edit value…*: your version goes on the page instead.
   - *Turn down…*: give a reason of at least 10 characters. The climber reads it. It counts as a strike unless you tick "Honest mistake".
   - *Keep page value & lock* (owner only): the page stays as it is, with no strike.
4. *Approve all … edits the AI confirmed* does the ones backed by two sources together, after asking.

**Answering a flag.** *Use AI value*, *Enter value…*, *Fixed it* or *No change needed*. The climber is told.

**A wall order.** The two orders sit side by side. *Use this order* writes it; *Keep current order* leaves it. The page reads the wall again first.

**A proposed climb or area.** Read any possible duplicate, then *Approve* files it in the catalog. *Turn down* needs a reason and is a strike unless you tick honest mistake.

**A safety report.**
1. Read the reason, the text the server copied, and the reporter's note. Pictures are blurred until opened.
2. *Remove it*, *Hide while I decide* or *Keep it up*. For a profile, *Clear bio & photos*. A report with no content attached has *Actioned* and *Dismiss*. *I'm looking at this* tells the reporter it is being handled.
3. *Suspend…* (1, 3, 7, 30, 90 or 365 days), *Ban…* or *Reinstate…*. The climber sees the words you choose; eight saved replies are offered. A ban can also remove everything they posted.

**A trail.** Check the line on the map, choose whether it serves every climb at that crag, then *Approve* or *Turn down*. The line it replaces is kept.

**Taking an approval back.** Give a reason. The earlier value returns, the detail unlocks, and it is not a strike.

**The System map.** Tap a box to see what it needs, what needs it, and its tests. For a problem, *Read the fix*, *Approve and apply* or *Take back*. *Pause the team* stops new agents; measuring goes on.

## States and edge cases

- **Signed out:** "Sign in on ClimbMatch with the owner account, then reload this page."
- **Not allowed:** "Owner and reviewers only. This account cannot review edits."
- **Could not check who you are:** "Could not check your account — … Reload to try again."
- **No database in this build:** "This build has no database connection."
- **A list that fails** says so, and that it is not a report that the list is empty.
- **Nothing waiting:** "Nothing is waiting on you."
- **A failed action** shows the reason beside the row. Nothing is marked done.
- **Not read by the AI:** "Not checked yet". A safety report that may concern a child or sexual content is never sent to the AI, and says so.
- **The AI found one source:** "Deeper research next", then "Manual research" if no second one turns up.
- **System map not measured:** the chart is drawn as "not tested". If the manager has not run for 20 minutes, the page says it may be out of date.
- **A finding nobody has checked yet:** its card says *Being checked*. It marks no part, is not counted under *Problems now*, and has no button. If the second reader finds it does not hold, it is closed and its card, under *Settled in the last day*, says why.
- **The button on a waiting card** says what it does: *Approve: have it fixed* (no fix is written yet), *Approve and apply* (a fix is written), or *Give it another try* (the Reviewer blocked the fix).
- **A finding on the System map:** something the team's reader found by reading the code and a second reader confirmed, with no failing test. Its part is drawn as waiting for you; the parts that need it are not called affected and it still counts as working. Its card says "Found by reading the code: no test is failing and no screen is measured broken." One the Tester saw while using the live app says "Found by using the live app: the Tester saw it on the screen, and no test is failing."
- **Inside another website:** the page refuses to load and offers "Open ClimbMatch". See `lib/frameGuard.js`.
- **Offline:** the desk always goes to the network. No copy is kept on the device.
- **On a phone:** each table row becomes a card.

## Rules

- **Owner:** every section. **Reviewer:** only *Edits, flags & wall orders* (without the wall orders) and *History*. A reviewer cannot approve a change to a locked detail.
- The database checks the role again on every action.
- Strikes: a warning at 1, a 90-day pause at 3, contributing closed at 5.
- Answer safety reports within 24 hours. A report turns urgent on the start page at 18 hours and in its own list at 20.
- Severe safety reasons are listed first, then the oldest.
- An accessibility report is late after 5 days.
- An edit that removes something, or corrects a locked detail, is never in the approve-together button.
- A track under 10 points can only be turned down.
- A base pin moves by itself once at least 3 climbers, and most of everyone who checked in, agree within 25 metres. It waits here when the spot is over 200 metres from our pin, or the pins are locked.
- A trip-report lead needs 2 parties for rappels and hazards, and 200 characters for a write-up.
- Agents take on at most 4 new problems a day. A database change always waits for the owner.
- Keys in the edits table: j and k move, a approves, r turns down, Esc closes.

## Reads and writes

**Tables read:** `profiles`, `contributions`, `contribution_fields`, `route_flags`, `review_ai_verdicts`, `routes`, `areas`, `user_reports`, `content_reports`, `safety_ai_suggestions`, `moderation_appeals`, `moderation_actions`, `account_standing`, `contribution_standing`, `route_field_confidence`, `route_base_pin_changes`, `gps_submissions`, `accessibility_reports`, `data_requests`, `app_feedback`, `climb_logs`, `review_worklist`, `app_errors`, `system_team`, `system_checks`, `system_incidents`.

**Lists read through functions:** `gps_submission_queue`, `accessibility_report_queue`, `data_request_queue`, `app_feedback_queue`, `app_rating_summary`, `admin_base_checkins`, `catalog_find_route`, `catalog_find_area`.

**Decisions:** `approve_field_contribution`, `reject_field_contribution`, `withdraw_approval`, `resolve_route_flag`, `resolve_wall_order`, `set_route_field_confidence`, `approve_new_route`, `approve_new_area`, `reject_new_route`, `resolve_area_placement`, `resolve_area_warning`, `review_gps_submission`, `resolve_base_pin_hold`, `moderate_content`, `set_account_standing`, `set_contribution_standing`, `set_reviewer`, `decide_appeal`, `resolve_worklist_item`, `file_worklist_item`, `approve_system_incident`, `take_back_system_fix`, `set_system_team_paused`.

**Written directly:** the status of `user_reports`, `content_reports`, `accessibility_reports`, `data_requests` and `app_feedback`. Fixing a flag adds a `contributions` row. Taking down a photo deletes its file from the storage bucket it is in.

**Outside services.** GitHub's public address (`api.github.com`) says whether the live site is current. Map pictures load for a trail. Pins open in Google Maps.

## What else changes

- An approved edit is on the climb's or area's page at once, and that detail is locked.
- Climbers are told in their notifications what was decided on what they sent.
- An approved climb or area appears in Climbs.
- An approved crag trail shows on every climb at that crag.
- Removed content disappears for everyone except its author, who can appeal.
- Counts refresh every 2 minutes, and the System map every minute.

## Limits and known gaps

- The edits table reads the 1,000 oldest held edits and says when there are more. It reads at most 200 flags and 200 wall orders, and does not say so.
- Proposals show 100 at most, claims and warnings 200, and closed safety reports 100. History shows 400.
- Trip-report leads come from the newest 1,000 public reports.
- *Moved it* on a wrong place claim only records the answer. The area must be moved separately.
- Contributor appeals are not counted on the start page.
- Looks wrong: an edit the AI has not read says "it runs nightly" (`review/ReviewDesk.jsx` line 604), while the top of the same page says every hour. The job is set to run hourly.
- Not confirmed: how many people hold the reviewer role.

## Where the code is

- `review.html`, `review/main.jsx`, `review/ReviewDesk.jsx`: the page, its tabs, the start page and the edits table.
- `review/DeskSections.jsx`: health strip, history, climbers, appeals, locks, worklist, base check-ins.
- `review/SafetySection.jsx`, `lib/safetyRules.js`: safety reports, saved replies, and what never goes to the AI.
- `review/ReportLeadsSection.jsx`, `lib/reportLeads.js`: facts from trip reports.
- `review/SystemMapSection.jsx`, `lib/system-health.mjs`: the System map.
- `lib/RouteProposals.jsx`: proposed climbs and areas, wrong place claims, area warnings.
- `lib/RouteQualityQueues.jsx`: contributor standing.
- `lib/GpsSubmissionQueue.jsx`: trails and tracks.
- `lib/AccessibilityReports.jsx`, `lib/DataRequests.jsx`, `lib/AppFeedback.jsx`: the three inboxes.
- `lib/editRemoves.js`: spots an edit that takes something away.
- `lib/frameGuard.js`: refuses to run inside another website.
- `lib/db-admin.js`, `lib/db-moderation.js`, `lib/db-social.js`: the reads and decisions.
