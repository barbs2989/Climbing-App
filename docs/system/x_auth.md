# Sign-in accounts

This is the sign-in service (Supabase Auth): it keeps the accounts, checks passwords, keeps people signed in and sends the emails for codes and password resets.

## What it does

**What an account holds**, as far as the app uses it:
- an id, which every profile and other row points at;
- the email address and password;
- the display name and the Terms version given at sign-up;
- when the email was marked confirmed;
- a ban date, set when ClimbMatch Safety bans the account.

**Ways to sign in**
- **Email and password.** The main way.
- **Apple and Google.** The app asks the service which are switched on. If neither is, neither button shows. If only one is, both show and the other says "coming soon".
- **A code or link by email.** Used to prove you can read your inbox (the ✓). It never creates an account.
- **View as guest.** Not an account: you browse without signing in.

**The sign-in screen** is the first screen. A new visitor lands on "Create your account", a returning one (whose email this device remembers) on "Welcome back". It has Forgot password, the legal links and "Accessibility — report a problem".

## Step by step

**Creating an account**
1. Enter a display name, email twice, and a password of at least 8 characters.
2. Tick "I am 18 or older." and agree to the Terms of Service and Community Guidelines.
3. The service creates the account.
4. The database makes a profile, records the Terms version, and turns any crew invitations waiting for that email into invites.
5. If no session comes back, the app says "Account created — check your email to confirm, then sign in."

**Signing in.** Email and password. The email is remembered on the device; the password never is.

**Forgot password**
1. Enter your email. The message is the same whether or not an account exists.
2. The link opens the app, signed in, on "Choose a new password".

**Verifying your email**
1. Profile, "Verify your email", "Email me a code".
2. Type the 6 to 10 digit code, or tap the link.
3. The database accepts it only if the proof is under 30 minutes old (`verify_my_email()`), and records the ✓.

**Signing out**
1. This device stops receiving the account's push notifications (waits at most 3 seconds).
2. The session is ended. If the service cannot be reached, the device forgets the session anyway.
3. Cached personal data is cleared. The public catalog stays.

**Deleting an account**
1. The app calls `delete-account` with a confirmation.
2. It deletes your files, your contributions except approved field edits (which are kept without your name), your pending GPS tracks, and crew invitations for your email.
3. It deletes the account. The database removes the linked rows.

## States and edge cases

- A session is saved on the device and renewed automatically, so you stay signed in.
- While the saved session is being read, the app does not yet treat you as signed out.
- Signing up with an address that already exists says "That email already has an account — sign in instead."
- The two email boxes must match. Common misspelled mail domains get a "Did you mean" suggestion.
- A banned account: "This account has been banned by ClimbMatch Safety for breaking the Community Guidelines, so it can't sign in."
- Too many codes: "Too many codes requested. Wait a while, then try again."
- If sending email is not set up for an address: "We can't email codes to this address yet — email sending is still being set up."
- "View as guest" is remembered for that browser tab only.
- A security check (Cloudflare Turnstile) appears on these forms only if a site key is set.

## Rules

- You must be 18 or older and accept the Terms to create an account.
- The password rule is 8 characters for new passwords. Signing in does not check length.
- The app's database rules identify you by your session. A guest has none.
- Only database functions can read account emails for others: the admin lists of feedback and requests.
- A ban sets the ban date 100 years ahead. Reinstating clears it. A suspension does not touch sign-in; it makes the account read-only.
- An admin account cannot delete itself.

## Reads and writes

- The sign-in service: create, sign in, sign out, reset, change password, email codes.
- Triggers on a new account write `profiles` and `crew_members`.
- `verify_my_email()` reads the session and writes `verification_records`.
- Background functions read the caller's account to check who is asking: `delete-account`, `notify-safety-report`, `notify-accessibility-report` among them.

## What else changes

- Signing in refreshes profile reads, since signed-in climbers see more columns.
- If a session ends without a sign-out, the browser drops its push subscription.
- Deleting an account removes its profile and what hangs off it. Reports the person filed remain without their name.

## Limits and known gaps

- With auto-confirm, an account's email may belong to someone else; only the ✓ shows it was proven.
- No screen changes an account's email. The password changes only through the reset link.
- Not confirmed: the live settings: auto-confirm, which outside sign-ins are on, email sending, session length.

## Where the code is

- `lib/auth.js`: `signUp()`, `signIn()`, `signOut()`, `requestPasswordReset()`, `updatePassword()`, `sendEmailCode()`, `confirmEmailCode()`, `useOAuthProviders()`, `usePasswordRecovery()`
- `lib/AuthModal.jsx` (the sign-in screen)
- `lib/VerifyEmailPanel.jsx`, `lib/captcha.jsx`, `lib/supabase.js`
- `src/AuthContext.tsx`
- `supabase/functions/delete-account/index.ts`
- `SUPABASE_FUNCTIONS.sql`: `handle_new_user()`, `claim_crew_email_invites()`, `stamp_policy_acceptance()`, `verify_my_email()`, `set_account_standing()`
