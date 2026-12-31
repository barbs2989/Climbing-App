# Profile

Your profile is the page other climbers read before they climb with you. This part covers your own Profile tab, another climber's page, the edit form, the résumé, email verification, vouches, friends and blocked climbers.

## What it does

**The Profile tab** shows your page the way others see it, with *Edit profile* and *Settings* on top. The "+" on your photo adds or changes it. It has four tabs.

- **Overview.** Your match card, hardest grades, certifications, speed, availability, résumé, hardest logged climbs, sends by grade, challenges, logged climbs, Year in Climbing, reports you have filed, photos and badges.
- **Skills.** Skills with the month you last practiced, belay devices, and certifications with their expiry.
- **Vouches.** Your average, the vouches about you, the ones you have hidden, and the ones you have given.
- **Objectives.** The climbs you want to do, and your public lists.

**The heading** shows your name (your username unless you chose to show your real name), vouch stars and how many people vouched, how often you showed up for planned trips, your town, years climbing, gender and pronouns, level, disciplines and bio. A blank town reads "Location not set".

**The match card**, "What your match % can read", lists six things: what you climb, your grades, where you climb, when you are free, your pace, and a verified email. A blank one counts half. Only you see this card.

**Another climber's page** adds "COMPATIBILITY WITH YOU" with a percentage. 80 and over is "Excellent match", 60 and over is "Good match", anything less is "Limited overlap". Under it, "How you match" marks each part ✓, ~, ✕ or ?. Its buttons are *+ Friend*, *Message*, *Invite to crew* and *Vouch*. *Report*, *Restrict* and *Block* sit at the bottom.

**Edit profile** is one long form: photo, name, username, real-name switch, bio, gender, pronouns, home town, state, zip, level, the year you started climbing, trail pace, disciplines, lead and follow grades, a week of mornings and afternoons, certifications, belay devices and skills.

**Résumé.** A headline, courses and training, sends by grade, experience, and conditioning. You can share it or export it as a PDF.

**Verify your email.** A code sent to your address proves you own it and earns the ✓.

**Friends.** Search, three sort orders (*Shared goals*, *Active*, *A–Z*), a filter for friends who share an objective, and their latest activity.

**Blocked climbers.** Everyone you have blocked, each with *Unblock*.

## Step by step

**Saving your profile.**
1. Change what you want and press *Save*. A new photo is saved the moment you pick it; the rest waits for *Save*.
2. "Saving your profile…" shows, then "Profile saved".
3. If only the zip failed: "Profile saved, but not your zip code — try that again in Edit profile."
4. If the username is taken, everything else is still saved: "@x is taken — everything else was saved. Pick another username in Edit profile."
5. *Cancel* with changes asks "Discard your changes?".

**Setting your home town.** Type, then pick a town from the list. A typed name that is not picked is refused: "Pick your town from the list so it's the exact one." The zip must have five digits and is checked against the app's list of zip codes. Only you see the zip.

**Verifying your email.**
1. Press *Email me a code*.
2. Type the 6 to 10 digits from the email, or open its link, then press *Verify*.
3. The code must have been proved within the last 30 minutes.
4. "Email verified ✓" shows. A wrong code says "That code didn't work. Check it, or send a new one."

**Giving a vouch.**
1. You need a climb together first: a logged climb with their account tagged, or a past crew trip you were both on.
2. Rate them 1 to 5 stars in each category, tick skills, say when you practiced together, and write a few words. "I'd climb with X again" is one switch. At least one of these must be filled in.
3. "Vouch posted for X". If you had only just saved the shared climb, the form waits up to 20 seconds for it.
4. You can edit or withdraw it later. Withdrawing asks first.

**Hiding a vouch about you.** *Hide from my profile* moves it to "HIDDEN BY YOU". *Show on my profile* brings it back. You can also report it.

**Adding a friend.** *+ Friend* becomes *Requested · undo*. When they have asked you, the button reads *Accept*. Removing a friend asks "Remove X as a friend?" and explains that one of you must send a new request to reconnect.

**Restricting or blocking.** Restricting is quiet: they are not told, and can still see your profile and message you. Blocking also ends the friendship, clears friend requests both ways and cancels a crew invite or a request to join a crew still waiting between you. *Unblock* says "X unblocked — they can message you and invite you to crews again".

**The résumé.** It saves itself 0.9 seconds after your last change. Logged climbs fill in the experience list; swipe one left to hide it. A climb added by hand needs a date: "Pick the date you climbed it."

## States and edge cases

- **Loading.** *Edit profile* will not open: "Still loading your profile — try again in a moment."
- **Could not load.** *Edit profile* stays shut so it cannot overwrite what you have: "Couldn't load your profile — try again in a moment. Editing now could overwrite what you have saved." The tab itself says "Couldn't load all of your profile just now, so some of it may be missing. Try again in a moment."
- **Vouches failed.** The page says this "is not a claim there are none".
- **Nothing yet.** "No vouches yet", "No badges yet.", "Not set yet — partners will see you as open to any schedule."
- **Another climber left it blank.** Availability reads "Not shared yet"; a private résumé reads "This climber keeps their résumé private".
- **Too little to compare.** With three or more match parts unknown, no percentage is shown.
- **Guests.** They cannot read vouches: "Sign in to read the vouches climbers have given…". *Edit profile* opens the sign-in window for them, with "Sign in first — your profile is saved to your account."
- **Friend asking to join your crew.** Their page carries a card with *Accept into crew* and *Decline*.
- **Removed or held vouch.** You see that it was, and can press *Appeal*.
- **Unblocking failed.** "Couldn't unblock — try again." The list itself can say "Couldn't load your blocked list".
- **Too many codes.** "Too many codes requested. Wait a while, then try again."
- **A practiced skill gets old.** After 12 months your own page marks it "time for a refresher".

## Rules

- Name: up to 60 characters and never empty. Bio: up to 600.
- Username: 3 to 20 characters. After one change, or after 7 days, it is locked.
- Trail pace: 100 to 6,000 feet of climb an hour. Climbing since: 1930 to this year.
- A certification name is up to 80 characters, a skill you type yourself up to 60, and résumé conditioning up to 400.
- A vouch over 8,000 characters is refused by the database.
- Photos have their location removed. They are shrunk to 2,048 pixels on the long side, unless the file is already small enough and under 1 MB.
- There is no trust score. The ✓ means a verified email and nothing more.
- First amounts shown: 6 logged climbs, 6 objectives, 5 vouches, 5 public lists, 3 filed reports, 3 shared objectives.

## Reads and writes

**Tables.** `profiles` and the function `my_profile`; `profile_zips`, `zip_centroids` and the town list `places` through `places_search`; `verification_records` through `verify_my_email`, and `verified_user_ids`; `vouches` through `vouches_about`, `vouches_given`, `vouch_climbs_with`, `vouchable_among` and `set_vouch_hidden`; `moderation_appeals` through `file_appeal`; `connections`; `blocked_users`; `restricted_users`; `user_reports`; `content_reports`; `climb_logs`; `climber_resumes`; `user_lists`; `routes`; `kudos`.

**Other reads.** `objectives_of_user`, `match_objectives_of_users`, `partner_areas_of_users` and `reliability_of_users`. A screen that fails is recorded with `file_app_error`.

**Files.** Photos go to the `topo-photos` storage bucket. Their addresses are kept in `profiles` (`avatar`, `photos`, `photo_alts`).

**Outside services.** The sign-in service sends the email code. A captcha check from Cloudflare Turnstile is asked for when its key is set.

## What else changes

- Your disciplines, grades, pace, availability and places change your match percentage everywhere it is shown.
- The zip changes the distances partner search works out. Others see distance only.
- Units and dates on this page follow your Settings.
- A new vouch shows on the other climber's page.
- Blocking stops messages and crew invitations between you.
- Filling in grades, bio, availability and email clears the setup list on Home.
- Withdrawing or hiding a vouch changes the stars beside your name.

## Limits and known gaps

- Reports you have filed go back 50.
- Looks wrong: when a profile save fails, the message is "Saved on this device — cloud sync failed, will retry next edit" (`ClimbMatch.jsx` line 812). The changes are only in the open page's memory. Your next save sends them, but reloading first loses them.
- Not confirmed: whether the captcha key is set on the live site.
- Not confirmed: whether the live sign-in service can send codes to every address. The screen has its own words for when it cannot: "We can't email codes to this address yet — email sending is still being set up."

## Where the code is

- `src/components/MeTab.tsx`: the Profile tab.
- `src/components/FullProfile.tsx`: the page itself, yours and other climbers'.
- `src/components/MatchReadinessCard.tsx`: the match card.
- `lib/EditProfileScreen.jsx`, `src/components/HomeTownField.tsx`, `lib/username.js`: the edit form.
- `src/components/Resume.tsx`: the résumé.
- `lib/VerifyEmailPanel.jsx`: the email code.
- `src/components/GiveVouchSheet.tsx`, `lib/GiveVouch.jsx`, `src/components/VouchCard.tsx`, `src/components/VouchSort.tsx`: vouches.
- `src/components/FriendsSheet.tsx`, `lib/FriendsList.jsx`: friends.
- `src/components/BlockedClimbersSheet.tsx`: blocked climbers.
- `lib/UserReports.jsx`: reports you have filed.
- `lib/photoUpload.js`: shrinking and cleaning photos.
- `lib/lazyScreens.js`: which of these load only when opened.
