# Phone notifications (Web Push)

Alerts that reach a climber's phone or computer **while ClimbMatch is closed**. Added 2026-12-02 (migration 0562) after the
owner answered eight questions one at a time. The in-app *Notifications* list (the Home dropdown, the bell, the desktop
rail) is a separate feature described in [logbook-crews-home.md](logbook-crews-home.md); this doc is only the push half.

## 1. What it does today
- **Web Push first** (owner's decision 2): works in Chrome, Edge and Firefox on Android and desktop, and on an iPhone
  only from the Home Screen copy of the site (iOS 16.4+). The iOS app (`ios/`, Capacitor) does not get it yet: that
  needs Apple's APNs, an Apple Developer key and a Mac to build. `push_subscriptions.channel` already has `'apns'` for it.
- **Only events where someone is waiting on you** (decision 3). Each is sent by a trigger on the row the other
  climber's action writes:

  | Event | Row | Switch | A tap opens |
  |---|---|---|---|
  | A direct message | `messages` insert | Crew updates | the chat |
  | A crew chat message, **once until you open that chat** (an `@username` mention always pushes) | `crews_messages` insert | Crew updates | the crew chat |
  | A friend request | `connections` → pending | Requests & vouches | Requests |
  | A crew invite / a request to join your crew | `crew_members` → invited / pending | Crew updates | Requests / the crew |
  | A day proposed in your crew (not once it has its day) | `crews.dates` gains a day | Crew updates | the crew |
  | A group invite / a join request to a group you run | `group_members` → invited / pending | Requests & vouches | Requests |
  | Someone logs a climb on your objectives (named only if you could read the log, as 0368 does in the bell) | `climb_logs` insert | Your objectives | the climb |

  Everything else (vouches, "X joined your crew", condition reports, back-in-season, anniversaries, GPS review) stays
  in the in-app list only.
- **The ask** (decision 4): a browser shows its permission prompt once, so the app asks first in its own card,
  `PushAskCard` — *Get a buzz when someone replies?* — right after a climber sends a friend request, starts a crew,
  asks to join one, sends a message or proposes a day (`maybeAskPush` in `ClimbMatch.jsx`). Only its **Turn on** calls
  the browser. **Not now** hides it for 30 days. On an iPhone in a Safari tab the card explains Add to Home Screen.
- **Settings › Notifications** has a **Phone notifications · On this device** switch above the category switches
  (or the Home Screen steps, or "Blocked in this browser" when the climber said no to the browser).
- **Switches** (decision 5): *on* is per device (this browser's subscription). The category switches the bell
  already uses (`notification_state.prefs`, 0469) mute push too, for every device. *Discussion* (replies and
  @mentions, added the same week) has no push event, so it changes nothing on the phone.
- **Lock screen** (decision 6): the sender's public name (`show_name` respected, else `@username`) and, for a message,
  up to 80 characters of it (*Sent a photo* / *Sent a video* when it has no words). Everything else is name + action.
- **No app quiet hours** (decision 7): the phone's Focus / Do Not Disturb handles nights. A push is not shown while a
  ClimbMatch window is visible on Chrome, Edge or Firefox (`public/sw.js`); Safari on an iPhone always shows it, because
  WebKit revokes the subscription of a site whose pushes show nothing.
- **Allow-list first** (decision 8): only the admin account and the four example accounts (`@climbmatch-manual.invalid`)
  can turn it on or be pushed (`push_allowed`). Everyone else sees nothing about it. To open it to all signed-in
  climbers, once the owner says go:
  `insert into app_settings (key, value) values ('push_open', 'true') on conflict (key) do update set value = 'true';`
- **Signing out** removes this device (`forgetThisDevice` in `lib/push.js`, called from `signOut`), so a shared phone
  stops getting the last climber's pushes.

## 2. How it works
1. A climber's action writes a row (a message, a request…). The trigger for that table works out who should hear of it
   and calls `push_enqueue` for each. That one gate refuses: the actor themself, anyone off the allow-list, anyone with no
   device, a block in **either** direction, a muted category, and more than 60 pushes an hour. Otherwise it writes one
   `push_outbox` row and posts `{ kind: "push", id }` to the `send-push` edge function through `pg_net`, **signed** with
   `app_secrets.push_hook_secret` exactly as the screen-content hook is (0429, `_shared/hooksig.ts`). Every trigger
   swallows its own failure: a push can never cost a climber the message it was about.
2. `send-push` checks the signature, **claims** the outbox row (`sent_at`, so a repeated call sends nothing), encrypts
   `{ title, body, url, tag }` to each of the recipient's devices (RFC 8291, `encryptPushPayload`) and posts it to the
   device's push service with a VAPID header (RFC 8292, `vapidAuthorization`). A device the service says is gone
   (404 / 410) is deleted.
3. `public/sw.js` shows it. Its `tag` makes a newer push about the same chat or crew replace the older one. A tap opens
   `?push=<kind>&id=<id>` (or `?route=`): a closed app opens at that address and `ClimbMatch.jsx` reads it once; an open
   app gets a `cm-push-open` message instead of a reload, so a half-written message survives.

**Keys are made by the system, never typed.** The hook secret is generated inside the database by 0562. The VAPID key
pair is generated by `send-push` itself on a `{ "kind": "setup" }` call (it does nothing if a pair exists) and kept in
`app_secrets.push_vapid`; its public half is copied to `app_settings.push_vapid_public`, which `push_config()` hands
the app. The app offers no switch until that key exists.

**No notifications table** (the 2026-08-06 decision still stands): `push_outbox` is a delivery queue, deleted after two
days, not a feed anything reads back.

## 3. Files
| File | Key symbols |
|---|---|
| `supabase/migrations/0562_phone_notifications.sql` | `push_subscriptions`, `push_outbox`, `push_allowed`, `push_name`, `push_crew_place`, `push_enqueue`, `push_preview`, `push_config`, `push_subscribe`, `push_unsubscribe`, `push_on_message`, `push_on_crew_message`, `push_on_connection`, `push_on_crew_member`, `push_on_crew_day`, `push_on_group_member`, `push_on_climb_log` |
| `supabase/functions/send-push/index.ts` | `vapidKeys`, the `setup` and `push` calls |
| `supabase/functions/_shared/webpush.ts` | `encryptPushPayload`, `decryptPushPayload`, `vapidAuthorization`, `allowedPushEndpoint` |
| `supabase/functions/_shared/hooksig.ts` | `checkHook` (shared with screen-content) |
| `public/sw.js` | the `push` and `notificationclick` handlers, `isWebKit` |
| `lib/push.js` | `pushSupport`, `enablePush`, `disablePush`, `forgetThisDevice`, `askSnoozed`, `snoozeAsk`, `usePush` |
| `lib/auth.js` | `signOut` (forgets this device first) |
| `src/components/PushAskCard.tsx` | `PushAskCard`, the app's own ask |
| `src/components/SettingsNotifsSheet.tsx` | `PhoneRow`, the *Phone notifications* switch |
| `ClimbMatch.jsx` | `maybeAskPush`, `turnOnPush`, `turnOffPush`, `pushOpen` (a tapped push) |
| `scripts/check-push-rules.mjs` | PGlite replay; every event, the allow-list, blocks, switches, once-per-chat, what a climber cannot touch |
| `scripts/check-push-crypto.mjs` | RFC 8291's own example byte for byte, a round trip, the VAPID JWT, the endpoint allow-list |

## 4. Data
`push_subscriptions` (one row per device: `user_id`, `channel`, `endpoint`, `p256dh`, `auth`, `last_ok_at`; a climber
reads their own, writes go through `push_subscribe` / `push_unsubscribe`), `push_outbox` (no client access),
`notification_state.prefs` (the category switches), `app_settings` (`push_hook_url`, `push_vapid_public`, `push_open`),
`app_secrets` (`push_hook_secret`, `push_vapid`).

## 5. Known gaps
- **No iPhone app push** until APNs (needs the Apple Developer key and a Mac). Web Push on an iPhone needs the Home Screen copy.
- A message the model screener holds AFTER it was sent (screen-content runs once the row is in) has already been pushed.
  A message that matches the term list is held on insert and never pushes.
- The "once until opened" rule reads `crew_reads.last_read_at`; a member who reads the chat on a device that never
  writes that row is pushed for the next message after their last recorded read.
- Safari on an iPhone always shows the push, even with ClimbMatch open (see decision 7 above).
- **Next push event, decided 2026-12-02, not built:** a wildfire or Red Flag Warning near a saved objective. It is not a
  row trigger, so it needs a scheduled job reading the fire and weather feeds per objective.
