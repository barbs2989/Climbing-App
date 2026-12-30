# Friends and vouches

This is the code behind the links between climbers: friend requests, people you may know, mutual friends, blocks, restrictions and vouches. It also holds two smaller jobs: checking in at the base of a climb, and recording that a climber's email is verified. It is one file, `lib/db-social.js`.

## What it does

**Friends.**

- `useMyConnections(userId)`: every request and friendship you are part of, with the other person's name, picture, home area and any note. "In" means they asked you; "out" means you asked them. Read again every 60 seconds.
- `sendConnectionRequest(requesterId, addresseeId, note)`: asks to be friends. The note is trimmed and cut to 300 characters.
- `respondToConnection(rowId, accept)`: accepts or declines.
- `withdrawConnectionRequest(rowId)`: takes back a request that was not accepted.
- `removeConnection(rowId)`: ends a friendship or clears a request. Either person may do it.
- `usePeopleYouMayKnow(userId)`: up to 12 suggestions, kept for 5 minutes, with counts of mutual friends, crews together and climbs logged together.
- `useMutualConnections(userId, otherIds, firstIds)`: which friends you share with each climber. Asked in groups of 64, because the database answers nothing to a bigger group.

**Block and restrict.** A block cuts two climbers off. A restriction is quieter: it changes only what you see, and the other person is not told.

- `useMyBlocked()`, `blockUser()`, `unblockUser()`.
- `useMyRestricted()`, `restrictUser()`, `unrestrictUser()`.

**Vouches.** A vouch is one climber's word for another. It must rest on a climb the two did together.

- `useUserVouches(userId)`: vouches you gave, including whether one now needs a climb, is held, or was removed by the team.
- `useClimberVouches(climberId)`: vouches about one climber that you may read.
- `useVouchClimbsWith(climberId, enabled)`: the climbs you share, newest first, 50 at most.
- `useVouchableAmong(userIds, enabled)`: which of up to 200 climbers you could vouch for. Used for a list of Vouch buttons.
- `giveVouch()`, `updateVouch()`, `revokeVouch()`: write, change and take back your own.
- `setVouchHidden(vouchId, hidden)`: hides a vouch about you, or shows it again.

**Base check-ins.** Standing at the start of a climb, a climber can tell the app "I am here".

- `checkInAtRouteBase(routeId, fix)` and `withdrawBaseCheckin(userId, routeId)`.
- `useRouteBaseCheckins(routeId)`: the spots where people checked in, best supported first, with no names or times. Kept for 60 seconds.
- For the Review desk: `useHeldBasePins()` (500 at most, oldest first), `useBasePinMoves()` (newest 50), `useAdminBaseCheckins()` (200 climbs at most) and `resolveBasePinHold(id, apply)`.

**Email check mark.** `verifyMyEmail()` asks the database to record a verified email. `useVerificationRecords(userId)` reads your own records.

## Step by step

**A friend request.**

1. `sendConnectionRequest` adds a row to `connections`. The database sets it to pending.
2. The database refuses it if either has blocked the other, if the other climber does not take requests, or if a wait applies.
3. It clears any pending or declined request between the two that is over 90 days old.
4. A line goes in `connection_events`. A phone notification, "Sent you a friend request", is queued, at most once a day for the same person.
5. The other climber accepts or declines. Neither answer sends a phone notification from this table's trigger.

**A vouch.**

1. The sheet lists shared climbs from `vouch_climbs_with`: your own log that names them, or a crew trip you were both on once its day has passed.
2. `giveVouch` inserts the row with that climb. Only one vouch from you to the same climber is allowed.
3. The database checks the climb, the blocks, your account and the words.
4. The code then reads `vouches_given` to see if the vouch is held or removed. A withdrawn vouch that is posted again keeps the state it had.
5. All vouch lists and counts refresh.

**A base check-in.**

1. The phone sends its position, its accuracy, how many readings agreed, and when.
2. The database function `check_in_at_route_base` decides. A "no" comes back as an answer with a reason, not as an error.
3. When accepted, one row per climber and climb is kept in `route_base_checkins`. Checking in again replaces it.
4. Check-ins within 25 metres of each other form a spot. The top spot is confirmed when at least 3 climbers are in it and they are more than half of everyone who checked in there.
5. A confirmed spot adds or moves the route's Base pin. If it is more than 200 metres from the pin, or the pins are locked and it differs from the pin, it is held for the owner.

**Deciding a held pin.** An admin applies it or keeps the old pin. Before moving anything the database checks that the spot is still confirmed and within 25 metres of where the hold says. If not, it says to reload the desk.

## States and edge cases

- **Failed or empty.** Reads throw when they fail. No friends, blocks or vouches is an empty list. For shared climbs and Vouch buttons, no answer yet is "unknown", which must not be read as "none".
- **Guest.** The personal reads need a signed-in id. Vouch functions answer signed-in climbers only. A guest can read base spots.
- **Second tap.** Blocking or restricting twice is treated as done. A second vouch says "you've already vouched for them."
- **Mutual friends.** The old answer stays up while a longer list loads, but only for the same account.
- **Check-in distance.** Within 500 metres of a crag, 5,000 of a peak (four times that when the place's position is marked approximate), or 600 of a recorded start. Within 300 metres of a trailhead is refused, unless the climb's own position is within 600 metres of that trailhead.
- **Check-in quality.** Accuracy must be 50 metres or better. A reading may be up to 7 days old, so one made without signal can be sent later. A jump from your last climb faster than 70 metres a second is refused. 40 a day is the most.
- **Vouch limits.** 8,000 characters. Lists stop at 500.

## Rules

- Only the two people on a `connections` row can read it. Only the one asked can answer, and only while it is pending. The note cannot be edited.
- After a decline or a withdrawal the same person waits 21 days: "You asked this climber recently — you can ask again after …". 50 requests in 7 days is the limit: "You’ve sent a lot of friend requests this week — try again in a few days."
- A climber can choose who may ask: "This climber isn’t accepting friend requests." or "This climber only accepts friend requests from friends of their friends."
- Taking back a request that was answered: "It’s no longer a pending request — they may already have answered it."
- A block between the two gives "you cannot send this climber a friend request" and "you cannot vouch for this climber". The wording does not say who blocked whom.
- Blocks and restrictions are readable only by the person who made them.
- Mutual friends respect each climber's mutual friends switch and leave out people who blocked you. Suggestions leave out blocks both ways, suspended accounts, and anyone who takes no requests.
- A vouch must say at least one thing. The voucher is never told that it was hidden.
- A vouch stops showing when its climb no longer counts, a block exists, the team took it down, or the voucher's account is not in good standing.
- A climber can read only their own check-in rows. Deciding a held pin is for an admin.
- The email check mark needs a code or link opened in the last 30 minutes.

## Reads and writes

| Table | Use |
|---|---|
| `connections` | Requests and friendships |
| `profiles` | Names and pictures of the other climbers |
| `blocked_users`, `restricted_users` | Your blocks and restrictions |
| `vouches` | Give, edit and withdraw (lists come from functions) |
| `route_base_checkins` | Withdraw your own check-in |
| `route_base_pin_changes` | The desk's held pins and pin moves |
| `verification_records` | Your verification records |

Database functions called: `check_in_at_route_base`, `route_base_spots`, `admin_base_checkins`, `resolve_base_pin_hold`, `people_you_may_know`, `mutual_connections`, `vouches_given`, `vouches_about`, `vouch_climbs_with`, `vouchable_among`, `set_vouch_hidden`, `verify_my_email`. Through them the part also reads `climb_logs`, `crews`, `crew_members`, `crew_departures`, `crew_trip_reports`, `routes` and `areas`. Database triggers write `connection_events` and `vouch_marks`. No file store, background function or outside service is called directly.

## What else changes

- Blocking deletes any friendship or request between the two, cancels a crew invite or a request to join still waiting between them (0705, 0706), and silences vouches between them. The crew lists on screen are read again.
- Vouch changes refresh the counts on partner cards.
- A check-in can change `routes.waypoints`, so the route page's map moves too. Each pin that is placed, moved or held is written to `route_base_pin_changes`.
- What a restricted climber does sends you no phone notification.
- A verified email refreshes the ✓ seen by others.

## Limits and known gaps

- Friends, blocks and restrictions are read in one go, with no second page.
- `removeConnection()` and `unblockUser()` do not check that a row was really removed. If the row had already gone they still report success.

## Where the code is

- `lib/db-social.js`: everything above. Screens import it through `lib/db.js`.
- `lib/baseCheckin.js`: collects the phone's readings and holds the words for each check-in refusal. `src/components/BaseCheckinPanel.tsx` is the panel.
- `src/components/FriendsSheet.tsx`, `src/components/BlockedClimbersSheet.tsx` and `ClimbMatch.jsx` are among the callers.
- `supabase/migrations/0640_a_vouch_rests_on_a_climb.sql`: the private rules for when a vouch counts, which `SUPABASE_FUNCTIONS.sql` does not list.
