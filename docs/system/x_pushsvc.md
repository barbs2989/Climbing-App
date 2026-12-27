# Phone push services

A "push" is a notification that reaches a phone while the app is closed. Each browser maker runs the service that delivers it. We hand our message to that service and it takes it to the device.

## What it does

The map lists no fixed address for this part: each device gives its own when it signs up. Our server accepts only these:

| Address | Whose |
| --- | --- |
| `fcm.googleapis.com` | Google |
| `updates.push.services.mozilla.com` | Mozilla |
| `web.push.apple.com` and addresses ending `.push.apple.com` | Apple |
| Addresses ending `.notify.windows.com` | Microsoft |

**What is sent:** a scrambled (encrypted) message that only that device can open. Inside are a title (at most 80 characters), a body (at most 140, which may be a preview of a chat message), where a tap should lead, a grouping label, and a one-time receipt code. Outside, the service sees the device's own address, our public key and the app's web address as a contact.

## Step by step

**Signing a device up**
1. The climber taps Turn on. The browser asks permission.
2. The browser registers with its maker's push service and returns an address and two keys.
3. The app saves them with `push_subscribe`.

**Sending**
1. Something happens. The database function `push_enqueue` decides whether this person should hear it, and queues it in `push_outbox`.
2. The database calls the background function `send-push` with a signed request.
3. The function marks the row as sent, so it cannot go twice.
4. It encrypts the message for each of the person's devices and posts it to each device's service, asking it to keep trying for 24 hours, at high urgency.
5. The phone shows it and reports back that it did.

## States and edge cases

- "Not registered" (404 or 410): the device is removed, unless it is under 10 minutes old and has never received one.
- An address not on the list, or keys that cannot be used: the device is removed.
- Any other refusal or network failure: written to the log. That push is not retried; the bell in the app still has it.
- At most 10 pushes an hour and 30 a day per person (changeable in settings). Fire alerts are exempt.
- At most 10 devices per person; an eleventh replaces the least recently used.
- Several pushes about one chat replace each other, with one buzz a minute (an iPhone alerts for each).
- Queued rows are deleted after 2 days.
- An iPhone can receive these only after the site is added to the Home Screen. In a plain tab, or in the iOS app shell, it cannot.
- Nothing is cached.

## Rules

- Nothing is pushed to someone for their own action, across a block, from someone they restricted, or for a category they switched off.
- Phone notifications are limited to admins and test accounts until the `push_open` setting is true.
- The key pair that proves the sender is us is made once by the function itself. The private half stays in `app_secrets`; the public half is given to the app. No key has to be bought or typed in, and no charge appears in the code.
- Signing out removes the device.

## Reads and writes

`push_subscriptions` (devices), `push_outbox` (queue), `app_secrets` and `app_settings` (keys and switches), and the background function `send-push`.

## What else changes

A push that is reported as shown counts as the one buzz for an unread crew chat. A tap opens the matching screen.

## Limits and known gaps

- Web push only; there is no native phone-app push.
- The team manager on the owner's Mac does not test these services.
- A call to a push service has no time limit of its own in our code.
- Not confirmed: whether `push_open` is on today.

## Where the code is

- `supabase/functions/send-push/index.ts`
- `supabase/functions/_shared/webpush.ts`: `encryptPushPayload()`, `vapidAuthorization()`, `allowedPushEndpoint()`
- `lib/push.js`: `enablePush()`, `disablePush()`, `usePush()`
- `public/sw.js`: shows the notification
- `SUPABASE_FUNCTIONS.sql`: `push_subscribe`, `push_enqueue`, `push_allowed`
