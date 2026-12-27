# GPS track checker

A GPS track is a recorded or hand-traced line of points showing where a route or walk-in goes. This part takes a track a climber sends, scores it, puts it in the owner's review queue and tries to email about it. It is three background functions: `validate-gps`, `notify-gps-admin` and `notify-gps-climber`.

## What it does

- `validate-gps` checks a submitted track, gives it a score from 0 to 100 and saves it as waiting for review.
- `notify-gps-admin` records a note about it and may email the owner (or, for a low score, the climber).
- `notify-gps-climber` sends the climber a receipt.

It never approves a track and never puts one on a route. Every submission is saved as "pending". Approval is an admin action in the app.

## Step by step

1. In the app a climber pastes points, uploads a `.gpx` file or traces a line on the map, then submits. A recorded track needs the date and a tick that they did it themselves. A traced line does not. Both need at least 10 points in the app.
2. The app calls `validate-gps` with the route, the points and optional name, device, date and notes.
3. The function checks the input: at most 20,000 points, each a valid latitude and longitude, route id at most 200 characters.
4. It takes the climber's email only from their signed-in session, never from what was typed.
5. It applies the rate limits below.
6. It reads where the route is (the route's own position, else its area's).
7. It scores the track.
8. It saves a row in `gps_submissions` and answers with the score, the problems found and a suggestion.
9. The app then calls `notify-gps-climber` (signed-in climbers only) and `notify-gps-admin`, sending only the submission id. Their failure does not affect the submission.

How the score is made:

- Starts at 50.
- Up to 30 more for having more than 5 points (2 each).
- 10 more if the length is between 2 and 20 miles.
- 10 more if the track spreads more than 0.05 degrees.
- If it never comes within 2 miles of the route, up to 30 is taken off.

Problems listed: fewer than 5 points; any point more than 0.5 degrees from the route; fewer than 3 different points; a jump over 10 miles; a length under 0.5 mile.

## States and edge cases

Limits:

| What | Limit |
|---|---|
| Submissions from one connection | 10 an hour, 30 a day |
| One route from one connection | 5 a week |
| One signed-in email | 10 a day |
| One route from everyone | 25 a week |
| Each notify function, per connection | 10 an hour |
| Name / notes kept | 80 / 1,000 characters |

- A guest may submit. No email is stored and no receipt is sent. The name defaults to "Anonymous".
- Over a limit, the answer is a sentence such as "Too many submissions from this connection. Try again later."
- Both notify functions refuse a submission older than 30 minutes.
- Each kind of notification is recorded at most once per submission; a repeat sends nothing.
- Answers by score: 90 or more, "Excellent track! Queued for review — it should clear quickly."; 70 to 89, "Good track! Will be reviewed within 24 hours."; under 70, "Track needs improvement. Please provide more waypoints or check coordinates."
- If the rate-limit records cannot be read or written, the call is refused.

Email:

- At 70 or more the owner is emailed; 90 or more is worded "ready to merge".
- Under 70 the climber is emailed what to fix, only if the caller is signed in as that address.
- No email goes out unless the mail service key and a sender address are set. The outcome is written on the notification row.
- Shared mail limits: 3 a day to one address, 20 an hour and 50 a day in all (settings can change them).

## Rules

- The climber's email is read only from a verified sign-in.
- Receipts go only to the caller's own address.
- Route names and scores in emails come from the database, not from the request. The climber's name is stripped to letters, spaces, dots, apostrophes and hyphens, at most 40 characters.
- `validate-gps` does not require sign-in; the limits above are its protection.

## Reads and writes

- `gps_submissions`: written by `validate-gps`; read by the other two.
- `gps_notifications`: written by the two notify functions.
- Climbs and areas: `routes` and `areas` for position and name.
- Sign-in accounts: to read the caller's email.
- `edge_rate_events`: the rate-limit records (app health and settings).
- Email sender: the outside mail service (Resend).

## What else changes

A waiting submission appears for the owner to review. When the owner approves or rejects it, the database function `review_gps_submission` sends an in-app notice to the account whose email matches. Approval writes the line onto the route or onto the crag's walk-in. On a crag, the app may also send a parking pin as an ordinary edit for review.

## Limits and known gaps

- The review queue is the record. An email that fails is logged and nothing retries it.
- The owner's address can receive at most 3 of these a day under the per-address limit.
- A low score is recorded as "rejected" on the notification, but the submission itself stays pending.
- Looks wrong: the admin email links to `/admin/gps-submissions/<id>`, which is a bare path that no page of the site answers (`supabase/functions/notify-gps-admin/index.ts`, the `review` line).
- Looks wrong: the screen answer says review "within 24 hours" (`supabase/functions/validate-gps/index.ts`) and the receipt says "usually within 24-48 hours" (`supabase/functions/notify-gps-climber/index.ts`).
- Not confirmed: whether the mail service key is set on the live project.

## Where the code is

- `supabase/functions/validate-gps/index.ts` – `validateGpsQuality()`.
- `supabase/functions/notify-gps-admin/index.ts`, `supabase/functions/notify-gps-climber/index.ts`.
- `supabase/functions/_shared/mailer.ts` – `sendEmail()`, `callerOwns()`.
- `supabase/functions/_shared/ratelimit.ts` – `allow()`.
- `lib/GpsSubmissionModal.jsx` – the form, `handleSubmit`.
- `SUPABASE_FUNCTIONS.sql` – `review_gps_submission`.
