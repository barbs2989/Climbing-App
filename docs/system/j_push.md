# Push sender

This part puts a notification on a climber's phone when the app is closed. It is a background function (a small program that runs on the database host, not on the phone) called `send-push`, plus three database schedules that feed and tidy it.

## What it does

- Delivers one queued notification to each device the climber has switched on.
- Sends phone warnings about fires near a climb on a climber's objectives.
- Holds comment notifications back for a short while, so a comment that gets taken down never buzzes anyone.
- Deletes old queued notifications.

What can cause a buzz: a direct message, a crew chat message, a friend request, a crew invitation or join request, a proposed crew day, a group invitation or join request, a logged climb that is on your objectives, a reply or mention in a comment, a comment on your trip report, and a fire alert.

The database decides who is told and what the words are. The function only encrypts and delivers.

## Step by step

A notification caused by another climber:

1. A row is saved (a message, a crew member, a climb log, and so on). A database trigger (a rule that runs when a row changes) calls `push_enqueue`.
2. `push_enqueue` refuses if: the person told is the person who did it; push is not open to them; they have no device; either side blocked the other; they restricted the other person; they switched that category off; or they are over the limit.
3. Otherwise it writes a row to `push_outbox` (title cut to 80 characters, body to 140) and calls `send-push` with a signature.
4. `send-push` checks the signature. It is made from the time, the kind of call and the row id, using the secret `push_hook_secret`. A call older than 10 minutes, or more than 60 seconds in the future, is refused.
5. It claims the row by setting `sent_at`. A second delivery of the same call finds it claimed and sends nothing.
6. It encrypts the message for each device and posts it to that device's push service. The service keeps it for up to 24 hours if the phone is off. It is marked high urgency.
7. The phone shows it, then tells the function "shown" with a one-off token that came inside the message. The row gets `shown_at`.

A comment, on the schedule `push-comment-flush` (cron `* * * * *`, every minute):

1. The new comment queues a row in `push_comment_pending` for the author of the comment replied to, anyone @named (at most 10), and the owner of the trip report.
2. `push_comment_flush` takes up to 500 rows that are at least 45 seconds old, so screening has had time to run.
3. It drops any whose comment is deleted, held, removed or no longer readable by that person. Rows older than a day are deleted.
4. If the text was edited meanwhile, it waits again, at most three times.
5. The rest go to `push_enqueue`.

Fire warnings, on `push-fire-scan` (cron `17 * * * *`, once an hour):

1. `push_fire_scan` does nothing unless somebody has a device. Otherwise it calls the function with a signed "fire-scan".
2. The function asks `push_fire_targets` for every climber and objective that qualifies, 1,000 rows a page until all are read.
3. It groups them by place and reads fire and fire-weather data for at most 200 places, 8 at a time.
4. For each alert it calls `push_fire_alert`, which sends each alert to each climber only once and remembers it for 60 days.
5. If the scan takes more than 3 seconds, the function answers "accepted" and finishes in the background.

Tidying, on `push-outbox-purge` (cron `41 4 * * *`, once a day): `push_outbox_purge` deletes queue rows older than 2 days.

## States and edge cases

- **Who can get push at all.** `push_allowed` lets through: everyone if the setting `push_open` is true; otherwise only admins and test accounts.
- **Limits.** At most 10 pushes to one climber in any hour and 30 in a day. Settings `push_cap_hour` and `push_cap_day` can change them. Fire alerts are exempt.
- **One per chat until read.** A direct chat or crew chat buzzes once, then stays quiet until read. Only a push that was shown (or is under 5 minutes old) counts. An @name in a crew chat buzzes anyway.
- **Once a day.** Friend requests from one person, proposed days for one crew, join requests, and logs of one climb each buzz at most once a day.
- **Muted chats** do not buzz.
- **Logged climbs** only push for a log dated within the last 14 days, to at most 200 climbers. The logger is named only if you could read the log; otherwise it says "A climber".
- **A dead device.** If the push service says the device is gone (404 or 410), it is deleted. A device under 10 minutes old that has never received a push is kept for another try.
- **A bad device.** An address that is not a known push service, or keys that cannot be encrypted to, is deleted.
- **Ten devices.** Registering an eleventh removes the one that has gone longest without a delivery.
- **On the phone** (`public/sw.js`): a chat buzzes at most once a minute. Outside Safari and iPhones, a push about the chat you are looking at is hidden.

## Rules

- Only the database can ask for a send or a fire scan; a forged or old call gets a 401 answer.
- Two calls need no signature: "setup", which only creates the sender's key pair if there is none, and "shown", which needs the token that reached only that device.
- The push service carries the message encrypted and cannot read it.
- The function accepts only POST.

## Reads and writes

- Reads and writes `push_outbox` (the queue) and `push_subscriptions` (the devices).
- Reads `app_secrets`; creates the key pair there once. Copies the public key to `app_settings` as `push_vapid_public`.
- Climbs and areas: the fire scan reads objectives joined to routes and their area's position.
- Notification settings, objectives, saved mutes and blocks are read inside the database functions.
- Writes `push_comment_pending` and `push_fire_sent` through the database functions.
- Outside: the phone push services (Google, Mozilla, Apple, Windows) and the fire and smoke data services.

## What else changes

The notification list inside the app (the bell) does not depend on this. A push that is refused or fails leaves the bell unchanged. Tapping a push opens the app at the chat, crew, request list or route it is about.

## Limits and known gaps

- A failed delivery is not retried. The row is claimed before sending, and no schedule sends it again. A refusal is written only to the function's log.
- The agent team's manager raises a problem when a row queued in the last day is still unsent after 30 minutes. It cannot see a row that was claimed and then refused by the push service.
- A fire feed that cannot be read makes no alert for that place that hour. Places beyond 200 are skipped and only counted in the log.
- The iPhone app build cannot receive these: the app reports push as unsupported inside it.
- Deploying the function is a command run by hand.
- Not confirmed: whether `push_open` is currently on in the live database.

## Where the code is

- `supabase/functions/send-push/index.ts` – `vapidKeys()` and the request handler.
- `supabase/functions/_shared/webpush.ts` – `encryptPushPayload()`, `vapidAuthorization()`, `allowedPushEndpoint()`.
- `supabase/functions/_shared/hooksig.ts` – `checkHook()`.
- `supabase/functions/_shared/fireScan.js` – `runFireScan()`; `supabase/functions/_shared/fireData.js`.
- `SUPABASE_FUNCTIONS.sql` – `push_enqueue`, `push_comment_flush`, `push_fire_scan`, `push_outbox_purge`, the `push_on_*` triggers.
- `supabase/migrations/0603_push_comment_after_screening_and_report_readers.sql`, `supabase/migrations/0592_push_fire_at_objectives.sql`, `supabase/migrations/0655_push_outbox_purge_daily.sql` – the schedules.
- `public/sw.js` – showing and tapping a push; `lib/push.js` – the switch in the app.
