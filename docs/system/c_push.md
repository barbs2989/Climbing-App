# Phone notifications

This is the code that lets one device receive notifications while the app is closed. These are called "push" notifications. It asks the browser for permission, gives the server this device's push address, and takes it back at sign-out. It does not decide what is sent: the database queues each message, and the `send-push` background function delivers it. The file is `lib/push.js`.

## What it does

- `pushSupport()`: can this browser do it? Answers "ok", "home-screen" (an iPhone in a browser tab, which works only once the site is added to the Home Screen) or "unsupported".
- `enablePush(vapidKey, uid)`: turns notifications on for this device. Answers "on", "denied" or "failed".
- `disablePush()`: turns them off. True when the server has forgotten the device.
- `forgetThisDevice()`: the sign-out version. It waits 3 seconds at most, then closes notifications already on screen.
- `dropBrowserPush()`: for a session that ended without a sign-out. With no account left to tell the server, only the browser's side is dropped.
- `pushOwner()`: which account this device's push address belongs to.
- `askSnoozed()` and `snoozeAsk()`: "Not now" keeps the app's own question away for 30 days.
- `usePush(uid, authReady)`: gives Settings and the ask card one state: is it ready, allowed, failed, on, the browser's permission, and support. It also returns a function to check again.

On or off is per device. Which kinds of news a climber hears about is a separate set of switches that follow the account, kept in `notification_state`.

## Step by step

**Turning on.**

1. The app shows its own card first. A browser asks its question once, so the app does not spend that question early.
2. The climber taps to turn on. `enablePush` asks the browser for permission at once, because Safari refuses a question that is not part of the tap.
3. If allowed, the browser makes a push address, called a subscription. One made with an older key is thrown away and made again.
4. The account's id is noted on the device as the owner.
5. The database function `push_subscribe` stores the address and its two keys in `push_subscriptions`.
6. The app reads the state again and says what it really found. A lost reply can follow a save that worked, so "failed" is not trusted by itself.

**Turning off.**

1. The browser's subscription is ended first. After that the address no longer works, even if the next step is lost.
2. The owner note is cleared.
3. `push_unsubscribe` deletes the row.
4. The app says "Phone notifications are off for this device", or "Couldn’t turn notifications off — try again".

**Somebody else's subscription.** Once the app knows who is signed in, `usePush` compares that account with the noted owner. If they differ, or nobody is signed in, the subscription is dropped and on-screen notifications are closed. This stops the last climber's messages from reaching the next person on a shared phone.

**A message arrives.** `public/sw.js`, a small helper the browser keeps running, shows it. See Offline maps and catalog for the rest of that file.

1. It tells any open app window to refresh its notifications.
2. If a window is showing that very chat, nothing is shown. Safari is the exception and always shows it.
3. Otherwise it shows the message. A newer one about the same thing replaces the older.
4. Only the first in 60 seconds about the same thing buzzes again.
5. If the message carries a receipt code, it reports back to `send-push` that it was shown.
6. A tap brings the open app forward and tells it where to go, or opens the app there.

## States and edge cases

- **Not ready.** `ready` is false until the first check answers.
- **Failed, not off.** If the settings or the device row cannot be read, `failed` is true. That is kept apart from "not allowed" and "off", so Settings can offer to try again.
- **Guest.** Nothing is asked of the server, and the feature reads as not allowed.
- **Blocked in the browser.** "Notifications are blocked for ClimbMatch in this browser’s settings". Only the browser's own settings can undo that.
- **iPhone tab.** The card explains the Home Screen step.
- **Test builds and the iPhone app shell** read as unsupported, or wait 4 seconds for the helper and then give up.
- **Two checks at once.** Only the newest answer is used.
- **A device moving between accounts.** The address is stored once. Turning on under a new account moves it there.
- **Storage blocked.** The app still works; the "Not now" and owner notes are simply not kept.

Limits: 10 devices per account. Adding an eleventh removes the one that has gone longest without a delivery. The browser's description is cut to 300 characters.

## Rules

- Phone notifications are open to an account only if the setting `push_open` is "true", or the account is an admin or one of the project's test accounts. Until then the app does not offer them. The server refuses with "phone notifications are not open yet".
- Only the push services that browsers use are accepted as addresses (Google, Mozilla, Apple, Microsoft). Anything else: "not a push service address".
- A climber can read only their own rows in `push_subscriptions`. They are added and removed only through the two functions.
- The database never queues a push from someone you blocked, who blocked you, or whom you restricted, nor for a kind you switched off.
- It queues 10 in an hour and 30 in a day at most, unless `push_cap_hour` or `push_cap_day` in the settings says otherwise. Fire alerts do not count against this.

## Reads and writes

| Place | Use |
|---|---|
| `push_subscriptions` | Reads whether this device is stored for this account; written through the functions |
| `app_settings` | The public key and the open switch, read through `push_config` |
| `push_config`, `push_subscribe`, `push_unsubscribe` | The database functions called |
| The browser's push service | Makes and ends the subscription |
| The device: `cm-push-owner`, `cm_push_ask_until` | The owner note and the "Not now" date |

This file does not call a background function. Delivery is the `send-push` function's job, and it reads the queue in `push_outbox`. No file store is used.

## What else changes

- Once a device is stored, the database starts queuing messages for that account. With no device stored, it queues none.
- Signing out in `lib/auth.js` always calls `forgetThisDevice()`.
- An address the push service says is dead is deleted by `send-push` when it next tries it.

## Limits and known gaps

- With no signal at sign-out the server's row can stay until the next delivery fails. The browser's side is already ended.
- `enablePush` can throw if the browser refuses to subscribe. The calling screen treats that as "failed".
- Not confirmed: whether `push_open` is on today. It is a value in the live database.

## Where the code is

- `lib/push.js`: everything above.
- `public/sw.js`: shows the message and handles the tap.
- `src/components/PushAskCard.tsx`: the app's own question.
- `ClimbMatch.jsx`: `maybeAskPush`, `turnOnPush`, `turnOffPush`.
- `lib/auth.js`: `signOut()`.
