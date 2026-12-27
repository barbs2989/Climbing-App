# Email sender

An outside service, Resend, that sends email for us. Only the app's background functions (small programs that run on the server) use it, never the climber's device. It sends nothing until its key is set.

## What it does

| Address | What we ask it | What we send |
| --- | --- | --- |
| `api.resend.com` | Send one plain-text email | The sender, one recipient, a subject and the text |

Four functions send mail. What goes to the service is different for each.

| Function | To whom | What the email contains |
| --- | --- | --- |
| `notify-gps-climber` | The signed-in climber who sent a GPS track | Their name (letters only, 40 at most), the route name, the quality score and what happens next |
| `notify-gps-admin` | The owner, for a score of 70 or more | Route name, score, the climber's name and email, the submission's id |
| `notify-gps-admin` | The climber, for a score under 70 | Their name, the route, the score and how to improve it |
| `notify-safety-report` | The owner | What kind of thing was reported, the reason, up to 400 characters of the reported text, the number of open reports, and a link to the Review desk |
| `notify-accessibility-report` | The owner | Signed in or visitor, up to 1,200 characters of the description, the screen, the assistive technology, a reply address if they gave one, the open count |

The safety email does not name the reporter. The GPS and accessibility emails can carry a climber's name or address, as listed.

A safety subject starts with "URGENT" for three reasons: a child may be at risk, threats or violence, or someone is in danger.

## Step by step

1. The app files a GPS track or a report, then calls the matching function with only its id.
2. The function reads the row itself, so a caller cannot choose the words or the recipient.
3. It refuses rows older than 30 minutes, and sends at most one notice per item.
4. It checks the limits below.
5. It calls `api.resend.com`. For GPS tracks, whether mail went is written back to `gps_notifications`.

## States and edge cases

**Limits, counted before sending**

| Limit | Normal mail | Safety mail |
| --- | --- | --- |
| Per recipient, 24 hours | 3 | 50 |
| Whole app, per hour | 20 | 20 |
| Whole app, per 24 hours | 50 | 50 |

Each can be changed by a server setting. Each function also limits calls per network address: 10 an hour for the two GPS ones, 20 for accessibility, 30 for safety (plus 30 a day per climber).

- No `RESEND_API_KEY`: nothing is sent; the message is written to the function's log.
- No `GPS_NOTIFY_FROM` sender: nothing is sent.
- Over a limit, or if the limit counter cannot be read: nothing is sent.
- The service refuses or cannot be reached: the reason is logged. Nothing is retried. The report or submission itself is already saved.
- Nothing is cached.

**What the climber sees.** The GPS success screen says an email was sent only if the function reports a real send. The report forms never claim one.

## Rules

- A climber is mailed only at the address of the account that is calling.
- Owner addresses come from server settings, never from the request: `GPS_ADMIN_EMAIL` (with a built-in role address as fallback), `SAFETY_ALERT_EMAIL`, `ACCESSIBILITY_ALERT_EMAIL`.
- Price: the code only says the limits guard against running up the service's bill. No amount is stated.

## Reads and writes

Reads `gps_submissions`, `routes`, `user_reports` and `accessibility_reports`. Writes `gps_notifications` and the limit counter `edge_rate_events`, which stores scrambled keys, not addresses.

## What else changes

The reports also appear on the Review desk whether or not mail goes out.

## Limits and known gaps

- Plain text only.
- Looks wrong: `supabase/functions/notify-gps-admin/index.ts` line 91 puts the link `/admin/gps-submissions/<id>` in the owner's email. It is not a full address and no such page exists; the Review desk's section is `review.html#trails`.
- Looks wrong: `supabase/functions/_shared/mailer.ts` (the per-recipient limit, default 3 a day) applies to the owner's own address too, so a fourth accessibility or GPS notice in one day is not emailed.
- Not confirmed: whether the key and sender are set on the live server.
- Sign-in and password emails are sent by the sign-in service, not by these functions.

## Where the code is

- `supabase/functions/_shared/mailer.ts`: `sendEmail()`, `adminAddress()`
- `supabase/functions/_shared/ratelimit.ts`: `allow()`
- `supabase/functions/notify-gps-admin/index.ts`, `supabase/functions/notify-gps-climber/index.ts`, `supabase/functions/notify-safety-report/index.ts`, `supabase/functions/notify-accessibility-report/index.ts`
- `lib/GpsSubmissionModal.jsx`, `lib/db-moderation.js`, `lib/db-contributions.js`, `lib/db-admin.js`: the callers
