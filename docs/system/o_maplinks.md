# Map link services

When someone presses Share in Google Maps or Apple Maps, the link they get is short and holds no position. This part is the two companies' link servers, which say where a short link leads. We ask them so that a crew's meet-up spot can be read from a pasted link.

## What it does

The map lists no fixed addresses for this part, because the address is whatever link was pasted. Only these are accepted:

| Address | Role |
| --- | --- |
| `maps.app.goo.gl` | Google short link |
| `goo.gl` (paths starting `/maps`) | Older Google short link |
| `maps.apple` and addresses ending `.maps.apple` | Apple short link |
| `maps.apple.com`, Google Maps addresses | Accepted only as the end of the trail; they are never opened |

**What we send:** the link itself, as a plain request with the label "ClimbMatch-link-expander/1.0". No name, account or other detail of the climber goes to Google or Apple. The request comes from our server, not from the climber's device.

**What we read back:** only the address the link redirects to. The page's content is never read.

## Step by step

1. In a crew's meet-up step, the organiser pastes a link or a coordinate.
2. The app reads it on the device. A full link or a coordinate needs no server.
3. A short link is sent to the background function `resolve-map-link`.
4. The function checks that the climber is signed in and that the link is an allowed short one.
5. It follows the redirect by hand, at most 5 steps, 6 seconds each.
6. When it reaches a Google or Apple Maps address, it returns that address.
7. The app reads the position out of it and saves only the latitude and longitude on the crew. If the spot had no name, it takes the link's name, or "Pinned spot".

## States and edge cases

- Not signed in: refused.
- Not an allowed short link, or longer than 500 characters: refused.
- More than 40 links in an hour: "Too many links just now — try again in a while, or paste the coordinates."
- A redirect to any other site, or no redirect: "That link did not lead to a map".
- What the climber sees when it fails: "Couldn’t open that link just now. Try again, or paste the coordinates instead (47.5201, -121.8203)."
- A crew not saved to an account: "A short link can only be opened for a crew saved to your account." followed by the advice to paste coordinates.
- A link that opens but holds no position: "Couldn’t read a location from that." with advice to paste a dropped-pin link or coordinates.
- Nothing is cached.

## Rules

- The function must never become a general page fetcher: only secure `https` links, only the allowed hosts, no passwords or unusual ports in the address.
- Nothing about the link is stored or logged.
- No key is needed for Google or Apple here, and no charge appears in the code.

## Reads and writes

Calls the background function `resolve-map-link`, which writes only to the limit counter `edge_rate_events`. The app then saves `crews.meet_lat` and `crews.meet_lng`.

## What else changes

Every crew member gets both Google and Apple map links built from the saved position.

## Limits and known gaps

- If Google or Apple change how short links redirect, pasting coordinates still works.
- The team manager on the owner's Mac does not test these addresses; the map gives this part no probe.
- Not confirmed: any limit the two companies put on these requests.

## Where the code is

- `supabase/functions/resolve-map-link/index.ts`
- `lib/meetPin.js`: `parseMeetPin()`, `parseMapsLink()`
- `lib/db-crews.js`: `resolveMapLink()`
- `lib/CrewCard.jsx`: `applyPin`
