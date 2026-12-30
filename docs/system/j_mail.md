# Report emails

This part emails the owner when a climber files a report that should not wait to be noticed. It is two background functions: `notify-safety-report` (a report about a person or something they posted) and `notify-accessibility-report` (something in the app that a person could not use).

## What it does

- Sends one email for each new safety report filed by a signed-in climber.
- Sends one email for each new accessibility report, from a climber or a guest.

It does not file the report. The report is already saved before either function is called.

## Step by step

Safety:

1. The climber reports something. The app saves it (`report_content`, or a direct insert into `user_reports`).
2. The app calls `notify-safety-report` with the report's id and does not wait for the answer.
3. The function requires a signed-in caller who is the person who filed that report.
4. It checks limits, that the report is open and under 30 minutes old, and that it has not already alerted.
5. It counts open reports and sends an email. The subject starts "URGENT — " for the reasons "A child may be at risk", "Threats or violence" and "Someone is in danger".
6. The email holds the reason, up to 400 characters of what was reported, the open count and a link to the desk's safety section. Urgent ones add advice about police and the child-protection tip line.

Accessibility:

1. The form calls the database function `file_accessibility_report`.
2. The app then calls `notify-accessibility-report` with the new id.
3. A signed-in report must match the caller. A guest's report has no owner to match.
4. It checks the same freshness, status and once-only rules.
5. The email holds up to 1,200 characters of the problem, the screen, the assistive technology named, how to reply, the open count and a link.

## States and edge cases

| What | Limit |
|---|---|
| Safety calls from one connection | 30 an hour |
| Safety calls by one climber | 30 a day |
| Accessibility calls from one connection | 20 an hour |
| Alerts for one report | 1 |
| Safety email, all | 20 an hour, 50 a day |
| Other email, all (accessibility included) | 20 an hour, 50 a day, 3 a day to one address |

- Safety mail has its own allowance, so other mail cannot use it up.
- Recipient for safety: the setting `SAFETY_ALERT_EMAIL`, else the mailer's admin address. For accessibility: `ACCESSIBILITY_ALERT_EMAIL`, then the safety one, then the admin address.
- With no mail service key or no sender set, nothing is sent and the function says why.
- A signed-out safety report is saved but sends no email.
- The climber is shown nothing about the email, so nothing claims it was sent.
- If the limit records cannot be read, the call is refused.

## Rules

- Nobody can make the safety function email about another person's report.
- The reported text comes from the copy the database made, not from the caller.
- The accessibility statement's promised reply time, five business days, is repeated in the email.

## Reads and writes

- Safety and moderation: reads `user_reports`.
- Feedback and requests: reads `accessibility_reports`.
- Sign-in accounts: checks who is calling.
- App health and settings: `edge_rate_events` for the limits.
- Email sender: the outside mail service (Resend).

## What else changes

Only the owner's inbox and the rate-limit records. The reports stay in the Review desk until the owner acts on them.

## Limits and known gaps

- A failed or refused email is not retried and is not recorded on the report. The desk is the fallback.
- Automatic screening holds do not use this email.
- Accessibility mail shares its allowance with other ordinary mail, including GPS notes, so a busy day can stop it.
- A rate-limit slot for "this report has alerted" is used before the send, so a send that fails cannot be repeated.
- Deploying both functions is done by hand. The accessibility one is deployed without the gateway's sign-in check so that guests can reach it.
- Not confirmed: whether the mail key and recipient settings are set on the live project.

## Where the code is

- `supabase/functions/notify-safety-report/index.ts`, `supabase/functions/notify-accessibility-report/index.ts`.
- `supabase/functions/_shared/mailer.ts` – `sendEmail()`, `adminAddress()`.
- `supabase/functions/_shared/ratelimit.ts` – `allow()`.
- `lib/db-moderation.js` – `reportContent()`; `lib/db-contributions.js` – the direct report insert; `lib/db-admin.js` – `fileAccessibilityReport()`.
