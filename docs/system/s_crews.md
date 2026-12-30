# Crews: Mine

A crew is a climbing party around one place: a climb, or an area for a crag session. This screen holds your crews and walks each one from "who is coming" to "we climbed it". It also holds the Requests page, your Friends page, float plans, past crews and the "How did it go?" sheet.

## What it does

**The top.** A two-way switch, *Mine · Find* (`CrewsViewSwitch`). If anything waits on you, a line under it says "3 requests are waiting on you", with how many are new, and "Review ›" opens Requests.

**Your crew cards** (`CrewCard`). With two or more crews they are numbered, and you get "Your crews (n)", an *All crews* page with a search box, and a Sort menu: Default order, Soonest day, Ready first, Name (A to Z). Each card shows the place, a "Private" tag if it applies, who is in ("2 of 3 in · room for 1 more"), the agreed day or how many days are proposed, and seven steps: Crew, Day, Meet, Ready, Climb, Log, Vouch. Below is the *Next step*, with one button for it. Six rows open a sheet each:

- **Crew.** Size limit ("Set a limit", then − and +), requests to join, the members, invites, and Crew settings. Tapping a member's tag offers "Send reminder", "Withdraw invite", "Make organizer" or "Propose removal". Invites go to friends (tick several, "Select all", a note up to 300 characters), to anyone found by name, or to an email address. Settings hold the note for climbers browsing, Listed or Private, the share link On or Off, and "Leave crew" or "Remove crew".
- **Day.** Each proposed day with who can make it, "I can make it", your order of preference (1st choice, Backup, 2nd backup…), "Add to calendar", a calendar to propose days, and "Typical week", where your own row can be tapped to set your usual free mornings and afternoons.
- **Meet-up.** A suggested trailhead when the climb has one, a spot, a time (every half hour), and an optional map pin. The pin takes a Google or Apple Maps link, coordinates, or a tap on the map. Only the organizer edits it; others see it with "Suggest a change in crew chat".
- **Ready up.** The checklist, the crew's risk line, and on backcountry trips the safety plan.
- **Gear & rides.** A shared list: add an item and how many are wanted, tap "I'll bring it", or mark who brings what. Below it, "I'm driving" with 1 to 8 seats, or "I need a ride", and a town.
- **Itinerary & float plan.** Build a day-by-day plan, import your own or one made for the climb, edit, change or remove it. "Set float plan" opens your own float plan for the trip.

**Crew chat** is a button at the bottom of the card. **Past crews** open as their own page, with search, sort (Most recent, Oldest first, Place), filters (All, Climbed, Not logged, Archived), and on each crew: log or view the climb, vouch, "Climb with them again", "Crew chat", "Stay in touch", Archive and Clear. **Float plans** sit at the bottom of the screen.

**Create a crew** (`CreateCrewSheet`) asks "Who can join?" ("Just people I invite" or "Let others ask to join") and then for a saved climb, any climb by name, or an area. An area leads to `StartCrewSheet`: what you are climbing, an optional day, a size from 2 to 12, a line up to 200 characters, and Listed or Private.

**Requests** (`CrewRequestsView`) lists, in order: climbs to confirm, tags you have answered, crew invites, people asking to join your crews, friend requests, group invites and requests, event invites, and "Waiting on others", where you can withdraw what you sent.

**Friends** (`CrewFriendsView`) shows five friends, then "See all"; "Find more friends"; people you have climbed with; up to eight "People you may know"; and your friends' recent climbs.

## Step by step

**How a day is agreed**

1. Any confirmed member proposes days on the calendar. Proposing a day also says you can make it.
2. Each person taps "I can make it" on the days that work.
3. A day is agreed when every confirmed member, you included, has said yes to that same day. That is `datesAgreed()`.
4. If several days work for everyone, `agreedDate()` takes the one the organizer chose; otherwise the day with the best total of everyone's order of preference, and the earlier day on a tie. The card asks the organizer to pick the final one.
5. The database works out the same day itself and stores it on the crew.
6. The organizer can also tap "Lock this day anyway". The card then says "locked by the organizer (not everyone's confirmed yet)".

**How a crew becomes Ready** (`crewStage()`). Every line of the checklist must be done: Everyone in (at least one other person, and nobody still unanswered); Day agreed (or locked); Meet place and time set; Said hi in crew chat; and on a backcountry climb, everyone has marked the safety check. When the last one is done while the app is open, a "Crew ready" pop-up shows for 8 seconds.

**Removing someone is a vote**

1. A confirmed member taps "Propose removal" on another confirmed member. This needs at least three people in; with two it says to use Leave crew.
2. Everyone sees "Removal proposed · 1 of 2 agree" and an Agree button. You can take your vote back.
3. They are removed when more than half of the other confirmed members agree. With 3 in, both others must; with 4, two of three.
4. The organizer cannot be voted out. Someone who has not answered cannot be voted on; the organizer withdraws the invite instead.

**Accepting an invite.** Tap "✓ Accept" on Requests. Your row on the crew becomes confirmed. Declining removes the row and tells the organizer "They declined your invite, so their spot is open again."

**How did it go?** From the trip's day to 14 days after, each person who was on it can mark each crewmate On time, Late, Cancelled with notice, Cancelled last minute or Didn't show, or say "We called it off, or didn't go", which marks nobody. The other person sees it once they have reported too, or after 7 days. They can answer "I was there", and the report stops counting, or add a note up to 280 characters (`TripReplySheet`).

## States and edge cases

- **Loading:** "Loading your crews…" and, per card, "Loading this crew…".
- **Could not load:** "Couldn't load your crews. Check your connection and try again." If only the climb failed: "Couldn't load this crew's climb" with Try again.
- **Empty:** "You have no crews yet." with "Join a crew" and "Find partners". With past crews only, it says no trip is coming up.
- **The place is gone:** "This crew's climb is no longer available" (or area) with "Remove this crew".
- **Guest:** a crew is kept on this device only: "Crew saved on this device — sign in to keep it".
- **Full:** "The crew is full — raise its size to invite more." Only people who said yes take a spot; invites may outnumber the spots, and the rest close when the crew fills. The largest crew is 12. A new crew starts at 4, or 6 for hiking, scrambling and bouldering.
- **Reminders:** one a day per person: "Already reminded today — … has it in Notifications".
- **Passed days** say "This day has passed" and cannot be picked.
- **Day locked by the trip:** once the day comes, it stays until reports close 14 days later.
- **Moving to Past crews:** when you log the climb, when you remove it, 3 days after an agreed day, or 14 days after the last proposed day if none was agreed.
- **Map link not readable:** "Couldn't read a location from that…"; a failed short link asks you to try again or paste coordinates.
- **Removed gear** can be undone for 8 seconds, a deleted float plan for 8 seconds, a cleared crew for 6 seconds.
- **Lists on Requests** show 5 of each (4 under "Waiting on others"), then more on request. Sent friend requests older than 90 days are left out.
- **A failed read on Requests** is named: "Couldn't load your crew invites… do not read this as none waiting."

## Rules

- Only the organizer invites, sets the meet-up, picks the final day, sets the size, hands the crew over and disbands it. Any confirmed member can propose days, share an itinerary, add gear and send a reminder. You can take back days you proposed; the organizer can take back any.
- Only you can say you are in: "Only the climber themselves can accept a crew invite".
- If the organizer leaves, the crew is disbanded for everyone; the confirmation suggests "Make organizer" first.
- A crew whose trip can still be reported on cannot be disbanded: "This crew can be reported on until …".
- Someone who takes invites only from friends, from nobody, or who has blocked you, cannot be invited. Nor can someone you blocked, until you unblock them.
- A private crew is never listed and has no working share link. A listed crew's share link stops working after the climb date.
- Safety answers are private. The crew sees counts only, and in a crew of two not even counts. Counts need at least two other people's answers.
- Rides ask for "a town or area, not your address", and only confirmed members see them.
- Email invites show to the organizer until that person signs up.

## Reads and writes

- `crews`: the crew, its days, meet-up, size, note, share and private switches. `crew_members`: who is on it, invited or asking, and gear.
- `crew_day_acks`: who can make which day, and their order. `crew_removal_votes`: removal votes.
- `crew_email_invites`: invites by email. `crew_rides`: rides. `crew_float_filings`: that you filed a float plan (the plan itself is kept on your device).
- `crew_safety_answers`: your own answers; the crew's counts come from the function `crew_alignment`.
- `crew_past_state`: archived or cleared, for you alone. `crew_departures`: who left and when.
- `crew_trip_reports` and `crew_trip_replies`: how the trip went.
- `crews_messages` and `crew_reads`: whether the crew has talked, and unread counts.
- `profiles`, `connections`, `blocked_users`, `restricted_users`, `vouches`: names, friends, blocks and vouches.
- `climb_logs`, `climb_log_confirmations`, `kudos`: logged climbs, tags to confirm, and the friends' feed.
- `group_members`, `group_event_invites`, `group_event_rsvps`: the group rows on Requests.
- `routes`, `areas`, `objectives`, `user_lists`, `user_itineraries`: the climb, its area, your saved climbs and plans.
- `user_notices`: the messages below.
- Background function `resolve-map-link`: opens a short map link. Outside services: Google Maps and Apple Maps, as links only.
- Database functions include `crew_propose_day`, `crew_unpropose_day`, `crew_rank_day`, `crew_vote_remove`, `crew_unvote_remove`, `crew_hand_over`, `crew_remind_invitee`, `crew_recap`, `submit_trip_report`, `reply_to_trip_report`, `share_crew_itinerary`, `crew_ready_ids` and the gear functions.

## What else changes

- **Phone alerts:** an invite, a request to join, a newly proposed day and a reminder.
- **Notifications in the bell:** accepted, not accepted, invite declined, a member left ("Check your party size, gear and rides."), removed ("Most of the crew agreed to the change."), crew disbanded.
- Leaving hands the gear you listed to the organizer and drops your ride and float plan filing.
- Handing over or nudging also posts a line in the crew chat.
- A listed crew with room appears in Crews: Find. Your next agreed trip shows on Home.
- Trip reports feed the count on a climber's profile, like "Showed up for 9 of 10 crew trips".
- An open crew hears changes from others live.

## Limits and known gaps

- A float plan alerts nobody. The screen says "ClimbMatch can't alert anyone for you."
- An email invite sends no email: the app copies text for you to paste.
- A nudge to a confirmed member is only a message in the crew chat, not a reminder of its own.
- A group invite from here needs the group's own rules to be accepted first; that is on the Groups page.
- Leaving a crew shows "You left the crew" before the save finishes. If the save fails, the crew comes back with an error.

## Where the code is

- The screen: `src/components/CrewListView.tsx`, `src/components/CrewsViewSwitch.tsx`, `lib/CrewCard.jsx`, `lib/CrewStepSheet.jsx`, `src/components/CrewReadyMoment.tsx`.
- Crew sheet: `lib/CrewFriendsPicker.jsx`, `src/components/CrewInviteModal.tsx`, `lib/partySize.js`.
- Day sheet: `src/components/MiniCalendar.tsx`, `src/components/DayMarks.tsx`, `src/components/DayTally.tsx`, `lib/nameMarks.js`.
- Meet-up, gear, rides: `lib/meetPin.js`, `lib/CrewGearList.jsx`, `src/components/CrewRides.tsx`.
- Starting one: `src/components/CreateCrewSheet.tsx`, `lib/StartCrewSheet.jsx`, `src/components/ClimbNameSearch.tsx`, `src/components/AreaPlacePicker.tsx`, `src/components/GroupCrewPicker.tsx`.
- Safety and float plans: `src/components/CrewSafetyScreen.tsx`, `lib/SafetyTab.jsx`, `lib/FloatPlans.jsx`.
- After the trip: `src/components/TripRecapSheet.tsx`, `src/components/TripReplySheet.tsx`, `src/components/PastDateTile.tsx`, `src/components/PastMonthHead.tsx`.
- Other pages: `src/components/CrewRequestsView.tsx`, `src/components/CrewFriendsView.tsx`.
- Rules: `ClimbMatchCore.jsx` (`datesAgreed()`, `agreedDate()`, `rankAgreedDays()`, `crewStage()`, `isArchivedCrew()`, `crewMax()`); starting one in `lib/useStartCrew.js` (`formCrew()`); who is in it in `lib/useCrewMembers.js` (`crewRemoveMember()`, `leaveCrew()`); database calls in `lib/db-crews.js`.
