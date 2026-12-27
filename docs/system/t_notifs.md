# Notifications and push

These five database tables remember which alerts a climber has seen, which phones and browsers asked for phone notifications, and the notifications waiting to be sent.

## What it does

A push is a notification that reaches a phone or computer even when the app is closed.

**`notification_state`: one row per account.**

| Column | Meaning |
|---|---|
| `seen_ids` | alerts already seen |
| `dismissed_ids` | alerts archived |
| `deleted_ids` | alerts swiped away for good |
| `prefs` | the Settings > Notifications switches: `crew`, `conditions`, `objectives`, `requests`, `discussion` |
| `updated_at` | last save |

Each list holds at most 300 ids and under 40,000 bytes. `prefs` is under 2,000 bytes.

**`push_subscriptions`: one row per device that turned push on.** `user_id`, `channel` (`web`, or `apns` for Apple's native service), `endpoint` (the device's address at its push service, one row each, up to 1,000 characters), `p256dh` and `auth` (keys that encrypt the message; required for web), `user_agent` (up to 300), `created_at`, `last_ok_at`.

**`push_outbox`: the send queue.** `user_id`, `title` (cut to 80), `body` (cut to 140), `url` (where a tap goes), `tag` (cut to 100, used to group and to avoid repeats), `created_at`, `sent_at`, `ack` (a random code the device sends back), `shown_at`.

**`push_comment_pending`: comment alerts waiting a moment before sending.** `comment_id`, `user_id`, `kind` (`reply`, `mention` or `own`, meaning a comment on your trip report), `text_snapshot`, `created_at`, `first_at`, `requeues`.

**`push_fire_sent`: fire alerts already sent**, one per climber and alert id, with `sent_at`.

## Step by step

**Turning push on**
1. The app asks `push_config()` whether push is open to you, and for the public key.
2. From your tap, the browser asks permission and creates a subscription.
3. `push_subscribe()` saves it.

**Turning push off or signing out.** The browser unsubscribes and `push_unsubscribe()` removes the row. Sign-out waits at most 3 seconds for this.

**Sending a push**
1. Something happens: a friend request, crew invite, crew or direct message, day change, group join, comment, or someone logging your objective.
2. `push_enqueue()` checks the rules below and adds a `push_outbox` row.
3. It signs a call to the `send-push` background function.
4. The function takes the row by setting `sent_at`, so it sends once, encrypts the message and sends it to each of your web devices. It asks the push service to keep it for 24 hours.
5. The device reports back with the `ack` code and `shown_at` is set.

**Fire alerts**
1. Every hour at 17 minutes past, the database calls `send-push` to scan.
2. It looks at objectives with a location and sends through `push_fire_alert()`, which records the alert so it is not sent twice.

**Comment alerts** wait in `push_comment_pending` and are sent by a job that runs every minute.

**Saving what you have seen.** The app reads the row again, merges it with this device's lists, then writes. So an old open tab does not bring back what you archived elsewhere. Ids still on the list are kept first when there are more than 300.

## States and edge cases

- Push is only shown when it is open to you: the `push_open` setting is `true`, or you are an admin or a test account.
- On an iPhone in a Safari tab, the site must first be added to the Home Screen. The iOS app build and browsers without push support offer nothing.
- "Not now" on the ask card is remembered for 30 days.
- A climber keeps at most 10 devices; the least recently working one is removed for an 11th.
- A device the push service reports as gone (404 or 410) is deleted, unless it is new and has never worked.
- A session that ends without signing out also unsubscribes the browser.

## Rules

| Table | Read | Write |
|---|---|---|
| `notification_state` | owner | owner: add, change, delete |
| `push_subscriptions` | owner | only `push_subscribe()`, `push_unsubscribe()` and the service key |
| `push_outbox` | service key only | database functions and service key |
| `push_comment_pending` | service key only | database functions and service key |
| `push_fire_sent` | service key only | database functions and service key |

Guests can do none of this.

A push is **not** queued if: it is to yourself; push is not open to you; you have no device; either of you blocked the other; you restricted them; you switched that category off; or you have had 10 in the last hour or 30 in the last day (both can be changed by the settings `push_cap_hour` and `push_cap_day`). Fire alerts are not counted against those two limits. A muted conversation sends nothing for direct and crew messages. Some kinds are sent at most once a day for the same thing.

`push_subscribe()` accepts only known push service addresses: "not a push service address", "not a push subscription key", "phone notifications are not open yet".

## Reads and writes

- `notification_state`: read and written by the notification list and Settings; read by `push_enqueue()` and the fire scan.
- `push_subscriptions`: written through the two functions; read and pruned by `send-push`.
- `push_outbox`: written by `push_enqueue()`; claimed and marked by `send-push`.
- `push_comment_pending`: filled from new comments, emptied by the minute job.
- `push_fire_sent`: written by `push_fire_alert()`.
- `send-push` also reads keys from `app_secrets` and writes the public key to `app_settings`.

## What else changes

- `push_outbox` rows older than 2 days are deleted daily at 04:41 (database time).
- Fire alert records older than 60 days are deleted when another fire alert is made; then it can be sent again.
- Queued comment alerts older than a day are dropped.
- Deleting an account removes all its rows here. Deleting a comment removes its queued alerts.

## Limits and known gaps

- Only web push is sent. `apns` rows are accepted by the table but `send-push` reads web ones only.
- A send that fails is not retried: the row is already marked as sent.
- The Settings switch `conditions` is not used by any push.
- Not confirmed: whether push is open to everyone in the live project today.

## Where the code is

- `lib/push.js`: `usePush()`, `enablePush()`, `disablePush()`, `forgetThisDevice()`
- `lib/db-profile.js`: `useMyNotificationState()`, `saveMyNotificationState()`
- `lib/notif-pref.js`, `src/components/SettingsNotifsSheet.tsx`
- `supabase/functions/send-push/index.ts`
- `SUPABASE_FUNCTIONS.sql`: `push_enqueue()`, `push_subscribe()`, `push_fire_scan()`, `push_comment_flush()`, `push_outbox_purge()`
- `SUPABASE_SCHEMA.sql`
