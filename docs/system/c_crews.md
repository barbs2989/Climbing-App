# Crews and objectives

This code holds everything about a climber's plans: the climbs they want to do (objectives), the days they aim for, the places they saved, and their crews. A **crew** is a small party around one climb or one area, with members, proposed days, a meet-up, gear, rides, safety answers and a "who showed up" record after the trip.

## What it does

All of it is in `lib/db-crews.js`. A "use…" function reads and keeps a screen up to date; the others write once when a button is tapped.

**Objectives and saved places**

- `useMyObjectives(userId)`: the ids of the climbs I saved. `useMyObjectiveSavedAt(userId)`: when I saved each, read separately so a failure costs only the dates.
- `useObjectivesOfUser(userId)`: another climber's objectives, for their profile.
- `useMyDoneObjectives(userId)`: my objectives I have since climbed. `reviveObjective()` is the *Still want it* button.
- `useObjectiveCounts(routeIds)`: how many climbers want each climb. Numbers only. 500 climbs at most.
- `saveObjective()` and `removeObjective()`.
- `useMyTargetDays(userId)` and `setTargetDayRow()`: the day I am aiming at for an objective.
- `useMySavedAreas(userId)`, `saveAreaRow()`, `removeAreaRow()`: saved areas and peaks.

**Reading crews**

- `useMyCrews(userId)`: every crew I organize or am in, or am invited to, with members, day answers, float plan filings, votes and my own filing of past crews. This one is live: a crewmate's change arrives without a reload.
- `useCrewListings()`: open crews anyone can browse, the newest 200.
- `useCrewSharePreview(token)`: what somebody sees from a crew's share link, signed in or not.
- `useCrewRides(crewId)`: who is driving and who needs a ride.
- `useCrewEmailInvites(crewId)`: invites waiting for people with no account yet.

**Running a crew**

- `createCrew()`, `updateCrewRow()`, `deleteCrewRow()` (disband), `handOverCrew()` (give it to another member).
- `addCrewMember()` (invite, or ask to join), `updateCrewMemberStatus()` (accept), `removeCrewMember()` (leave or decline), `withdrawCrewJoinRequest()`, `withdrawCrewInvite()`, `remindCrewInvitee()`.
- `inviteToCrewByEmail()`, `deleteCrewEmailInvite()`, `claimMyCrewEmailInvites()`.
- `voteRemoveCrewMember()` and `unvoteRemoveCrewMember()`.
- `proposeCrewDay()`, `unproposeCrewDay()`, `rankCrewDay()`, `ackCrewDay()` (*I can make it*), `unackCrewDay()`.
- `addCrewGearItem()`, `assignCrewGear()`, `setCrewGearCount()`, `setCrewGearWanted()`, `removeCrewGearItem()`, `useCrewGearSync()`, `pingCrewGear()`.
- `setMyCrewRide()`, `setMyFloatFiling()`, `shareCrewItinerary()`, `setPastCrewState()` (archive or clear a past crew), `resolveMapLink()` (open a short maps link).

**Safety answers**

- `useMyCrewSafetyAnswers()`, `saveCrewSafetyAnswers()`, `markCrewSafetyReady()`: my questionnaire for one crew.
- `useCrewAlignment(crewId)`: counts for the whole crew. `useCrewReadyIds(crewIds)`: who marked themselves ready.

**After the trip, and facts on partner cards**

- `useCrewRecap()`, `useMyTripRecaps()`, `submitTripReport()`, `useTripReportsAboutMe()`, `replyToTripReport()`.
- `useVerifiedUsers()` (verified email), `usePartnerSignals()` (level, climbing since), `usePartnerCounts()` (climbs and vouches), `useReliabilityOf()` (trips, on time, late, cancelled, no show), `usePartnerGenders()`, `usePartnerClimbGrades()` (ice, mixed, aid grades), `usePartnerFreeUntil()` (free this weekend). Each answers for every card on screen in one question.

## Step by step

**Starting a crew.**
1. `createCrew()` checks there is exactly one place: a climb, or an area plus a kind of climbing.
2. One `crews` row is saved. The size is 4 unless another was chosen. The note is cut at 280 characters.
3. The database adds the organizer as a confirmed member.
4. The lists of crews are read again.

**Inviting somebody.**
1. `addCrewMember()` adds a `crew_members` row marked `invited`. A second tap on the same person changes nothing.
2. The database refuses it if the crew is full, if either has blocked the other, or if they do not take invites from them.
3. Their phone gets "Invited you to the … crew".
4. They accept (`confirmed`) or decline (the row is deleted). A decline tells the organizer. When the crew fills first, the invite is closed and they are told.

**Settling the day.**
1. A member proposes a day. The database records who proposed it, says they can make it, and sends the crew one phone alert at most per day.
2. Others tap *I can make it*, and may put the days in order (1 is first choice).
3. When every confirmed member can make a day, the database sets it as the agreed day. If several work, the crew's order decides, then the earliest.
4. If answers change, the day is worked out again, unless it was set by force or has already come.

**Voting somebody out.**
1. A confirmed member votes. The first vote is the proposal.
2. At more than half of the other confirmed members, the person is removed at once and told "Most of the crew agreed to the change."

**After the trip.**
1. From the agreed day to 14 days later, each climber on the trip can mark each crewmate: on time, late, cancelled early, cancelled late, or no show. Or say the crew called it off, which names nobody.
2. A report is shown to the person it is about once they file their own, or after 7 days.
3. They can answer that they were there (the report then stops counting) or add a note of up to 280 characters.

## States and edge cases

- **Failed reads** are always errors. Facts for partner cards stay "not known" while loading or after a failure, never 0, "unverified" or "none".
- **Nothing there** is an empty list, except: a dead share link answers nothing at all (sharing off, crew private or dismissed, or its last day more than a day ago).
- **My crews** counts as fresh for 15 seconds, is read again when the app comes back to the front, and refreshes 0.3 seconds after a live change. A crew I just joined sorts first.
- **Saving the same thing twice** (an objective, an area, a day, a member) is treated as already done.
- **Target day** has an optional time limit. A day for a climb that is no longer an objective is refused by the database.
- **Still want it** and withdrawing an email invite change on screen at once and go back if the server refuses.
- **Who showed up** is asked again each new local day, for trips of the last 14 days, 50 at most.
- **Safety counts** stay at 0 until at least 2 other members have answered. A blocked climber's answers are left out.
- **Card facts** are read for 200 people at most (500 for verified email).
- **With no database** the write functions do nothing, except the trip report ones, which say "not connected".

## Rules

**Who may do what**

- Only the organizer changes or disbands a crew: "That didn’t save — only the crew organizer can change this." and "That didn’t save — only the crew’s organizer can disband it."
- Reading a crew needs an organizer, invited or confirmed member. Somebody who only asked to join sees none of it.
- Any confirmed member can propose a day, order days, share a plan and vote.
- Only the climber can accept their own invite. The organizer accepts a request to join.
- Nobody can ask to join a private crew.
- Someone who has not said they are in cannot be voted out: "they haven't said they're in yet — withdraw the invite instead". The organizer cannot be voted out.
- A suspended or banned account cannot start or change a crew, invite, save an objective, add a ride or vote: "This account cannot post right now." It can still save areas, target days and its own past-crew filing.

**Limits**

- A full crew refuses: "This crew is full". Only confirmed members take a spot, so an organizer may invite more climbers than there are spots. When the last spot goes, every unanswered invite, email invite and request to join is closed and each climber is told. A size of 0 means no limit.
- 10 proposed days: "a crew can have at most 10 proposed days — take one back first".
- Gear: an item is 1 to 80 characters, a count 0 to 999, 50 items added per person, 100 carried per person. Each refusal is turned into a plain sentence, such as "That item isn’t on the crew’s list."
- A ride: 1 to 8 seats, a rough area of up to 60 characters.
- The day cannot be moved, and the crew cannot be disbanded, while its trip can still be reported on.

**Privacy**

- Objectives and target days are readable only by their owner. Another climber sees a list only if its owner can be found in partner search or is a friend, and has not blocked them.
- Safety answers are readable only by the person who gave them. The crew sees counts.
- A float plan filing holds only the day it was filed and the return day, never the plan or a contact.
- A share link shows the place, days, size and first names of members who show their name.
- Browsing signed out, an open crew shows no member ids and no note.
- An email invite is only claimed by an account whose email is confirmed.

## Reads and writes

- `objectives`, `objective_target_days`, `saved_areas`: read and written, my own rows only.
- `crews`, `crew_members`, `crew_day_acks`: read and written.
- `crew_past_state`, `crew_float_filings`, `crew_rides`, `crew_email_invites`, `crew_safety_answers`: read and written.
- `crew_removal_votes`: read here, written by the vote functions.
- `crew_listings`: a view (a saved question) over `crews`. It leaves out private and dismissed crews, crews that have logged their climb, crews whose day has passed, and crews of a suspended organizer.
- `crew_trip_reports` and `crew_trip_replies`: only through database functions.
- `profiles`: gender, ice and aid grades, and free-this-weekend, for partner cards.
- Through functions: `verification_records` (verified email), `climb_logs` (climbs done, counts), `blocked_users`, `routes` and `areas` (the place name).
- The `resolve-map-link` background function: follows a Google or Apple Maps short link to the full one. Signed-in climbers only, 40 an hour each.
- Live channels: `useMyCrews` listens to `crews`, `crew_members`, `crew_day_acks` and `crew_removal_votes`. Each open crew card also joins a small channel named for the crew, used for gear and rides.

Database functions called: `objectives_of_user`, `my_done_objectives`, `revive_objective`, `objective_counts`, `crew_alignment`, `crew_ready_ids`, `verified_user_ids`, `partner_signals`, `partner_counts`, `reliability_of_users`, `crew_recap`, `my_trip_recaps`, `my_trip_reports_about_me`, `submit_trip_report`, `withdraw_trip_report`, `reply_to_trip_report`, `crew_remind_invitee`, `crew_share_preview`, `crew_propose_day`, `crew_unpropose_day`, `crew_rank_day`, `crew_hand_over`, `share_crew_itinerary`, `claim_my_crew_email_invites`, `crew_vote_remove`, `crew_unvote_remove`, and the five gear functions `add_crew_gear_item`, `assign_crew_gear`, `set_crew_gear_count`, `set_crew_gear_wanted`, `remove_crew_gear_item`.

## What else changes

- **Notices and phone alerts**, sent by the database: an invite, a request to join, an answer to either, somebody leaving, somebody voted out, a disbanded crew, a proposed day, a reminder (once a day per crew and person).
- **When somebody leaves**: their ride, float filing and votes are removed. Gear they added to the list moves to the organizer; what they were bringing goes with them. A place is kept so they can still be reported on if the day had begun.
- **Handing over** also moves the old organizer's invites to the new one.
- **Saving safety answers** raises a counter on the crew, which tells crewmates' screens to ask for the counts again.
- **Logging a climb** after saving it marks the objective done. It stays in the list but no longer counts for matching, counts or alerts.
- **Removing an objective** removes its target day.
- Every write tells the screens that show the same thing to read again.

## Limits and known gaps

- `useCrewListings` shows only the newest 200 open crews, with nothing on the list saying so.
- `usePartnerSignals`, `useVerifiedUsers`, `usePartnerGenders` and `usePartnerClimbGrades` send every id they are given; the database cuts the first two at 200 and 500.
- Looks wrong: `useObjectiveCounts` asks about the first 500 climbs only and leaves the others out of its answer, so a caller cannot tell "not asked" from "nobody" (`lib/db-crews.js` line 399). The same applies past 200 climbers in `usePartnerFreeUntil` (line 346).
- `resolveMapLink()` loses the reason the background function gives, such as too many links in an hour. The crew card then says "Couldn’t open that link just now."
- `shareCrewItinerary()` does not ask the crew lists to refresh; the live channel on `crews` does it.
- Level, climb and vouch counts, reliability, verified email and another climber's objectives are answered only to signed-in climbers.

## Where the code is

- `lib/db-crews.js`: every function named above.
- `lib/live.js`: `useLiveQuery()`, the live updates.
- `lib/queryClientRef.js`: `invalidateKeys()` and `patchQueries()`, which refresh or change what screens hold.
- `lib/profileCols.js`: which profile columns another climber may read.
- `lib/targetDayWrites.js`: `targetClock()`, so a late read never overwrites a newer target day.
- `lib/save.js`: `saveChange()`, which most buttons use to send, undo and explain a failure.
- `lib/CrewCard.jsx` and `lib/CrewFinder.jsx`: the main screens that use it.
- `supabase/functions/resolve-map-link/index.ts`: the map link reader.
