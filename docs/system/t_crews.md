# Crews

A crew is a trip party: a few climbers planning one climb or one crag session. This part is twelve database tables: the crew itself, who is in it, which days they can make, rides, safety answers, and what people say about each other after the trip.

In this page the **organizer** is the climber who runs the crew. A **confirmed member** has accepted their spot.

## What it does

### `crews`

One row is one crew.

| Columns | What they mean |
|---|---|
| `id`, `created_at` | The crew and when it was made. |
| `created_by` | The organizer. |
| `route_id` or `area_id` | Exactly one: a climb, or an area. |
| `discipline` | Required for an area: `sport`, `trad`, `toprope`, `aid`, `bouldering`, `scrambling`, `hiking`, `alpine`, `mountaineering`, `ice`, `mixed`. |
| `dates`, `date_proposers` | Proposed days, and who proposed each. |
| `agreed_date`, `date_auto`, `date_forced` | The chosen day; whether the database picked it; whether it was forced. |
| `meet_time`, `meet_place`, `meet_lat`, `meet_lng` | The meet-up. The two numbers come together or not at all. |
| `float_plan` | An older safety stamp; filings now live in `crew_float_filings`. |
| `itinerary`, `itinerary_by` | A shared day plan (under 64 KB) and who shared it. |
| `cap` | Most places. Default 4; zero or less means no limit. |
| `open_note` | A line for would-be joiners, at most 280 characters. |
| `private` | Keeps the crew out of the open list. Default off. |
| `share_token`, `share_on` | The secret part of the share link, and whether it works. |
| `dismissed` | Takes the crew out of the open list. |
| `safety_rev` | A counter that moves when anyone's safety answers change, so screens refresh. |

### `crew_members`

One row per crew and climber. `status` is text, default `invited`; the code uses `invited`, `pending` (asked to join) and `confirmed`. Also `note`, `joined_at`, `confirmed_at`, `invited_by`, and gear: `gear_extras` (items added to the crew's list), `gear_claims` (items they bring), `gear_counts` and `gear_wanted` (numbers).

### `crew_day_acks`

`crew_id`, `user_id`, `date`, `rank`. One row means "I can make this day". `rank` is their order of choice, 1 first.

### `crew_departures`

Who came off a crew that had a chosen day: `crew_id`, `user_id`, `left_at`, `agreed_date`, `removed_by_other`. It is kept so the trip can still be reported on.

### `crew_email_invites`

An invite sent to an email address: `id`, `crew_id`, `email`, `invited_by`, `note`, `created_at`, `claimed_by`, `claimed_at`. One per crew and address.

### `crew_float_filings`

One member's "I filed a float plan": `crew_id`, `user_id`, `filed_at`, `return_by`, `updated_at`. The plan and contacts are not stored here.

### `crew_past_state`

One climber's filing of a past crew: `user_id`, `crew_id`, `state` (`archived` or `cleared`), `updated_at`.

### `crew_removal_votes`

One vote to remove someone: `crew_id`, `target_id`, `voter_id`, `created_at`. You cannot vote on yourself.

### `crew_rides`

`crew_id`, `user_id`, `mode` (`driving` or `need`), `seats` (1 to 8, drivers only), `from_area` (60 characters), `updated_at`.

### `crew_safety_answers`

One member's answers for one crew: `crew_id`, `user_id`, `risk_tolerance` (`conservative`, `moderate`, `aggressive`), `answers`, `ready_at`, `updated_at`.

### `crew_trip_reports`

One climber's report about a crewmate after a trip: `id`, `crew_id`, `trip_crew` (kept even if the crew goes), `reporter_id`, `about_id`, `trip_date`, `outcome` (`on_time`, `late`, `cancelled_early`, `cancelled_late`, `no_show`, `called_off`), times. "Called off" names nobody; every other outcome names someone else.

### `crew_trip_replies`

The answer to a report: `report_id`, `reply` (`was_there` or `note`), `note` (280 characters, required for `note`), and copies of the trip, date, reporter, subject and outcome so it survives an edit.

## Step by step

**Starting and joining**

1. A climber starts a crew at a climb or area. A trigger (an automatic database step) adds them as a confirmed member.
2. The organizer invites someone, who gets an alert. Or a climber asks to join a crew that is not private, and the organizer gets an alert.
3. The invitee accepts for themselves; the organizer accepts or declines requests.
4. Invite by email takes no spot. When that verified address signs up, or signs in, the invite becomes a member row that names the organizer as inviter, so they can accept it. If either has blocked the other, or the climber does not take the organizer's invites, it stays waiting (0700).

**Picking a day**

1. A member proposes a day, today or later, up to 10 days. Proposing also says they can make it.
2. Members tick and order days.
3. When every confirmed member has ticked a day, the database sets it. Among several, the best order of choice wins, then the earliest.

**Removing someone**

1. A confirmed member votes. The first vote is the proposal.
2. At more than half of the other confirmed members, the person is removed. A vote can be taken back.

**After the trip**

1. Reports open on the trip day and close 14 days later.
2. A report is shown to its subject after 7 days, or sooner once they have reported on its author.
3. They may answer within 30 days of seeing it.
4. Profiles count the worst outcome per trip. "I was there" removes that report from the count. A trip half or more of the reporters called off is left out.

**Handing over**: the organizer passes the crew to a confirmed, active member.

## States and edge cases

- A full crew: "This crew is full". Only confirmed members count. The last one in closes every unanswered invite, email invite and request (0703).
- Ten proposed days: "a crew can have at most 10 proposed days — take one back first".
- While reports are open and others were on the trip, the day cannot change and the crew cannot be disbanded.
- A block between the organizer and another climber cancels an invite or a request to join still waiting between them, whichever of them blocks (0705, 0706). Nobody is told, and unblocking does not bring it back. A confirmed member and an email invite nobody has claimed stay as they were.
- An organizer who has blocked a climber cannot invite them until they unblock them, and is told so (0706).
- Leaving removes your ride, float filing and votes. Items you added to the gear list move to the organizer.
- The open list shows the newest 200 crews, leaving out private, dismissed, already climbed, past and banned or suspended organizers' crews. Guests see no member list or note.
- A share link shows place, days, size and first names of members who show their name. It shows nothing if sharing is off, the crew is private or dismissed, or the date has passed.
- Gear items are 1 to 80 characters; a member may add 50 and bring 100; numbers go to 999.

## Rules

| Table | Read | Write |
|---|---|---|
| `crews` | Organizer, invited and confirmed members (not those only asking) | Create as yourself; change and delete: organizer |
| `crew_members` | Anyone with a row in the crew, including a pending request, and the organizer | Organizer invites; a climber asks to join a non-private crew; you change your own row; organizer changes rows. Delete yourself; organizer deletes unanswered ones. |
| `crew_day_acks` | Confirmed members, organizer | Your own, if confirmed |
| `crew_departures`, `crew_trip_reports`, `crew_trip_replies` | No client; only functions | Only functions |
| `crew_email_invites` | Inviter, confirmed members, the invited address | Organizer invites; inviter or organizer withdraws |
| `crew_float_filings` | Owner, confirmed members | Own, if confirmed |
| `crew_past_state` | Owner | Owner |
| `crew_removal_votes` | Confirmed members except the person voted on | Only the vote functions |
| `crew_rides` | Owner, confirmed members | Own, if confirmed |
| `crew_safety_answers` | Owner only | Own, if confirmed |

- Suspended or banned accounts cannot start, join, invite, tick days, add rides or filings, vote or report.
- Nobody can confirm another person's invite.
- Invites obey blocks and the climber's choice of who may invite them.
- Other members see safety answers only as counts, and only with answers from at least 2 others (`crew_alignment()`).

## Reads and writes

- All twelve tables, mostly through `lib/db-crews.js`; the invite lists through `lib/db-partners.js`.
- The `crew_listings` view (a saved query) for the open list.
- `user_notices` and `push_outbox` for alerts.
- The `resolve-map-link` background function for short map links.
- The `delete-account` function deletes email invites sent to the deleted address.

## What else changes

- Alerts: invite, join request, proposed day (once a day per crew), accepted, declined, removed, someone left, disbanded, and a reminder to an unanswered invitee (once a day).
- A crew has a chat (see Messages) which is deleted with it.
- Logs keep their history but lose the crew link.
- Deleting the organizer's account deletes their crews for everyone.
- Gear and rides changes are announced to open screens; other crew changes arrive live.

## Limits and known gaps

- Someone who has not accepted yet cannot read the crew's email invites, so "room for N more" on their crew card does not count spots those hold. The database still does.
- `route_id` has no link to the climbs table.
- An area that still has crews cannot be deleted, because that link has no delete rule.

## Where the code is

- `lib/db-crews.js`: `createCrew()`, `updateCrewRow()`, `addCrewMember()`, `updateCrewMemberStatus()`, `proposeCrewDay()`, `rankCrewDay()`, `voteRemoveCrewMember()`, `handOverCrew()`, `setMyCrewRide()`, `setMyFloatFiling()`, `saveCrewSafetyAnswers()`, `useCrewRecap()`
- `lib/db-partners.js`, `lib/CrewFinder.jsx`, `ClimbMatch.jsx`
- `SUPABASE_FUNCTIONS.sql`: `crew_settled_day()`, `crew_vote_remove()`, `submit_trip_report()`, `reliability_of_users()`, `crew_share_preview()`
- `supabase/migrations/0563_banned_and_suspended_leave_partner_search.sql`: the open list
