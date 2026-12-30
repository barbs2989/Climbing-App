# Sign-in

This is the code that knows who is using the app. It creates accounts, signs climbers in and out, resets passwords, sends email codes and saves the profile row. The sign-in service itself is run by Supabase, which keeps the accounts and passwords; this code talks to it. The screen that climbers see is `lib/AuthModal.jsx`.

## What it does

**`lib/auth.js`: the actions.**

- `signUp(email, password, name, termsVersion, captchaToken)` and `signIn(email, password, captchaToken)`.
- `signInWithGoogle()`, `signInWithApple()` and `signInWithProvider(provider)`: leave the app for Google or Apple and come back.
- `useOAuthProviders()`: asks the project which of those are switched on. `null` means not known yet; a failed answer means none, so a button is never shown by guesswork.
- `signOut()`: signs out of this device whatever the network does.
- `markGuest(on)` and `wasGuest()`: remember "View as guest" for this browser tab only.
- `requestPasswordReset(email, captchaToken)` and `updatePassword(password)`.
- `usePasswordRecovery()` and `endRecovery()`: know that the page was opened from a reset link.
- `sendEmailCode(email, captchaToken)` and `confirmEmailCode(email, code)`: prove that the climber can read their inbox. A code never creates an account.
- `inboxProofAt(session)` and `inboxProofFresh(session)`: when the inbox was last proved, and whether that is under 30 minutes ago (`INBOX_PROOF_WINDOW_MS`).
- `getProfile(id)`: your own full profile row. `saveProfile(id, fields)`: changes it and refreshes everything that shows profiles.
- `refreshProfileReadsOnSignIn()`: reads open profiles again when a guest signs in, because a signed-in climber may see more of them.
- `appRedirect()`: the address that email links and Google or Apple come back to. `VITE_PUBLIC_URL` replaces it when set.
- `rememberEmail(e)` and `recallEmail()`: keep the last email on the device so the form is filled in. The password is never kept.

**`src/AuthContext.tsx`: who is signed in.** `AuthProvider` wraps the app and listens once for sign-ins and sign-outs. `useAuth()` and `useSession()` give the answer to any screen. A session has three values: not read yet, signed out, or signed in.

**`lib/sessionUid.js`.** `sessionUid()` gives the signed-in account's id from the device, without asking the network, or `null`.

**`lib/captcha.jsx`: the "are you a person" check.** `Turnstile` draws Cloudflare's check. It is off unless `VITE_TURNSTILE_SITE_KEY` is set, and then nothing is drawn or loaded.

## Step by step

**Creating an account.**

1. A device that remembers no email opens on "Create your account". One that does opens on "Welcome back".
2. The climber gives a display name, the email twice, a password, and ticks two boxes: 18 or older, and agreeing to the Terms and Community Guidelines.
3. The app suggests a fix for common misspellings, such as gmial.com.
4. `signUp` sends the details and the version of the terms shown.
5. The database makes the profile row, records that version, and turns waiting crew invitations for a confirmed email into real ones.
6. If a session comes back, the climber is in. If not: "Account created — check your email to confirm, then sign in."

**Signing out.**

1. The guest mark is cleared.
2. Phone notifications are turned off for this device. This may take 3 seconds at most.
3. The service is told. If it cannot be reached, the session is dropped from the device anyway.
4. Everything remembered about the climber is cleared from memory. Public catalog answers stay.

**Resetting a password.**

1. "Forgot password?" sends the email. The answer never says if an account exists: "If that email has an account, a reset link is on its way. The link opens ClimbMatch and asks for a new password."
2. The link signs the climber in. The app notices it came from a reset link and shows "Choose a new password" before anything else.
3. `updatePassword` saves it: "Password updated. This is the one to use next time you sign in."

**Verifying an email.** On Profile, "Email me a code" sends a one-time code. Typing 6 to 10 digits, or tapping the link in the email on this device, proves the inbox. `verify_my_email` in the database then records the ✓. It checks the same 30 minutes itself.

**Deleting an account.** Settings calls `deleteMyAccount()` in `lib/db-admin.js`. Only after that works does it call `signOut()` and say "Your account has been deleted."

## States and edge cases

- **Not known yet.** While the stored session is being read, screens can tell "loading" from "signed out".
- **Guest.** "View as guest" lets a visitor browse climbs, areas and other public pages. It lasts through a reload of the tab; the next visit starts at sign-in again. A guest is asked to sign in to message, join or start crews, read vouches, share a rating, comment, flag a detail, send edits, add photos or topos, pin areas to an account, and check in at a base. A guest also sees less of other climbers' profiles: `lib/profileCols.js` leaves out home area, availability, gender, skills and more.
- **No profile row.** `getProfile` returns `null` for "no row". Any other failure throws, so a failed read is never taken for an empty profile and saved over.
- **Slow service.** Most requests are cut off after 25 seconds. Sign-in requests are not, because cutting one off could end the session.
- **No sign-in service in the build.** Sign-in calls answer "Accounts are not available in this build."
- **An email already registered.** "That email already has an account — sign in instead."
- **Google and Apple.** If neither is on, no buttons show. If one is on, both show and the other says "coming soon".

## Rules

- New passwords need 8 characters: "Use at least 8 characters." Signing in does not check this, so older, shorter passwords still work.
- Refusals: "Email and password are required.", "You must be 18 or older to create an account.", "Agree to the Terms of Service and Community Guidelines to create an account.", "The two email addresses don't match.", "Complete the security check first."
- A banned account is told: "This account has been banned by ClimbMatch Safety for breaking the Community Guidelines, so it can’t sign in."
- A climber can read their full profile row only through `my_profile`, and change only their own. A suspended or banned account cannot edit its profile.
- The database limits usernames: one change, within 7 days of first setting it.
- No climber can make themselves an admin or reviewer.
- Code failures: "That code didn’t work. Check it, or send a new one.", "Too many codes requested. Wait a while, then try again.", "We can’t email codes to this address yet — email sending is still being set up."

## Reads and writes

| Place | Use |
|---|---|
| Supabase sign-in accounts (`auth.users`) | Create accounts, sign in and out, passwords, codes |
| `/auth/v1/settings` on the project | Which sign-in services are on |
| `profiles` | Save your own row; read it through the function `my_profile` |
| Cloudflare Turnstile (`challenges.cloudflare.com`) | The person check, only when a site key is set |
| Google and Apple | Only when switched on in the project |
| The device: `climbmatch-auth`, `cm_email`, `cm_guest` | The session, the last email, the guest mark |

No file store or background function is called.

## What else changes

- A new account makes a row in `profiles`, stamps `terms_accepted_version`, and can add `crew_members` rows from `crew_email_invites`.
- `saveProfile` refreshes 22 kinds of remembered answers, including partner cards, ranks and the desk.
- Signing out ends this device's phone notifications and closes those already on screen.

## Limits and known gaps

- `saveProfile` returns no error if no row matched, so a missing profile row would look like a saved one.
- The person check is not set in the live site's deploy settings (`.github/workflows/deploy.yml`), so it is off there.
- Linking two accounts is mentioned at the end of `lib/auth.js`, with no code behind it.
- Trip-pack copies on the device are not cleared at sign-out (see Offline maps and catalog).
- Not confirmed: which of Google and Apple are switched on, whether new emails are confirmed without a message, and whether reset emails reach everyone. Those are settings in the sign-in service.
- Not confirmed: whether signing out also ends sessions on the climber's other devices. The code asks for the service's default.

## Where the code is

- `lib/auth.js`, `src/AuthContext.tsx`, `lib/sessionUid.js`, `lib/captcha.jsx`: this part.
- `lib/AuthModal.jsx`: the sign-in screen and its words. `lib/VerifyEmailPanel.jsx`: the email code.
- `lib/supabase.js`: the connection, the time limits and `RECOVERY_LINK`.
- `src/components/DeleteAccountConfirm.tsx`: the delete question.
- `ClimbMatch.jsx`: decides when the sign-in screen shows.
