# Captcha

A captcha is a small check that the one filling in a form is a person and not a program. Ours is an outside one called Turnstile, from Cloudflare. It is built into the sign-in form but does nothing until a key is set.

## What it does

| Address | What we ask it | What we send |
| --- | --- | --- |
| `challenges.cloudflare.com` | The captcha program, which draws a box and returns a one-time pass | Our public site key. The app adds nothing about the climber: no email or password |

The program runs in the climber's browser and talks to its maker itself; what it collects there is outside our code.

The box is asked in four places: sign in, sign up, "forgot password", and the panel that emails a code to verify an address.

## Step by step

1. The build reads `VITE_TURNSTILE_SITE_KEY`. With no value, nothing below happens and nothing is loaded.
2. With a value, opening one of those forms loads the program from `challenges.cloudflare.com`.
3. The box appears (dark theme). When the check passes it hands the app a pass.
4. The climber submits. The pass goes to the sign-in service (Supabase) along with the form.
5. The pass is good once. After every attempt, successful or not, the app draws a fresh box.

## States and edge cases

- Submitting without a pass: "Complete the security check first."
- The program does not load: "Couldn’t load the security check". The next try loads it again.
- The check itself fails: "The security check failed — try it again."
- A pass that expires is thrown away. The code notes it lasts about 5 minutes.
- Nothing is cached by the app.

## Rules

- Two settings must be switched on together: the secret key in the sign-in service's settings, and the site key in the build. With only the first, every email sign-in is refused. With only the second, the box shows but is ignored.
- The secret key never goes into the app.
- The privacy policy has to be updated when it is switched on, since the browser would then reach a new company.
- The automated tests sign test accounts in by password, so the code warns to check they still can.

## Reads and writes

The app reads and writes no table for this. The pass is sent with `signUp`, `signInWithPassword`, the password reset call and the emailed code. The team manager on the owner's Mac tries the program's address on `challenges.cloudflare.com` to see that it answers, even while the feature is off.

## What else changes

The built site's security rule already allows programs from this address.

## Limits and known gaps

- It is off on the live site as built by the repository: the deploy workflow sets no `VITE_TURNSTILE_SITE_KEY`.
- Not confirmed: whether captcha protection is on or off in the sign-in service's own settings.
- Not confirmed: price or limits. The code states none.

## Where the code is

- `lib/captcha.jsx`: `Turnstile()`, `loadTurnstile()`, `CAPTCHA_ON`
- `lib/AuthModal.jsx`: the three sign-in forms
- `lib/VerifyEmailPanel.jsx`: the email code
- `lib/auth.js`: `signUp()`, `signIn()`, `requestPasswordReset()`, `sendEmailCode()`
- `scripts/lib/vite-csp.mjs`: the security rule
- `.github/workflows/deploy.yml`: the build settings
