# Map link reader

A maps app's Share button often gives a short link with no location visible in it. This part follows that link to the full one, so a crew's meet-up spot can be read from it. It is the background function `resolve-map-link`.

## What it does

It takes a Google or Apple Maps short link and returns the full link it points to. The app then reads the latitude and longitude from the full link and saves only those two numbers.

## Step by step

1. A crew organizer pastes a link or coordinates into the meet-up box.
2. The app tries to read it. A full link or typed coordinates need no help.
3. A short link is sent to `resolve-map-link`. The crew must be saved to the account; otherwise the app says to paste coordinates.
4. The function requires a signed-in climber.
5. It checks the link: https, at most 500 characters, and a short-link host (`maps.app.goo.gl`, `goo.gl/maps`, or `maps.apple`).
6. It counts against the limit of 40 links an hour per climber.
7. It requests the link without following redirects automatically, and reads only where it points.
8. Each next step must be another short link or a Google or Apple Maps address. At most 5 steps, 6 seconds each.
9. It returns the full link.
10. The app reads the point, saves it as the crew's meet-up position and, if the spot has no name, names it from the link or "Pinned spot".

## States and edge cases

| Case | What the climber sees |
|---|---|
| Link leads nowhere readable | "Couldn’t open that link just now. Try again, or paste the coordinates instead (47.5201, -121.8203)." |
| Text with no readable point | "Couldn’t read a location from that. Paste a Google or Apple Maps link to a dropped pin, or the coordinates (47.5201, -121.8203)." |

- The function's own answers: "Sign in required", "Not a Google or Apple Maps short link", "Too many links just now — try again in a while, or paste the coordinates.", "That link did not lead to a map", "Could not open that link just now".
- A full link that only carries a place id or an address has no coordinates and is refused by the app, never guessed.
- The limit fails closed: if its records cannot be read, the link is refused.

## Rules

- It is not a general web fetcher. Only the listed hosts are followed, only https, no username or password in the address, and only the standard port.
- The page's content is never read or returned.
- The link is not stored or logged.
- Signed-in climbers only.

## Reads and writes

- Sign-in accounts: to identify the caller.
- App health and settings: `edge_rate_events`, for the hourly limit (the climber's id is stored only as a hash).
- Map link services: Google and Apple's short-link servers.
- The function writes nothing about the crew. The app saves the two numbers on the crew afterwards.

## What else changes

Every member of the crew gets buttons to open the meet-up point in Google Maps or Apple Maps.

## Limits and known gaps

- A change in how Google or Apple build their links would make this refuse them.
- A failure is written to the function log by error name only.
- Deploying it is done by hand, with the gateway's sign-in check on.

## Where the code is

- `supabase/functions/resolve-map-link/index.ts` – `isShort`, `isMaps`, the handler.
- `supabase/functions/_shared/ratelimit.ts` – `allow()`.
- `lib/db-crews.js` – `resolveMapLink()`.
- `lib/meetPin.js` – `parseMapsLink()`, `parseCoordPair()`.
- `lib/CrewCard.jsx` – `applyPin`.
