# Friends and vouches

These four database tables hold who is friends with whom, a short history of friend requests, and vouches: one climber's written word about another they have climbed with.

## What it does

**`connections`: one row per pair of climbers.**

| Column | Meaning |
|---|---|
| `requester`, `addressee` | who asked and who was asked. Never the same person. One row per pair, in either direction |
| `status` | `pending` (start), `accepted` or `declined` |
| `note` | the message sent with the request, up to 300 characters |
| `created_at`, `responded_at` | when asked and when answered |

**`connection_events`: the request history.** `requester`, `addressee`, `kind` (`requested`, `withdrawn` or `declined`) and `at`. It exists to enforce waiting times and limits.

**`vouches`: one row per voucher and receiver.**

| Column | Meaning |
|---|---|
| `from_id`, `to_id` | who vouches and who is vouched for. Never the same person |
| `reason` | what is said: words, ratings, skills, the climb named, "would climb again". Up to 8,000 characters |
| `log_id` | a climb of the voucher's that names the receiver, or |
| `trip_crew`, `trip_date` | a crew trip both were on. A vouch rests on one of the two, never both |
| `trip_route_id`, `trip_area_id` | where that trip was, filled by the database |
| `hidden_at` | set when the receiver hides it |
| `moderation` | `visible`, `held` or `removed` |
| `created_at`, `updated_at` | when written and last changed |

**`vouch_marks`: what a withdrawn vouch was.** `from_id`, `to_id`, `vouch_id`, `hidden_at`, `moderation`. If the same climber vouches again, the new vouch takes back the old id, hidden state and moderation state. So deleting and rewriting cannot undo a hide or a takedown.

## Step by step

**Friend request**
1. The climber taps add friend and may write a note. The app adds a `pending` row.
2. The database checks blocks, the other person's setting and the limits.
3. It logs `requested` and queues a phone alert.

**Answering**
1. Only the person asked can change `pending` to `accepted` or `declined`.
2. A decline is logged.

**Withdrawing or unfriending.** Either side may delete the row. The app's withdraw only deletes a request that is not yet accepted, and says "It's no longer a pending request" if nothing was removed.

**Giving a vouch**
1. The app asks `vouch_climbs_with()` for climbs you share, newest 50.
2. You write it and pick one.
3. The database checks it and saves it.

**Reading vouches.** A profile asks `vouches_about()`; your own list of given vouches asks `vouches_given()`. Neither reads the table directly.

## States and edge cases

- A vouch **counts and shows** only while: the climb behind it still counts, it is `visible`, the voucher's account is in good standing, and neither has blocked the other. A hidden one is left out too, except for the receiver and the voucher.
- A logged climb stops counting if it no longer names the receiver, was taken down, or the receiver said they were not there.
- A crew trip stops counting if a revealed report says one of the two did not come or cancelled (and they did not answer "was there"), or if the trip was reported called off and neither of the two is reported as having come.
- A vouch that lost its climb is told to its writer as needing a climb. The writer is never told it was hidden or about a block.
- A request left `pending` or `declined` for 90 days is cleared when either of the two sends a new one.
- After a decline or a withdrawal you must wait 21 days: "You asked this climber recently — you can ask again after" the date.
- At most 50 requests in 7 days.
- The app re-reads your friends every minute.

## Rules

| Table | Read | Add | Change | Delete |
|---|---|---|---|---|
| `connections` | the two people in it | the requester, as `pending` | the person asked, only while `pending` | either of the two |
| `connection_events` | nobody (database functions and the service key only) | by trigger | nobody | with the account |
| `vouches` | the writer and admins | the writer | the writer (only `reason`, `log_id`, `trip_crew`, `trip_date`) | the writer |
| `vouch_marks` | nobody (database functions and the service key only) | by trigger | by trigger | on the next vouch |

- A suspended or banned account cannot send or answer requests, or write or change vouches.
- A request cannot change who it is between, and its note cannot be edited.
- Refusals: "you cannot send this climber a friend request" (a block either way), "This climber isn't accepting friend requests.", "This climber only accepts friend requests from friends of their friends.", "you cannot vouch for this climber", "a vouch rests on a climb you logged with them", "a vouch rests on a crew trip you were both on, once its day has passed", "a vouch needs a climb you did together", "a vouch says at least one thing".
- Only the receiver hides or shows a vouch, through `set_vouch_hidden()`. A restricted account can hide but not un-hide.
- Guests see no vouches and no friends.

## Reads and writes

- `connections`: read by the Friends list and requests; written by send, answer, withdraw and remove.
- `connection_events`: written by a trigger, read by the request rules.
- `vouches`: written by give, edit and revoke; read through the two functions, by the partner counts and leaderboards, and by the report and moderation functions.
- `vouch_marks`: written and read by the vouch triggers only.
- Related functions: `people_you_may_know()` (up to 50 suggestions from friends of friends, shared crews and logged partners; the app asks for 12) and `mutual_connections()` (shared friends, up to 64 people per call, only where both sides allow it).

## What else changes

- A block deletes the connection between the two and silences vouches between them.
- Being friends lets you see each other's friends-only trip reports and send photos and videos in direct messages.
- The vouch count on a profile and partner card counts different writers.
- A report on a vouch can hide it; three reporters hide it automatically.
- A friend request can raise a phone alert, at most once in a while per sender.
- Deleting an account deletes its connections, history, vouches given and received, and marks. Deleting a logged climb empties `log_id`, so the vouch stops showing.

## Limits and known gaps

- A decline is quiet on screen, but the requester's row is readable by them, including its `declined` status.
- Accepting a request sends no phone alert: `push_on_connection()` only alerts on a new pending request.
- The rules that decide whether a vouch counts are not in `SUPABASE_FUNCTIONS.sql`; they are read from `supabase/migrations/0640_a_vouch_rests_on_a_climb.sql`. Not confirmed: that no later change outside that file altered them.

## Where the code is

- `lib/db-social.js`: `useMyConnections()`, `sendConnectionRequest()`, `respondToConnection()`, `withdrawConnectionRequest()`, `removeConnection()`, `useMutualConnections()`, `giveVouch()`, `updateVouch()`, `revokeVouch()`, `setVouchHidden()`
- `SUPABASE_FUNCTIONS.sql`: `guard_connection_request_rules()`, `log_connection_event()`, `vouch_rules()`, `vouch_keep_marks()`, `vouches_about()`, `vouches_given()`, `vouch_climbs_with()`
- `SUPABASE_SCHEMA.sql`
- `supabase/migrations/0640_a_vouch_rests_on_a_climb.sql`
