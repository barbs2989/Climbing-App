# Profiles

This is the code that reads and saves the signed-in climber's own settings: their zip code, conditions preferences, Home lists, notification state and résumé. It also supplies the list of climbers who agreed to be listed, and checks whether a username is free. It is one file, `lib/db-profile.js`. The profile editor's main save is not here; it is `saveProfile()` in `lib/auth.js` (see the Sign-in page).

## What it does

**Reads.** Each one is a "hook": a screen asks for it and is redrawn when the answer arrives.

- `useDiscoverableProfiles(meId, max)`: climbers to browse in partner search. It asks the database function `partner_browse_ids` who may be listed, then reads those profiles. Up to 24 unless the caller asks for another number; the database never gives more than 50.
- `useMyZip(userId)`: your zip code and the map point at its middle. Returns `{ zip, lat, lng }`.
- `useZipCentroid(zip)`: is this a zip we can place on the map? It asks only once five digits are typed.
- `useMyCondPrefs(userId)`: your conditions preferences, exactly as stored.
- `useMyTrackedLists(userId)`: the climbing lists you chose to show on Home, in the order you picked them.
- `useMyNotificationState(userId)`: which notifications you have seen, archived and deleted, and your notification switches.
- `useClimberResume(userId)`: a climber's headline, courses, climbs added by hand, conditioning text, and the logged climbs they hid.

**Writes and checks.**

- `isUsernameFree(name, myId)`: true when nobody else has the name. Capital letters make no difference. Your own row is not counted against you.
- `saveMyZip(userId, zip)`: saves the zip, or deletes it when the box is blank.
- `saveMyCondPrefs(userId, prefs)`, `saveMyTrackedLists(userId, keys)`, `saveMyNotificationState(userId, local, base, live)` and `saveClimberResume(userId, resume)`: save each setting and refresh the screens that show it.

## Step by step

**Saving a zip.**

1. The climber types a zip. `useZipCentroid` looks in `zip_centroids` once there are five digits.
2. On save, `saveMyZip` trims it. Anything but five digits stops there.
3. The row in `profile_zips` is written, one per climber. The database refuses a zip that is not in `zip_centroids`.
4. The written row must come back. If it does not, the save counts as failed.
5. Everything kept under the `my-zip` key is read again.

**Saving notification state.** A climber can have a phone and a website open at the same time, so this save merges instead of overwriting.

1. The account's row is read again.
2. `mergeAlertState()` in `lib/alertState.js` compares three copies: this device now, the copy both last agreed on, and the account now.
3. Seen notifications only grow. For archived and deleted ones, an id added on either side stays, and one taken out on either side goes.
4. A switch changed on this device wins. Every other switch takes the account's value.
5. Each list is cut to 300 ids. Ids still showing are kept ahead of ones long gone.
6. The row is written and `my-notification-state` is read again.

**Browsing partners.** `partner_browse_ids` leaves out you, anyone who turned listing off, anyone who blocked you, and suspended or banned accounts. It sorts by account id. An empty answer returns an empty list without a second read.

## States and edge cases

- **Failed or empty.** Every read throws when it fails, so the screen can say it could not load. When it works and there is nothing: no zip, no conditions preferences and no résumé are `null`; no Home lists is an empty list; no notification row is empty lists and no switches; an unknown zip is `null`.
- **Guest.** The personal reads do not run without an account. The zip check can, because the zip table is public. The row saves throw "not signed in".
- **Remembered answers.** The app treats most answers as fresh for 60 seconds. A zip check counts as fresh for as long as the app remembers it.
- **Checking a username.** Blank is never free. A failed check throws, so the app does not call a name free by mistake. In a build with no database the answer is always yes.
- **An older database.** Notification reads and saves try again without the newest columns (`deleted_ids`, then `prefs`) if the database does not have them yet.

| What | Limit |
|---|---|
| Browse list | 24 asked, 50 at most |
| Home lists | 40, and under 2,000 bytes |
| Conditions preferences | under 2,000 bytes |
| Seen, archived and deleted ids | 300 each, each list under 40,000 bytes |
| Notification switches | under 2,000 bytes |
| Résumé headline | 200 characters (longer text is cut) |
| Conditioning text | 400 characters (longer text is cut) |
| Courses | 60 |
| Climbs added by hand | 400 |
| Hidden logged climbs | 2,000 |

## Rules

- Zip, conditions preferences, Home lists and notification state can be read and written only by their owner. Other climbers never see a zip.
- A résumé can be read by its owner, and by others only while `resume_public` is on. An account that is suspended or banned cannot add or change one.
- Being listed is a choice (`profiles.discoverable`), not a lock on the profile. It decides who goes on the browse list, not who may read the row.
- Some columns are swapped for public versions when somebody else reads: the real name shows only if `show_name` is on, and photos only if `photos_public` is on. `lib/profileCols.js` does the swap.
- Words used when a save is refused: "A zip code is five digits.", "We don't recognise zip code …", "the zip was not saved", "your conditions were not saved", "your Home lists were not saved", "your alerts were not saved", "your résumé was not saved".

## Reads and writes

| Table or function | Use |
|---|---|
| `profiles` | Reads listed climbers and checks usernames |
| `profile_zips` | Reads, writes and deletes your zip |
| `zip_centroids` | Reads the map point of a zip |
| `profile_condition_prefs` | Reads and writes conditions preferences |
| `profile_tracked_lists` | Reads and writes Home lists |
| `notification_state` | Reads and writes seen, archived and deleted ids, and switches |
| `climber_resumes` | Reads and writes the résumé |
| `partner_browse_ids` (database function) | Says who may be listed |

No file store, background function or outside service is called.

## What else changes

- The switches in `notification_state` also decide phone notifications: the database does not queue a push for a category that is switched off.
- Home lists change what Home shows. Only the choice of lists is stored here, not progress on them.
- Deleting the profile deletes the zip, conditions preferences, Home lists, notification state and résumé with it.

## Limits and known gaps

- The browse list has a fixed order by account id, with no second page.
- A climber who has blocked you is invisible to the username check, so a name can read as free and then be refused when saved.
- A résumé is saved whole. Two devices editing it at once are not merged: the last save wins.
- Conditions preferences are not checked for shape here. The database checks only that they are an object and small enough.

## Where the code is

- `lib/db-profile.js`: everything above. Screens import it through `lib/db.js`.
- `lib/alertState.js`: `mergeAlertState()`, `fitIds()` and the 300 limit.
- `lib/profileCols.js`: which profile columns others may read.
- Callers include `lib/PartnerSearch.jsx`, `lib/Onboarding.jsx`, `lib/CondPrefs.jsx`, `src/components/OnboardingSheet.tsx` and `ClimbMatch.jsx`.
