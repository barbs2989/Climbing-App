# Feedback and requests

These three database tables hold what people send to the ClimbMatch team: feedback and ratings, accessibility problems, and requests about personal data.

## What it does

**`app_feedback`: one feedback note or rating.**

| Column | Meaning |
|---|---|
| `user_id` | the sender, empty for a guest |
| `kind` | `bug`, `idea`, `other` or `rating` |
| `stars` | 1 to 5. A rating must have it; the other kinds must not |
| `message` | 1 to 4,000 characters. Required except on a rating |
| `contact_email` | optional, up to 320 characters, must look like an address |
| `platform`, `app_version` | device type and app version, up to 40 characters each |
| `status` | `open` or `done` |
| `created_at` | when sent |

**`accessibility_reports`: one problem someone had using the app.** `user_id`, `problem` (1 to 4,000), `screen` and `assistive` (the assistive technology used), each up to 200, `contact_email`, `status` (`open`, `in_progress`, `done`), `created_at`. There must be an account or an email, so a reply is possible.

**`data_requests`: a request about your data.** `user_id` (required), `kind` (`export`, `delete`, `access`, `correction`, `optout`, `other`), `note`, `status` (`open`, `in_progress`, `done`, `rejected`), `created_at`.

## Step by step

**Feedback** (from the Menu)
1. The climber picks "Something's broken", "An idea" or "Something else", writes, and sends. A guest may add an email.
2. The app calls `file_app_feedback()`, which attaches device type and app version.
3. On success: "Sent — thank you." On failure the note stays on screen with "Copy my note".

**Rate app.** The climber picks stars and may comment. A rating with no comment is filed as `done`, so it does not show as waiting.

**Accessibility report** (from the Accessibility statement, also before signing in)
1. The person writes the problem. A guest must give an email.
2. The app calls `file_accessibility_report()`.
3. The app asks `notify-accessibility-report` to email the team.

**Data request** (Settings)
1. "Export my data" offers an immediate download of your data. Below it you can ask for something missing.
2. "Opt out of non-essential processing" sends a request a person answers by email.
3. The app adds a `data_requests` row and says "Request sent. We'll reply by email."

**The team's side.** Admin-only functions list up to 200 of each, oldest first, with the address to reply to. The admin marks each one.

## States and edge cases

- Signed-in limits per day: 10 feedback or ratings, 5 accessibility reports.
- Guest limits: 10 a day per email for feedback and 60 an hour for all guests together; 5 a day per email for accessibility and 40 an hour for all guests.
- Refusals are shown in the server's words, for example "You have sent 10 today. Please try again tomorrow."
- Each account's newest rating is the one counted in the average.
- With no database connection, the app says nothing was sent.
- A guest cannot send a data request: the sheet says to sign in first.

## Rules

| Table | Read | Add | Change | Delete |
|---|---|---|---|---|
| `app_feedback` | your own; admin all | only `file_app_feedback()` | admin | nobody |
| `accessibility_reports` | your own; admin all | `file_accessibility_report()` | admin | nobody |
| `data_requests` | your own; admin all | yourself, as `open` | admin | nobody |

Guests read nothing. They can file feedback and accessibility reports only through the two functions.

## Reads and writes

- `app_feedback`: written by the feedback and rating forms; read by the admin list and the rating summary (`app_rating_summary()`).
- `accessibility_reports`: written by the report form; read by the admin list and `notify-accessibility-report`.
- `data_requests`: written by the data request sheet; read by the admin list.
- The admin lists also read the sign-in email and name of the sender.

## What else changes

- Open rows in all three are counted on the Review desk.
- Only accessibility reports send an email, and only for a report under 30 minutes old, once, with at most 20 calls an hour per network address. It goes to `ACCESSIBILITY_ALERT_EMAIL`, else the safety or admin address. Nothing sends if no mailer is configured.
- Deleting an account deletes its rows. Guest rows are not tied to an account and stay.

## Limits and known gaps

- `data_requests` has no daily limit and no length limit on `note`.
- The app sends only `export` and `optout` requests. Account deletion is immediate and does not use this table.
- Not confirmed: whether the accessibility insert policy still allows a direct insert. The app falls back to one only if the filing function is missing, and no insert policy appears in `SUPABASE_SCHEMA.sql`.

## Where the code is

- `lib/db-admin.js`: `fileAppFeedback()`, `fileAccessibilityReport()`, `raiseDataRequest()`, the queue hooks and status setters
- `lib/AppFeedback.jsx`: `FeedbackForm()`, `RateForm()`
- `lib/LegalView.jsx` (accessibility form)
- `src/components/DataRequestSheet.tsx`
- `supabase/functions/notify-accessibility-report/index.ts`
- `SUPABASE_FUNCTIONS.sql`: `file_app_feedback()`, `file_accessibility_report()`, `app_feedback_queue()`, `accessibility_report_queue()`, `data_request_queue()`
- `SUPABASE_SCHEMA.sql`
