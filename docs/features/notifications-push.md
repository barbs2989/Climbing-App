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
  | A direct message, **once until you read that conversation** (0660) | `messages` insert | Crew updates | the chat |
  | A crew chat message, **once until you open that chat** (an `@username` mention always pushes) | `crews_messages` insert | Crew updates | the crew chat |
  | A friend request | `connections` → pending | Requests & vouches | Requests |
  | **Send reminder** on an invite you have not answered, at most once a day per crew (0682) | `crew_remind_invitee()` | Crew updates | Requests |
  | A crew invite / a request to join your crew | `crew_members` → invited / pending | Crew updates | Requests / the crew |
  | A day proposed in your crew (not once it has its day), **at most once a day per crew** (0660) | `crews.dates` gains a day | Crew updates | the crew |
  | A group invite / a join request to a group you run | `group_members` → invited / pending | Requests & vouches | Requests |
  | Someone logs a climb on your objectives (named only if you could read the log, as 0368 does in the bell), **at most once a day per climb** (0660) | `climb_logs` insert | Your objectives | the climb |
  | Someone **replies to your comment** (0595; queued until screening has answered, 0603) | `comments` insert with a `parent_id` | Discussion | that thread |
  | Someone writes your **@handle** in a comment (0595; the handle only, never a first name) | `comments` insert | Discussion | that thread |

  Everything else (vouches, "X joined your crew", condition reports, back-in-season, anniversaries, GPS review) stays
  in the in-app list only.

  **A CEILING over all of it (owner, 2026-12-10: "we can't be giving notifications on everything"; 0660):** at most
  **10 pushes an hour and 30 a day** per climber, whatever they are about (it was 60 an hour). Past it nothing buzzes;
  the bell still shows everything. A fire alert is exempt (a safety warning, sent once per event). The two numbers are
  `app_settings` `push_cap_hour` / `push_cap_day` when set, so they can be tuned without a migration. Re-sent friend
  and join requests push once a day (0635); the phone itself buzzes at most once a minute per chat (`public/sw.js`).
- **An open app hears about it too** (2026-12-24): on every push `public/sw.js` posts `cm-push-arrived` to this app's windows, and App asks its notification reads again, so the row is in the in-app list when the climber looks.
- **The ask** (decision 4): a browser shows its permission prompt once, so the app asks first in its own card,
  `PushAskCard` — *Get a buzz when someone replies?* — right after a climber sends a friend request, starts a crew,
  asks to join one, sends a message or proposes a day (`maybeAskPush` in `lib/usePushPermission.js`). Only its **Turn on** calls
  the browser. **Not now** hides it for 30 days. On an iPhone in a Safari tab the card explains Add to Home Screen.
- **Settings › Notifications** has a **Phone notifications · On this device** switch above the category switches
  (or the Home Screen steps, or "Blocked in this browser" when the climber said no to the browser).
- **Switches** (decision 5): *on* is per device (this browser's subscription). The category switches the bell
  already uses (`notification_state.prefs`, 0469) mute push too, for every device. *Discussion* mutes the
  reply and @mention pushes (0595, owner 2026-12-09) and the push for a comment on your own trip report or logged
  climb (0645, owner 2026-12-09) — "a new comment in a thread you posted in" stays in the bell only.
- **A comment on your own trip report or logged climb** (0645): its author is pushed *<name> commented on your trip
  report* over *On <the climb>: <up to 80 characters>* for every comment there that is not their own. One push per
  comment: when it also answers their comment or names their @handle they get that push instead. It rides the same
  queue as a reply (kind `own` in `push_comment_pending`): the screening wait, the edit re-queue, and every
  `push_enqueue` rule. Cases in `check:push-rules`.
- **Lock screen** (decision 6): the sender's public name (`show_name` respected, else `@username`) and, for a message,
  up to 80 characters of it (*Sent a photo* / *Sent a video* when it has no words). A reply or a mention is *<name> replied to you* / *<name> mentioned you* over *On <climb, area or group>: <up to 80 characters, the format bar's marks removed>*. A group post's thread reaches only the group's active members, and a trip report's only climbers who can open that report — theirs, public, their confirmed crew's, or a friend's friends-only one (`push_comment_readable_by`, 0603). A reply or mention push is not sent at insert: it waits in `push_comment_pending` and `push_comment_flush()` (pg_cron, every minute) sends it once it is 45 seconds old and the comment is still visible, so a comment the screening MODEL holds after the insert never reaches a lock screen (0603). A queued push goes out only while the words it was queued with are still the comment's words: an edit inside the wait queues it again with the NEW words and a new wait (a mention only if the edit still names that climber), because the model screens the comment's CURRENT text (0624). A held group post's author is still pushed on their own post — while still an active member (0634). A push re-queued by edits is dropped after three re-queues; the 1-day sweep counts from when it was first queued (`first_at`, 0634). One recipient's failing row is dropped, never retried, and cannot stop the flush for others (0608, 0624). Everything else is name + action.
- **What else silences a push** (0598, the 2026-12-09 review): a climber you **restricted** (0270: they reach you
  "without a badge or a notification") never pushes you, whatever they do; a chat you **muted** (0422,
  `conversation_state.muted_until`, *until you turn it back on* included) sends no push until the mute runs out. A
  category switch is off only when it holds JSON `false` (what the app writes): any other value reads as on, so one
  climber's malformed setting can no longer abort the push for everyone else in the same crew or fire scan. Crew chat's
  *once until opened* counts what was actually **pushed** to you since your last read (a `push_outbox` row with the
  chat's tag), not what is unread, so a message you were never pushed (a blocked sender's, one sent while your switch
  was off) no longer silences the next one. **Since 0600 (owner, 2026-12-09) only a push the phone SHOWED counts:** a
  push carries a random `ack` token inside its encrypted payload, and `public/sw.js`, after showing it, posts
  `{ kind: "shown", id, ack }` back to `send-push`, which sets `push_outbox.shown_at`. A push hidden over the open chat,
  lost by a brand-new device, or refused by the push service no longer silences the rest of the chat. One queued in the
  last **5 minutes** also counts (0610; 30 seconds in 0600), so two quick messages do not buzz twice and a phone out of
  signal, which shows nothing, is not queued one push per message. A phone back in signal that is handed a backlog buzzes
  **once a minute per chat** (`public/sw.js`: a push whose tag already buzzed in the last minute replaces it quietly;
  the look-then-show runs one push at a time per tag, `oneAtATime`, because overlapping handlers all buzzed). Not on an
  iPhone: Safari ignores `renotify`, so there every push alerts.
  **No Web Push Topic** (it was tried in #4343 and removed): FCM maps a Topic to a collapse key and keeps at most four
  per device, so a phone offline for a day could silently lose a fifth chat or a once-only fire alert. A chat under a
  popup (a profile, the résumé, the Menu, Settings) does not count as on screen, so its push shows. The read time the
  rule compares is the **database's** (0632: a climber's `crew_reads` write is stamped `now()`), not the phone's clock.
- **A muted crew chat still hears a proposed day** (owner, 2026-12-09): muting silences the conversation; a day put
  forward is a plan that waits on your answer, so it still pushes (category *Crew updates* off silences it).
- **No app quiet hours** (decision 7): the phone's Focus / Do Not Disturb handles nights. **Narrowed 2026-12-09 (owner):**
  a push is hidden only when a visible ClimbMatch window is showing **the very chat it is about** (a DM or crew chat):
  `public/sw.js` asks each visible window over a MessageChannel (`cm-push-showing`, answered in `ClimbMatch.jsx` from
  `pushViewRef`); anything else shows, the app open or not. Safari on an iPhone always shows it, because WebKit revokes
  the subscription of a site whose pushes show nothing.
- **Open to every signed-in climber since 2026-12-09** (decision 8, the rollout). It started on an allow-list (the
  admin account and the four `@climbmatch-manual.invalid` example accounts, `push_allowed`) and was opened by
  `app_settings.push_open = 'true'` once `check:push-rules` and `scripts/oneoff/probe-push-delivery.mjs` (16 of 16
  against production) had passed. Deleting that row, or setting it to anything else, puts it back on the allow-list:
  everyone else then sees nothing about it, and their devices stop being pushed.
- **A redeploy of `send-push` must come from a checkout at `main`.** It carries the core delivery and the fire scan
  (0592) together: deploying an older checkout silently drops whichever half it predates.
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

## 2b. Fire at an objective (0592, 2026-12-09)
The one push with no row behind it. The bell shows fire trouble at a saved objective (`_fireNotifs`, docs/features/logbook-crews-home.md);
this sends the same alerts to the phone for climbers whose app is closed.
- **What:** an uncontained fire whose likely edge is within 10 mi of an objective, or a Red Flag WARNING in effect over it:
  exactly the bell's rule, `fireAlertsFor` (listed, red AND current: a fire found in the last 14 days or still reporting containment, so a record never closed out does not buzz a phone), because both run `supabase/functions/_shared/fireData.js` (`lib/fire.js` re-exports
  it and keeps only the React hooks). Category *objectives*: the same switch mutes the bell row and the push. The phone reads
  *<objective name>* / *Red Flag Warning over it (and N more of your objectives). …* or *Active fire near it: Pine Fire, 10% contained,
  6 mi (10 km) from where it started.* No times (the server knows neither time zone nor date setting), both units; it opens the route.
- **When:** `pg_cron` runs `push_fire_scan()` every hour at :17. It does nothing until push is set up (`push_hook_url`, the secret)
  or while no device has push on; otherwise it makes a signed `{ kind: "fire-scan", id }` call to `send-push` (kind and id signed,
  as `push_enqueue` signs `push`, so one cannot be replayed as the other).
- **Who:** `push_fire_targets()`: climbers on the allow-list, with a device, Objectives switch on, and their objectives with a coordinate.
  `runFireScan` (`supabase/functions/_shared/fireScan.js`) groups them by PLACE across everyone (one read of each place's fire and weather feeds, 8 places at a time, at most
  200 places a run), applies the rule per climber (`firePlaces`, 15 places each, as the bell), and hands each alert to
  `push_fire_alert()`, which sends an alert id to a climber ONCE (`push_fire_sent`, kept 60 days) through `push_enqueue` (allow-list,
  switch, blocks, 60 an hour, again). An alert the hourly cap refused is forgotten so the next hour can send it. A warning's id is its
  place and start day, not the weather service's product URL, which changes each time the warning is updated.
- **Timing (review 2026-12-09):** `pg_net` stops waiting for `send-push` after 5 s, and reading places one at a time took ~0.3 s a
  place (15 places: 4.4 s; 200 would be a minute, with every send after every read). Reads now run 8 places at once (15 places:
  0.6 s), and a scan not done in 3 s replies 202 and finishes under `EdgeRuntime.waitUntil`, so a caller giving up cannot cut it
  short; its summary then goes to the function log (`fire-scan {...}`). A quick scan still answers with its summary.
- **One alert per EVENT, sent once (review 2026-12-09, a fresh-eyes reviewer):** a warning over twelve saved peaks was twelve
  pushes, and a warning updated after midnight pushed again (its date came from `onset`, which the live layer sets to the time of
  the LATEST update). Now an alert is per event across all of a climber's places, named for the nearest objective and counting the
  rest; a warning's id is its office + VTEC event number (`eventKey`), a fire's its incident id; a warning past its `ends` is over.
  `send-push` reads the targets a page of 1000 at a time (one call stops at 1000 rows), hands the scan to `EdgeRuntime.waitUntil`
  before waiting at all, and reports places past the 200 cap as `skippedPlaces`.
  Known and accepted: where climbers share a 0.01° cell the push measures from the first one's coordinate (up to ~0.5 mi off), and a
  warning issued for later joins the BELL at the next refresh of its feed (5 min), not the minute it starts.
- **Same alerts everywhere, every year (second review 2026-12-09):** `firePlaces` sorts places and routes before its 15-place cap,
  so the bell (objectives in database order) and the phone (date saved) keep the SAME places and name the same first route; a route
  read twice is kept once. A warning's key carries the issuance YEAR (VTEC numbers restart each January; without it next year's
  #0001 was this year's, dismissed or "sent"); event 0000 is no number. Every warning in effect over a place is its own event, not
  only the top one. `skippedPlaces` counts distinct places.
- **Randomized invariants in `check:fire`:** 500 seeded scenarios (some past the 15-place cap, the bell's objectives shuffled, a
  target row repeated) check one alert per event, every alert justified, every qualifying event alerted with all its objectives,
  order-independence, and that the phone sends the same ids AND the same words as the bell. Each was shown to catch its bug.
- **A failed feed read** sends nothing for that place this hour and is counted in the scan's reply (`failedReads`); nothing is ever
  pushed that claims a place is clear.
- **Safe before push is live:** every 0592 function is plpgsql (names resolve at run time) and the scan returns at once without the
  push tables, so 0592 applies on a database where 0562 is not live; creating `pg_cron` and the schedule cannot abort the migration.
- **LIVE on production since 2026-12-09** (owner: "turn on phone notifications"), for the allow-list like every other push.
  Push itself went live that morning (0562 applied by hand and recorded, `send-push` deployed; PR #4245's delivery probe, 16 of 16).
  Then `send-push` was REDEPLOYED from main with the fire scan (the first deploy predated it; check that `supabase/functions/_shared/fireData.js` and
  `supabase/functions/_shared/fireScan.js` are in its assets after any redeploy), 0592 was applied by hand and recorded, and `pg_cron` holds
  `push-fire-scan` at `17 * * * *`, active. Verified the same day: an unsigned `push` or `fire-scan` call is refused (401), and a
  signed `fire-scan` call made from the database (the signature computed in SQL, the secret never leaving it) came back 200 with
  `{"ok":true,"climbers":0,...}` (no device was subscribed then, so nothing to read or send).
  To check it later: `select jobname, schedule, active from cron.job where jobname = 'push-fire-scan';` and
  `select status, return_message, start_time from cron.job_run_details order by start_time desc limit 3;`.
- Guard: `check:fire` runs `runFireScan` in Node with fake feeds (one read per shared place, a failed read sends nothing, no times,
  a re-issued warning keeps its id) and checks 0592's safety properties; injection-tested 4/4.

## 3. Files
| File | Key symbols |
|---|---|
| `supabase/migrations/0562_phone_notifications.sql` | `push_subscriptions`, `push_outbox`, `push_allowed`, `push_name`, `push_crew_place`, `push_enqueue`, `push_preview`, `push_config`, `push_subscribe`, `push_unsubscribe`, `push_on_message`, `push_on_crew_message`, `push_on_connection`, `push_on_crew_member`, `push_on_crew_day`, `push_on_group_member`, `push_on_climb_log` |
| `supabase/migrations/0598_push_review_fixes.sql` | `push_enqueue` (restricted, JSON-false switches), `push_muted`, `push_on_message`, `push_on_crew_message` (once per chat by pushes, mute), `push_on_climb_log` (no future dates), `push_fire_targets` |
| `supabase/migrations/0600_push_counts_shown.sql` | `push_outbox.ack` / `shown_at`, `push_on_crew_message` (only a shown push counts), `push_on_crew_day` and `push_on_group_member` (one failing recipient is skipped) |
| `supabase/functions/send-push/index.ts` | `vapidKeys`, the `setup`, `push` and `shown` calls |
| `supabase/migrations/0610_push_unshown_grace_five_minutes.sql` | `push_on_crew_message` (an unshown push holds the chat for 5 minutes) |
| `supabase/migrations/0635_push_event_threads_and_true_proposer.sql` | `push_comment_readable_by` (event threads, `ge_`), `push_on_crew_day` (the writer is the proposer), `push_sent_lately` with `push_on_connection` / `push_on_crew_member` / `push_on_group_member` (a re-sent request pushes once a day) |
| `supabase/migrations/0660_fewer_pushes.sql` | `push_enqueue` (10 an hour, 30 a day, fire exempt, `push_cap_hour` / `push_cap_day`), `push_on_message` (once until read), `push_on_climb_log` and `push_on_crew_day` (once a day) |
| `supabase/migrations/0655_push_outbox_purge_daily.sql` | `push_enqueue` (no purge), `push_outbox_purge` and its daily `push-outbox-purge` cron job |
| `supabase/migrations/0632_crew_read_time_from_the_server.sql` | `crew_reads_server_time` (a climber's read mark is stamped by the database) |
| `supabase/functions/_shared/webpush.ts` | `encryptPushPayload`, `decryptPushPayload`, `vapidAuthorization`, `allowedPushEndpoint`, `isYoungAndUnproven` |
| `supabase/functions/_shared/hooksig.ts` | `checkHook` (shared with screen-content) |
| `public/sw.js` | the `push` and `notificationclick` handlers, `isWebKit`, `askShowing` |
| `lib/push.js` | `pushSupport`, `enablePush`, `disablePush`, `forgetThisDevice`, `dropBrowserPush` (an account that changed or ended without `signOut()`), `pushOwner` (whose subscription this device holds), `askSnoozed`, `snoozeAsk`, `usePush` |
| `lib/auth.js` | `signOut` (forgets this device first) |
| `src/components/PushAskCard.tsx` | `PushAskCard`, the app's own ask |
| `src/components/SettingsNotifsSheet.tsx` | `PhoneRow`, the *Phone notifications* switch; a failed settings or device read (`usePush` `failed`) shows *Couldn’t check phone notifications* with **Try again**, never a missing row |
| `lib/usePushPermission.js` | `usePushPermission`, the hook `App` calls: `maybeAskPush`, `snoozePushAsk`, `turnOnPush`, `turnOffPush`, `pushOpen` (a tapped push); it left `App` on 2026-12-26, unchanged |
| `ClimbMatch.jsx` | `pushViewRef` (which chat is on screen), `openCommentThread` (a bell alert and a comment push open the same place) |
| `supabase/migrations/0595_push_comment_replies_and_mentions.sql` | `push_on_comment`, `push_comment_place`, `push_comment_readable_by`, `push_comment_preview` |
| `supabase/migrations/0603_push_comment_after_screening_and_report_readers.sql` | `push_comment_pending`, `push_comment_flush` (the every-minute `push-comment-flush` job), `push_comment_readable_by` for trip reports |
| `lib/db-comments.js` | `fetchCommentPlace` (where a pushed comment lives; `?push=comment&id=`), shared with the bell's `commentThreadOf` |
| `scripts/check-push-rules.mjs` | PGlite replay; every event, the allow-list, blocks, switches, once-per-chat, what a climber cannot touch |
| `scripts/check-push-crypto.mjs` | RFC 8291's own example byte for byte, a round trip, the VAPID JWT, the endpoint allow-list |
| `scripts/oneoff/probe-push-delivery.mjs` | END TO END against production, hand-run: a local production build in an installed Chrome (Google's push service), the example account Avery turns it on in Settings, Blake messages her; checks the push is queued, delivered, SHOWN and reported shown over another screen of the app, NOT shown over the chat it is about, shown once the app is hidden, opens the chat (and `?push=requests` Requests), and that switching it off removes the device. 16 checks, all passing 2026-12-09 |

## 4. Data
`push_subscriptions` (one row per device: `user_id`, `channel`, `endpoint`, `p256dh`, `auth`, `last_ok_at`; a climber
reads their own, writes go through `push_subscribe` / `push_unsubscribe`), `push_outbox` (no client access),
`notification_state.prefs` (the category switches), `push_outbox.ack` / `shown_at` (0600, the phone's shown report), `app_settings` (`push_hook_url`, `push_vapid_public`, `push_open`),
`app_secrets` (`push_hook_secret`, `push_vapid`).

## 5. Known gaps
- **No iPhone app push** until APNs (needs the Apple Developer key and a Mac). Web Push on an iPhone needs the Home Screen copy.
- A message the model screener holds AFTER it was sent (screen-content runs once the row is in) has already been pushed.
  A message that matches the term list is held on insert and never pushes.
- The "once until opened" rule reads `crew_reads.last_read_at`; a member who reads the chat on a device that never
  writes that row is pushed for the next message after their last recorded read. Since 0632 the database stamps that
  time, so a wrong phone clock no longer bends the rule.
- A chat counts as on screen unless a profile, the résumé, the Menu or Settings covers it; a rarer overlay over the
  chat (a photo viewer, a report sheet) still counts as on screen and hides that chat's push. It recovers: the next
  message after 5 minutes pushes.
- Safari on an iPhone always shows the push, even over the chat it is about (see decision 7 above).
- **Turning it on through a timeout (2026-12-10, live):** a save whose reply timed out could still have stored the
  device; the app used to cancel the browser's subscription and say *Couldn't turn notifications on*, leaving a row
  that reached nothing. It now keeps the subscription, re-reads, and says *on* when the row is there.
- **Whole-feature review, 2026-12-10 (0635 and the app):** an @mention in a private group's EVENT thread reached a
  climber outside the group; an organiser writing `date_proposers` directly could push a proposed day in someone
  else's name past a block; a session that ended without `signOut()` kept the old account's pushes on the device; a
  request taken back and re-sent pushed every time; the previews on screen outlived sign-out; a tap could land in the
  Review desk's window. All fixed.
- **Closed 2026-12-10 (owner: "do the rest"):** the device remembers WHOSE subscription it holds (`pushOwner`,
  localStorage `cm-push-owner`). Once the session is known, a subscription that is not the signed-in climber's is
  dropped, so a session that ended while the app was CLOSED (expired, revoked, storage cleared) no longer leaves the old
  account's pushes arriving. A tapped push records that owner and opens nothing for a different account. A device still
  registered after `push_open` is turned off keeps its switch, so it can be turned off. The queue is purged by a daily
  pg_cron job (`push_outbox_purge`, 0655), not inside every push.
- A lost "shown" report (the phone went offline between showing and reporting) only means the next crew message
  buzzes too: the safe direction. Turning it on can take most of a minute the first time Chrome registers with its
  push service (58 s in a fresh test profile, 2026-12-09); the switch is dimmed until it settles and a toast says how it went.
- The inbox setting *Messages from friends & crew only* lives on the device, so the server cannot honour it: a
  stranger's DM still pushes (it lands in Message requests in the app).
- The 60-an-hour cap is per recipient, across senders: someone logging one popular climb over and over could use up
  the cap of everyone who saved it. Not seen; noted by the review.
- **Kept on purpose (review, 2026-12-09):** a device the push service answers 403 or 400 is NOT deleted, only logged.
  Deleting on 403 would wipe every iPhone at once if Apple ever rejected our signature; a dead row costs one failed
  request. A device whose keys cannot be encrypted to is deleted, and so is any 404/410 one, except a device under 10
  minutes old that has never received a push (`isYoungAndUnproven`): a brand-new subscription can be "not registered"
  for its first seconds (measured live: 2 of 6 deleted for good before this).
- Signing out unsubscribes the browser **before** telling the server (`disablePush`), so a sign-out on no signal still
  stops the device: the push service then answers 410 and `send-push` deletes the row itself.
