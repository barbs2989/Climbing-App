# iPhone app build

The iPhone app is the same web app placed inside a native shell (a tool called Capacitor) so it can go to the App Store. It is built by hand. A merge does not update it.

## What it does

- Builds a copy of the web app made for the shell.
- Copies it into the Xcode project (Apple's app-building tool) in `ios/`.
- The app is named ClimbMatch, id `com.climbmatch.app`, version 1.0, build 1, for iOS 15.0 and later.

## Step by step

1. Run `npm run build:native`.
2. It builds with `vite.native.config.js` into `dist-native/`, using the settings in `.env.native` plus the database address and key from the local environment files.
3. It runs `cap sync ios` through `scripts/cap.mjs`, which copies the build into the project. That tool needs Node 22; on an older Node a Node 22 is fetched for the one command.
4. Run `npm run ios:open` to open Xcode.
5. In Xcode: choose the signing team, archive and upload to App Store Connect.

Differences from the website build: files are served from the root, output goes to a separate folder so it cannot be published to the website, and no source maps are included.

## States and edge cases

Inside the app:

- Links it hands out and account emails point to the public website, because the app's own address cannot be opened by anyone else.
- Links to other sites open outside the app.
- Offline support from the website's service worker does not apply; a failed registration is ignored.
- Phone notifications report "unsupported".
- Google and Apple sign-in would need a link back into the app first. Email sign-in works.

## Rules

- Permission messages explain location (while using the app), camera, microphone (filmed videos in chat) and the photo library.
- The privacy manifest declares no tracking. It must agree with the Privacy Policy and the store's privacy answers.
- The app id must match the one registered with Apple.
- In the agent team, changes under `ios/` or the Capacitor settings wait for the owner.
- Apple can reject an app that is only a website in a frame.

## Reads and writes

- Reads the repository and local environment files.
- Writes `dist-native/` and the copied files under `ios/App/App/public` (both ignored by git).
- The running app uses the same database as the website.

## What else changes

Nothing on the website. Database changes reach installed apps at once, while their screens stay as built until a new version is released, so older apps must keep working against the newer database.

## Limits and known gaps

- No workflow builds or checks it.
- The project notes say the build has been synced on the owner's Mac but never compiled, because it has no full Xcode.
- Crash reports from the app are stored, but the team does not start on them, and without source maps they cannot be traced to a line.
- Push notifications for the app need an Apple key from the developer account and are not built.
- Not confirmed: whether any version has been submitted to Apple.

## Where the code is

- `capacitor.config.json`, `vite.native.config.js`, `.env.native`, `scripts/cap.mjs`.
- `ios/App/App/Info.plist`, `ios/App/App/PrivacyInfo.xcprivacy`, `ios/App/App/Assets.xcassets`.
- `package.json` – `build:native`, `ios:open`.
- `lib/auth.js` – `appRedirect()`; `lib/push.js` – `pushSupport()`.
- `docs/native-ios.md`.
