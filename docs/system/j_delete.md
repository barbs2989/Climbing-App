# Account deletion

This part deletes a climber's account and their data when they ask from inside the app. It is the background function `delete-account`.

## What it does

The climber taps Delete my account and confirms. The confirmation says it permanently deletes the account and everything they posted, and that it cannot be undone. Two things stay: safety reports other climbers filed, and route information they added to the shared catalog, without their name.

## Step by step

1. The app shows "Delete your account?" with Cancel and Delete.
2. Delete calls `delete-account` with the word `DELETE`.
3. The function reads who is calling from their sign-in. It never takes a user id from the request.
4. It refuses without the word `DELETE`.
5. It refuses an admin account.
6. It deletes their uploaded files in the `topo-photos` and `chat-videos` stores, inside their own folder.
7. Approved catalog edits are kept, with the author and their written reason removed.
8. Every other contribution of theirs is deleted: waiting and rejected edits, photos, votes and proposals.
9. By their email address: GPS tracks not approved are deleted. Approved tracks stay, renamed "Anonymous" with email, notes and device removed. GPS notification records and crew invitations sent to that address are deleted.
10. It deletes the sign-in account. Everything else tied to the account goes with it, or is unlinked, by database rules.
11. It reads the profile back. If it is still there, it reports failure.
12. On success the app closes Settings, signs out and says "Your account has been deleted."

## States and edge cases

- A guest sees "Stop browsing as a guest?" and only returns to sign-in. Nothing is called.
- Not signed in: "Sign in required".
- An admin: "An admin account can’t delete itself here — hand ClimbMatch Safety to another admin first."
- Any other failure: "Your account could not be deleted right now — nothing has been signed out. Try again in a moment." The climber stays signed in.
- With no database connection: "Deleting an account needs a connection to ClimbMatch."
- Files are removed in batches of up to 1,000, folder by folder, at most 50 rounds per folder.

## Rules

- A climber can delete only their own account.
- The app claims success only when the function answers that the account is deleted.
- The function accepts only POST. It is deployed with the gateway's sign-in check on.

## Reads and writes

- Profiles: reads `profiles` (the admin flag, then the read-back).
- Edits and review: `contributions` is updated and deleted.
- GPS tracks: `gps_submissions` and `gps_notifications`.
- Crews: `crew_email_invites`; crews the climber organized go with the account.
- Sign-in accounts: the account itself is removed.
- File storage: `topo-photos` and `chat-videos`.

## What else changes

The climber's messages, comments, trip reports, crews they organized and groups they created disappear for everyone else. Approved route information stays on route pages. An approved walk-in or route line stays on the map.

## Limits and known gaps

- The steps are not one transaction. A failure partway leaves earlier deletions done (for example, the files are gone but the account remains). The message does not say this.
- Nobody is emailed or alerted when a deletion fails; the reason is written only to the function log.
- Items keyed by email use the address on the account now. Anything sent under an older address is not matched.
- Deploying the function is done by hand.
- Not confirmed: which tables cascade and which only unlink, table by table.

## Where the code is

- `supabase/functions/delete-account/index.ts` – `removePrefix()` and the handler.
- `src/components/DeleteAccountConfirm.tsx` – the confirmation.
- `lib/db-admin.js` – `deleteMyAccount()`.
