# Profiles

These five database tables hold what a climber says about themselves: the profile, the résumé, their preferred conditions, an emergency contact, and whether their email has been verified.

## What it does

**`profiles`: one row per account.** Its `id` is the sign-in account's id.

| Group | Columns |
|---|---|
| Who | `username` (no two alike), `name`, `bio`, `avatar`, `photos`, `photo_alts` (photo descriptions), `location`, `home_place_id` (home town from a list), `gender`, `pronouns` |
| Climbing | `disciplines`, `sport_grade`, `trad_grade`, `boulder_grade`, `climb_grades` (other grade ladders), `level`, `climbing_since`, `hiking_speed_ft_hr`, `certifications`, `cert_expiry`, `skills`, `skill_practiced`, `belay_devices` |
| When free | `availability`, `avail_week`, `free_until` |
| Privacy switches | `show_name`, `photos_public`, `resume_public`, `show_on_ranks`, `discoverable`, `mutuals_visible`, `requests_from`, `crew_invites_from`, `trip_reports_default` |
| System | `created_at`, `is_admin`, `is_reviewer`, `terms_accepted_version`, `terms_accepted_at`, `username_set_at`, `username_changes`, `account_type`, `primary_account_id`, `pinned_states` |

Allowed values and starting values:
- `show_name` starts off. `photos_public`, `resume_public`, `show_on_ranks`, `discoverable` and `mutuals_visible` start on.
- `requests_from` (who may send a friend request): `everyone` (start), `friends_of_friends`, `nobody`.
- `crew_invites_from`: `everyone` (start), `friends`, `nobody`.
- `trip_reports_default`: `public` (start), `friends`, `private`.
- `level`: `Beginner`, `Intermediate`, `Advanced`, `Expert`.
- `gender`: `woman`, `man`, `non_binary`, `genderqueer`, `genderfluid`, `agender`, `two_spirit`, or empty.
- `pronouns`: one to four of `she_her`, `he_him`, `they_them`, `ze_hir`, `ze_zir`, `xe_xem`, `ey_em`, `fae_faer`, `any`, or empty.
- `availability`: `weekends`, `weekday_am`, `weekday_pm`, `flexible`. `avail_week`: the 14 morning and afternoon slots of a week.
- `climbing_since`: 1930 to 2100. `hiking_speed_ft_hr`: 100 to 6,000.

Three columns are filled by the database itself: `public_name` (the name only if `show_name` is on), `public_photos` and `public_photo_alts` (only if `photos_public` is on). Other people read these, not the originals.

**`climber_resumes`: one optional résumé per account.** `headline` (up to 200 characters), `conditioning` (up to 400), `courses` (up to 60), `climbs` (up to 400), `hidden_logs` (logged climbs left off, up to 2,000), `updated_at`.

**`profile_condition_prefs`: one per account.** `prefs` holds the conditions a climber likes, under 2,000 bytes.

**`profile_emergency_contacts`: one per account.** `name` (1 to 80 characters) and `phone` (3 to 32). No screen reads or writes this table today.

**`verification_records`: one row per account and type.** `verification_type` is `email`, `member_club` or `guide_certified`. `status` is `pending` (start), `verified` or `expired`. Also `verified_at`, `expires_at`. The ✓ beside a name comes from a verified `email` row.

## Step by step

**A new account**
1. The sign-in service creates the account.
2. The database makes the `profiles` row, with the display name typed at sign-up, or `Climber`.
3. It records the version of the Terms the app showed.

**Editing a profile**
1. The app reads your full row through `my_profile()`, which returns only your own.
2. If that read fails, the app treats it as a failure, not an empty profile, so a save cannot wipe what you had.
3. Saving sends the changed columns. A switch that fails to save flips back and says so.

**Adding a profile photo.** The file goes to the `topo-photos` store, then its address is saved in `avatar` or `photos`. Removing it clears the column first, then the file.

**Verifying your email**
1. The app emails a code.
2. You type it, which signs you in again with proof you can read that inbox.
3. `verify_my_email()` checks the proof is under 30 minutes old and writes the `verified` row.

**Saving a résumé** writes the whole row. The app cuts the headline at 200 characters and conditioning at 400.

## States and edge cases

- A username can be changed once, within 7 days of being set. After that: "your username is locked — contact support to change it". It cannot be removed.
- A name check ignores capital letters, so two usernames cannot differ only by case.
- An account with no profile row yet reads as empty, not as an error.
- A climber who turns off "show name" shows a username to others.
- A suspended or banned account cannot change its profile or résumé.
- A missing résumé, preference or contact row simply means none.

## Rules

**Who can read a profile.** The row rule: a guest can read any profile row; a signed-in climber can read their own and anyone who has not blocked them. A second, per-column rule limits which columns come back:

| Reader | Columns |
|---|---|
| Guest and signed in | `id`, `username`, `public_name`, `avatar`, `bio`, the three main grades, `disciplines`, `level`, `climbing_since`, `created_at`, `show_name`, `photos_public`, `public_photos`, `public_photo_alts`, `resume_public`, `show_on_ranks`, `is_admin`, `is_reviewer` |
| Signed in only | `location`, `availability`, `avail_week`, `free_until`, `gender`, `pronouns`, `climb_grades`, `hiking_speed_ft_hr`, `discoverable`, `certifications`, `cert_expiry`, `skills`, `belay_devices`, `skill_practiced` |
| Owner only (through `my_profile()`) | everything else, including `name` and `photos` |

**Who can change.** You, your own row. A trigger (an automatic database step) stops anyone but an admin changing `is_admin` or `is_reviewer`: "only an admin can change is_admin or is_reviewer". An admin makes reviewers with `set_reviewer()`, which is logged.

| Table | Read | Add and change | Delete |
|---|---|---|---|
| `climber_resumes` | owner; everyone if `resume_public` is on | owner | owner |
| `profile_condition_prefs` | owner | owner | owner |
| `profile_emergency_contacts` | owner | owner | owner |
| `verification_records` | owner | owner may add only `pending`, and may never set `verified` | nobody |

Others learn only who has a ✓, through `verified_user_ids()`, for signed-in callers, up to 500 at a time.

## Reads and writes

- `profiles`: read by nearly every screen that shows a person, by partner search, leaderboards, groups and crews; written by setup, Edit profile, Settings and availability.
- `climber_resumes`: read and written by the résumé screens.
- `profile_condition_prefs`: read and written by the conditions preferences.
- `profile_emergency_contacts`: only read by the data export.
- `verification_records`: written by `verify_my_email()`; read for your own status and for ✓ marks.
- Photos go to the `topo-photos` bucket.

## What else changes

- Turning off `discoverable` removes you from partner search.
- `trip_reports_default` is copied onto each new logged climb. Changing it asks whether to change earlier reports too.
- `requests_from` and `crew_invites_from` are enforced when someone tries to send a request or invite.
- Availability changes what partner matching and crew scheduling show.
- Deleting an account deletes the profile, résumé, preferences, contact and verification rows. The profile deletion in turn removes much else that points at it (messages, crews you created, comments, topos).
- An admin account cannot delete itself in the app.

## Limits and known gaps

- Looks wrong: `profile_emergency_contacts` has a table and rules but no screen or code uses it (only `lib/dataExportTables.js`, line 20).
- A block hides your profile from the blocked climber only while they are signed in. Signed out, the public columns are readable.
- Nothing sets `member_club` or `guide_certified` to verified in the app code read for this page.
- Not confirmed: what `account_type` and `primary_account_id` are used for today.

## Where the code is

- `lib/auth.js`: `getProfile()`, `saveProfile()`
- `lib/db-profile.js`: `useMyCondPrefs()`, `saveMyCondPrefs()`, `useClimberResume()`, `saveClimberResume()`, `isUsernameFree()`
- `lib/db-social.js`: `verifyMyEmail()`, `useVerificationRecords()`
- `lib/db-photos.js`: `uploadProfilePhoto()`, `removeProfilePhoto()`, `removeProfileAvatar()`
- `lib/db-crews.js` (reads `verified_user_ids`)
- `SUPABASE_SCHEMA.sql`; `SUPABASE_FUNCTIONS.sql`: `handle_new_user()`, `profiles_username_lock()`, `prevent_self_admin()`
- `supabase/migrations/0435_profiles_column_privileges.sql`
