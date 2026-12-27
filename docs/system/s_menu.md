# Menu and help

The Menu is the page behind the three-line button at the top of the app. It leads to everything that is not on the bottom bar, and to the help, feedback, about and legal pages. This part also holds the setup walk a new climber goes through.

## What it does

**The Menu** fills the screen. From the top:

- ✕ and the ClimbMatch name.
- **Your card.** Photo and name (your username unless you chose to show your real name). Signed in: *View profile*, *Edit profile*, *Share*. A guest sees "Browsing as guest" and *Sign in ›*.
- **Inbox & plans** (phone width only): *Notifications*, *Messages*, *Calendar*, *Objectives*, each with its count.
- **People:** *Friends*, *Requests* (with how many wait on you), *Groups*, *Invite a climber*. A guest sees only the last.
- **Your climbing:** *Log a climb*, *Add a climb*, *Your contributions*, *Listed areas*, *Year in Climbing* (once you have a logged climb). A guest sees only *Add a climb*.
- **Help & settings:** *Settings*, *Your conditions*, *How your data is used*, *How ClimbMatch works*, *Send feedback*, *About us*.
- *Sign out* or *Sign in*, and the address you are signed in with.

The three groups are drawn as signposts on a post, pointing left and right in turn.

**How ClimbMatch works** (Help & FAQ). A quick tour, one fold per part of the app, each with numbered steps; *Edit climbing & grades*; 16 common questions, one open at a time; and a contact line.

**Send feedback.** Three kinds: *Something's broken*, *An idea*, *Something else*. One text box, and for a guest an optional email. "We attach your device type and the app version".

**About us.** Mission, who we are, how to get in touch, *Send feedback*, *Rate ClimbMatch* and the version number.

**Rate ClimbMatch.** Five stars, with the words Poor, Fair, Good, Very good and Excellent, then an optional note. A link to the App Store or Google Play is added only when the app has a listing there.

**Legal pages.** Terms of Service, Privacy Policy, Community Guidelines, Accessibility (with a form to report a problem), Delete your account, and Support (with the feedback form). Each says when it was last updated and can be opened directly with `?legal=` and its name in the address.

**The terms notice.** When the terms have a newer version than the one you accepted, a panel sits at the bottom: "Our Terms and Privacy Policy have changed", what changed, *Read Terms*, *Read Privacy*, *I accept*.

**The setup walk** for a new account:

1. **Welcome:** what the app does. *Set up my profile*.
2. **Username.** Up to 4 suggestions made from your name.
3. **Photo** (optional). A new photo, or your Google one.
4. **Home area.** *Use my current location*, or type a town. A zip code is offered for partner search.
5. **Your climbing.** Pick what you do, then at least one grade if that kind has grades.
6. **About you** (optional). Experience and gender.
7. **Notifications** (optional). The same five switches as Settings.
8. **First objective** (optional). Climbs near you at your level, or a search.
9. **You're all set.** A summit register to sign, then links to partners, photo, areas and climbs, and *Go to Home*.

On the phone a rope up the side gains a knot for each step done.

## Step by step

**Finishing setup.**
1. The username is saved as soon as you press *Continue* on its step. The photo is saved on its own step too.
2. The other answers wait until *Finish setup*. They are then written to your `profiles` row; the zip goes to `profile_zips`, where only you can read it.
3. A first objective is saved to `objectives` first. If that fails, setup does not finish: "Couldn't save <climb> to your Objectives. Try again, or skip this for now."
4. If the profile write fails you see "Saved on this device — cloud sync failed, will retry next edit".
5. Sign the register, then choose where to go.

**Using your location.**
1. The browser asks for permission and the app waits up to 12 seconds.
2. The position is rounded to two decimals and sent to OpenStreetMap's Nominatim service, which answers with the town and state. In the US it is asked a second time if the first answer had no zip.
3. The town is matched to the app's own town list. The zip is offered with a tick you can take off.

**Sending feedback.**
1. Write the note and press *Send feedback*.
2. It is stored in `app_feedback` through the database function `file_app_feedback`, with the device type and version.
3. "Sent — thank you." On failure your note stays, with *Copy my note*.
4. The team reads it on the Review desk.

**Reporting an accessibility problem.**
1. What went wrong is required; the screen and the assistive technology are optional. A guest must give an email.
2. It is stored in `accessibility_reports`, and the background function `notify-accessibility-report` tells the team.
3. "Sent. We will reply to the email on your account within 5 business days."

**Accepting new terms.** *I accept* writes the version to your `profiles` row and the panel goes. Someone who never accepted any version is also asked to confirm they are 18.

## States and edge cases

- **First run:** the walk opens by itself for an account with no username or no disciplines. It cannot be skipped there; the way out is *Sign out*. A guest is shown it once per device and can skip.
- **Coming back to it:** *Edit climbing & grades* opens only the climbing step, with *Save changes*.
- **Username checks:** 3 to 20 lowercase letters, numbers or underscores, no offensive words. It says "Checking…", "@name is available" or "@name is taken — try another, or tap a suggestion." If the check cannot be made you can still try to save.
- **Town lookup:** starts 0.35 seconds after you stop typing, from 2 letters, up to 6 towns. "No town by that name — check the spelling, or keep what you typed."
- **Location refused:** "Location is turned off for ClimbMatch — type your town instead, or allow location in your browser settings."
- **First objective:** its own loading, failed and empty lines. If nothing suits, it goes straight to the search box.
- **Limits:** feedback and rating notes 4,000 characters; accessibility report 4,000, its two short boxes 200.
- **Terms could not be read:** no notice is shown.

## Rules

- A username can be changed once in the first 7 days; then it is locked, and the database enforces it.
- Your zip is seen only by you. Others see a rounded distance.
- The place your camera stored inside a photo is removed before it is uploaded.
- Feedback: 10 a day from one account or one email address, and 60 an hour from all guests together. "You have sent 10 today. Please try again tomorrow."
- Accessibility reports: 5 a day per account or address, 40 an hour from all guests.
- Only you and an admin can read feedback you sent.

## Reads and writes

- `profiles`: username, photo, home town, disciplines, grades, level, gender, accepted terms version. Read back through `my_profile`.
- `profile_zips`, `objectives`, `notification_state` (the switches chosen in the walk).
- `app_feedback` through `file_app_feedback`; `accessibility_reports` through `file_accessibility_report`.
- `places` (the town list, through `places_search`), `areas` and `routes` (first objective ideas and search).
- File store `topo-photos`: the profile photo.
- Background function: `notify-accessibility-report`.
- Outside services: nominatim.openstreetmap.org (town from your position), and Google's picture address if you use your Google photo.
- On the device: whether this browser was already shown the walk (`lib/onboard-pref.js`).

## What else changes

- The disciplines you pick are also set as the filter on Climbs.
- Finishing the walk removes *Set up your climbing profile* from Home, and fills in rows of *Finish setting up*.
- A first objective ties the first knot of *First pitches*.
- Opening Help removes *Take the quick tour* from Home until the next reload.
- Feedback and accessibility reports appear on the Review desk.

## Limits and known gaps

- Looks wrong: the Help page's contact line prints a placeholder address on the reserved `.example` domain (`lib/contact.js` line 5) and promises "we read every message". Mail to it cannot arrive. The file says the owner will replace it.
- Looks wrong: the Help tour still calls Home's list "Alerts" (`ClimbMatchCore.jsx` line 1970). On Home it is called *Notifications*.
- Looks wrong: "Saved on this device — cloud sync failed, will retry next edit" (`src/components/OnboardingSheet.tsx` line 49) overstates. The answers are only in the open page's memory. The next *Edit profile* save in the same visit sends them; reloading first loses them.
- *Rate app* is not a row of its own in the Menu. It is inside *About us*.
- The Support page prints an email address only if one is set when the website is built; the update job sets none.
- Help is written by hand, so it can fall behind the screens.

## Where the code is

- `src/components/AppMenu.tsx`: the Menu itself; `ClimbMatch.jsx`: what opens it (`menuOpen`), `accountNeedsOnboarding`, `saveFirstObjective()`, `acceptPolicy()`.
- `src/components/MenuSignposts.tsx`: the signposts.
- `lib/Help.jsx`: Help & FAQ. Its tour text is `HELP_FEATS` in `ClimbMatchCore.jsx`. `lib/contact.js`: the contact address.
- `lib/AppFeedback.jsx`: `FeedbackForm()`, `RateForm()`, and the desk's `AppFeedbackQueue()`. `src/components/AboutSheet.tsx`: About us.
- `lib/LegalView.jsx`: the legal pages. `lib/policy.js`: the current version. `src/components/PolicyUpdateNotice.tsx`: the notice.
- `lib/Onboarding.jsx`: the walk. `src/components/OnboardingSheet.tsx`: saves its answers. `src/components/SetupRope.tsx`, `src/components/FirstObjectivePick.tsx`, `src/components/SummitRegister.tsx`: its rope, objective step and register.
- `lib/username.js`: username rules. `lib/homeFromDevice.js`: town from your position.
- `lib/db-admin.js`, `lib/db-moderation.js`, `lib/db-profile.js`, `lib/db-search.js`, `lib/db-photos.js`, `lib/auth.js`: the reads and writes.
