# Sign in

This is how somebody gets into ClimbMatch: the loading screen, the sign-in screen, making an account, the guest way in, and choosing a new password.

## What it does

**The loading screen.** The logo, "ClimbMatch", "Find partners. Climb more." and a moving bar. The page itself draws it before any app code arrives, and the app draws the same one until it knows whether you are signed in.

**The sign-in screen** fills the window. It has four faces.

- **Create your account.** What a new visitor sees first. Boxes for display name, email, confirm email and password; two ticks ("I am 18 or older." and the agreement to the Terms of Service and Community Guidelines); *Create account*.
- **Welcome back.** What a returning visitor sees first, because this device remembers their email. Email, password, *Forgot password?*, *Sign in*.
- **Reset your password.** One email box and *Email me a reset link*.
- **Choose a new password.** Shown after opening a reset link. One password box and *Save new password*, then *Continue to ClimbMatch*.

Also on the first two:

- *Show* / *Hide* beside the password.
- "Did you mean …?" when an address looks mistyped, such as gmial.com. A tap puts in the corrected one.
- *Sign in with Apple* and *Continue with Google*, only when at least one of them is switched on at the sign-in service. The one that is off reads "coming soon".
- *View as guest*, in a build that allows it. The website's update job switches that on.
- A line about the Terms of Service, Community Guidelines and Privacy Policy, and *Accessibility — report a problem*. Each opens its page over the form. The arrow or the phone's Back closes it, and the form is as you left it: what you typed, the ticks, and the face you were on.
- A notice when you came from a shared link: "A climb was shared with you. Sign in, or View as guest, and it opens." (or "A list").

**The same form as a pop-up.** A guest who taps something that needs an account gets it in a box with a ✕, over the page they were on.

## Step by step

**Making an account.**
1. Fill in the boxes and both ticks, and press *Create account*. The form checks, in this order: email and password filled in, the age tick, the agreement tick, the two emails match, the password has at least 8 characters.
2. The sign-in service creates the login. The display name and the version of the terms you agreed to go with it.
3. The database makes a `profiles` row with that name, or "Climber" if you left it blank.
4. If the service wants the address confirmed first, you see "Account created — check your email to confirm, then sign in." and the form turns to *Sign in*.
5. Otherwise you are in, and the setup walk opens (see `docs/system/s_menu.md`).

**Signing in.**
1. Press *Sign in* or Enter.
2. On success the email is remembered on this device and the app opens. The pop-up closes and says "Signed in".
3. You stay signed in on this device. The session renews itself.

**A forgotten password.**
1. Tap *Forgot password?*, type the address, press *Email me a reset link*.
2. The answer is always "If that email has an account, a reset link is on its way. The link opens ClimbMatch and asks for a new password." It does not reveal whether the account exists.
3. The link opens the app already signed in, on *Choose a new password*.
4. Save it: "Password updated. This is the one to use next time you sign in." *Continue to ClimbMatch* opens the app.

**Going in as a guest.**
1. *View as guest* marks this browser tab as a guest and opens the app.
2. A reload of the same tab stays a guest. A new tab shows the sign-in screen again.

**Signing out** (Settings or the Menu).
1. The guest mark is cleared and this device stops getting phone notifications for the account (it waits at most 3 seconds for that).
2. The session is ended at the service. If that cannot be reached, it is removed from the device anyway.
3. What the app had loaded is forgotten, except the kinds of data it keeps for offline use. The last climber's profile, objectives, lists and groups go too, so *View as guest* in the same tab starts empty.

## States and edge cases

- **Busy:** the button shows "…" and cannot be pressed twice.
- **Address already used:** "That email already has an account — sign in instead." The form turns to *Sign in*.
- **Banned account:** "This account has been banned by ClimbMatch Safety for breaking the Community Guidelines, so it can't sign in."
- **Emails differ:** "The emails don't match yet." under the box while you type.
- **Any other refusal:** the sign-in service's own words are shown.
- **The app's code cannot be loaded:** the page reloads itself once. If it fails again within 30 seconds, or you are offline, the loading screen says "ClimbMatch could not load. Check your connection, then reload the page."
- **Reduced motion:** the bar on the loading screen stands still.
- **The Apple and Google check fails:** both buttons are left out.
- **A build with no database:** a different, simple form (`src/components/LoginScreen.tsx`) stands in. It creates no account; its reset page says plainly that no mail was sent. Its username must have at least 3 characters and no offensive words.

## Rules

- You must tick both boxes to make an account, by email, Apple or Google. The check for Apple and Google runs only on the *Create account* face.
- Passwords need 8 characters or more, for a new account and for a new password. Signing in does not check the length.
- The reset message never says whether an address is known.
- A security check by Cloudflare can be added to signing in, signing up and resetting. It is off unless a site key is set, and the update job does not set one. When it is on: "Complete the security check first."

## Reads and writes

- The database's sign-in service (Supabase Auth): sign up, sign in, sign out, reset email, new password, and which providers are on.
- `profiles`: a new row for each new account, written by the database function `handle_new_user`. Its username, photo and grades come later, in the setup walk.
- On the device: `climbmatch-auth` (the session), `cm_email` (the last address used), `cm_guest` (this tab is a guest), `climbmatch:boot-reload-at` (the one reload).
- `push_unsubscribe` and `push_subscriptions` on signing out.
- Outside services: Apple and Google only if switched on; Cloudflare's check at challenges.cloudflare.com only if switched on. No background function is called.

## What else changes

- A new account opens the setup walk and, once inside, Home's *First pitches* and *Finish setting up*.
- Signing in reads names and pictures of other climbers again, because a guest is allowed to see less.
- A shared climb or list link waits through sign-in and then opens.
- Resetting a password also proves you can read that mailbox; the app treats such a proof as fresh for 30 minutes.

## Limits and known gaps

- Display name is not required. An empty one becomes "Climber".
- There is no sign-in by emailed link on this screen, though the code for emailed codes exists in `lib/auth.js` for checking an address.
- Age is a tick only. No date of birth is asked.
- Not confirmed: whether the live sign-in service asks new accounts to confirm their address, and whether Apple or Google is on there. Both are settings outside this code.
- The Apple and Google buttons on the *Welcome back* face do not ask for the two ticks. Not confirmed: what the sign-in service does when somebody with no account uses them there.

## Where the code is

- `lib/AuthModal.jsx`: the real sign-in screen, its pop-up form and the new-password face. `emailTypo()` finds mistyped addresses.
- `src/components/LoginScreen.tsx`: the stand-in for a build with no database.
- `lib/BootSplash.jsx` and `index.html`: the loading screen and the one automatic reload.
- `lib/auth.js`: `signUp()`, `signIn()`, `signOut()`, `requestPasswordReset()`, `updatePassword()`, `useOAuthProviders()`, `usePasswordRecovery()`.
- `lib/captcha.jsx`: the optional security check. `lib/supabase.js`: the connection and the session's storage.
- `ClimbMatch.jsx`: `signedIn`, `sessionRestoring`, `linkArrival`, and which of these to draw. `signInLegal` is the legal page open over the form.
