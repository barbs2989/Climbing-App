# GPS tracks

A GPS track is a line of points on the ground: either recorded by a phone or watch, or traced on the map with a finger. This part is the two database tables that hold tracks climbers send in and the emails about them. A track waits here until the owner approves it or turns it down.

## What it does

### `gps_submissions`

One row is one track one person sent for one climb.

| Column | What it means |
|---|---|
| `id` | The row's own id, made automatically. |
| `route_id` | The climb it was sent for. Required. |
| `gpx_data` | The line itself: a list of latitude and longitude pairs. Required. |
| `climber_email` | The sender's sign-in address, taken from their signed-in session. Empty for a guest. This is what ties a row to an account. |
| `climber_name` | The name they typed. At most 80 characters. "Anonymous" if blank. |
| `device_type` | What recorded it, at most 80 characters. "Traced on the map" marks a drawn line. |
| `climb_date` | The day they walked or climbed it. Empty for a traced line. |
| `notes` | What they wrote, at most 1000 characters. |
| `quality_score` | 0 to 100, worked out by the server. Database default 0. |
| `issues` | The list of problems the checker found. |
| `status` | Text, default `pending`. The code writes `pending`, `approved` and `rejected`. The table has no check limiting the values. |
| `approved_at`, `approved_by` | When it was approved, and the email of the admin who did it. |
| `admin_notes` | The admin's note, at most 2000 characters. A rejection with no note stores "Rejected by admin". |
| `area_id` | Filled only when the line was approved as a whole crag's walk in. |
| `replaced_gpx` | The line that was there before approval, kept here. |
| `submitted_at`, `created_at`, `updated_at` | Times. All default to now. |

### `gps_notifications`

One row is one notice about one submission. It is the record that the notice happened, whether or not an email went out.

| Column | What it means |
|---|---|
| `id` | The row's own id. |
| `submission_id` | Which track. Required. |
| `type` | One of `climber_thank_you`, `climber_needs_improvement`, `admin_auto_approved`, `admin_needs_review`. |
| `status` | One of `sent` (the default), `pending_review`, `action_needed`, `rejected`, `auto_approved`, `needs_improvement`. |
| `recipient_email`, `recipient_name` | Who it was for. |
| `route_name`, `quality_score` | Copied from the track when the notice was made. |
| `climber_name`, `climber_email` | The sender, on notices to the owner. |
| `feedback` | What the climber is told to fix on a low score. |
| `action_url` | A review address, `/admin/gps-submissions/` plus the id. |
| `email_sent` | Whether the mail provider accepted the email. Default false. |
| `email_error` | Why not, for example `not_configured` or `rate_limited`. |
| `admin_notes` | A column the current code does not write. |
| `sent_at`, `created_at` | Times, default now. |

A database index allows only one row of each `type` per submission.

## Step by step

**Sending a track**

1. On a climb's Planner tab, the climber taps "Submit a track". At a crag the button is "Add the trail".
2. They draw the trail on the map (crags only), upload a `.gpx` file, or paste coordinates. A "How to export" view explains how to get a file from Apple Watch, Garmin, Strava, Komoot or AllTrails.
3. A recorded track needs a date and the tick "I personally climbed this exact route" (at a crag, the walk version). Every track needs the tick that it is the right kind of line: the climb, or the walk in.
4. The app sends it to the background function `validate-gps`. A background function is a small program that runs on the server.
5. The function checks size and limits, scores the line, and adds a `gps_submissions` row with status `pending`.
6. The app asks `notify-gps-climber` for a receipt (signed-in senders only) and `notify-gps-admin` to tell the owner. Each writes a `gps_notifications` row first, then tries the email, then records the outcome.
7. If a crag had no parking pin and the climber dropped one, the pin is sent separately as a suggested area edit.

**The score**

The score starts at 50. More points add up to 30. A length between 2 and 20 miles adds 10. A wide enough spread adds 10. A line that never comes within 2 miles of the climb loses up to 30. The issues listed are: fewer than 5 points, points more than half a degree from the climb, fewer than 3 different points, a jump over 10 miles, and under half a mile in total. A score of 90 or more, 70 or more, or below 70 changes only the message and the notice type. Nothing is ever approved automatically.

**Review**

1. The owner opens the Review desk, section for trails and GPS tracks. It calls `gps_submission_queue()`, which returns up to 100 pending rows, oldest first.
2. Each card draws the line with the parking pin and the crag, and shows points, length, sender, date, score, notes and flagged checks.
3. The owner presses "Approve" or "Turn down". `review_gps_submission()` does the work.
4. A crag climb can be saved as "the walk in for every climb at" that crag: the line goes to the area row. Otherwise it becomes the climb's own line, the old elevation points are cleared, and the sender's name is copied to the climb.
5. The old line is kept in `replaced_gpx`, and the sender gets an in-app notice if their email matches an account.

## States and edge cases

- A line may hold at most 20,000 points. The app refuses fewer than 10 before sending, and approval refuses fewer than 10 too. The server itself accepts 1 or more, so a short line can sit in the queue; it can only be turned down.
- Server limits: 10 sends per network address per hour, 30 per day, 5 per climb per address per week, 10 per email per day, and 25 per climb per week from everyone.
- A guest can send a track. No email is stored, so no receipt and no notice reach them.
- The notify functions refuse a submission older than 30 minutes, and each allows 10 calls per network address per hour.
- A second notice of the same type for one submission is refused by the unique index, so no second email goes.
- Approving or rejecting a row that is no longer `pending` is refused: "That submission was already reviewed."
- A missing row: "That submission no longer exists."
- The queue shows "Loading trails…", "No trails or tracks waiting.", or a message that it could not load and must not be read as empty.

## Rules

**`gps_submissions` (row rules in the database)**

- Read: an admin reads every row. A signed-in climber reads rows whose `climber_email` equals the address in their session.
- Insert, update, delete: no rule allows it, so ordinary users cannot. Only the server's service key (the master key that skips the rules) and the two admin database functions change rows.
- `gps_submission_queue()` and `review_gps_submission()` raise "admin only" for anyone who is not an admin.

**`gps_notifications`**

- Read: a signed-in climber reads rows whose `climber_email` equals their session address.
- Everything else: the service key only.
- Receipt rows store the sender in `recipient_email`, not `climber_email`, so the read rule does not show a climber their own receipts.

**Email**

- The climber is emailed only at their own verified address, and only while signed in as it.
- Without a mail provider key, nothing is sent; the row still records it.
- Mail limits by default: 3 per address per day, 20 per hour and 50 per day for the whole project.
- The success screen mentions an email only when a send really happened.

## Reads and writes

- `gps_submissions`: written by `validate-gps`; read by `notify-gps-climber`, `notify-gps-admin`, the Review desk queue and its badge count, and the data download; changed by review and account deletion.
- `gps_notifications`: written by the two notify functions; deleted by account deletion.
- `routes`: read for the climb's position and name; approval writes its line.
- `areas`: approval of a crag walk in writes its walk in.
- `user_notices`: the in-app approved or turned-down notice.
- `edge_rate_events`: the table that counts calls for the limits.
- Resend, an outside email service.

## What else changes

- An approved crag walk in is drawn on every climb at that crag. An approved climb line shows on that climb's map.
- The Review desk's count includes pending tracks.
- Deleting a climb deletes its submissions, and their notices with them. Deleting an area only empties `area_id` on the submission.
- Deleting a submission deletes its notices. An area that pointed to it loses that pointer.
- No triggers (automatic database actions) sit on either table.
- Deleting an account: the function `delete-account` deletes that email's tracks that are not approved. Approved ones stay, with email, name, notes and device removed. Notices addressed to or about that email are deleted. Nothing cascades by account id, because these rows are keyed by email.
- The data download includes `gps_submissions` found by email, and leaves `gps_notifications` out as receipts.

## Limits and known gaps

- Rows are tied to an email, not an account. Not confirmed: what happens to rows after a climber changes their sign-in address; the code matches only the current one.
- Looks wrong: the notice to the owner links to `/admin/gps-submissions/...` (`supabase/functions/notify-gps-admin/index.ts` line 91), an address no app code serves.
- Looks wrong: emails and type names speak of automatic approval ("it should appear on the route shortly", `supabase/functions/notify-gps-climber/index.ts` line 97), but every track waits for a person.
- Not confirmed: whether a mail provider is configured on the live server.

## Where the code is

- `lib/GpsSubmissionModal.jsx`: `GpsSubmissionModal`
- `lib/GpsSubmissionQueue.jsx`: `GpsSubmissionQueue`, `SubmissionCard`
- `lib/db-admin.js`: `useGpsSubmissionQueue()`, `reviewGpsSubmission()`
- `review/ReviewDesk.jsx`
- `supabase/functions/validate-gps/index.ts`
- `supabase/functions/notify-gps-climber/index.ts`
- `supabase/functions/notify-gps-admin/index.ts`
- `supabase/functions/_shared/mailer.ts`, `supabase/functions/_shared/ratelimit.ts`
- `supabase/functions/delete-account/index.ts`
- `SUPABASE_FUNCTIONS.sql`: `gps_submission_queue()`, `review_gps_submission()`
