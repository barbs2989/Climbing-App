# Ad network

The outside service that would fill the app's two advertisement spaces: Google's AdSense. The spaces are built, but they stay empty and invisible until a publisher account number is set.

## What it does

| Address | What we ask it | What we send |
| --- | --- | --- |
| `pagead2.googlesyndication.com` | The ad program, which then fills each space | Our publisher number in the address; each space carries its own unit number |

The app's own code sends nothing about the climber. The program itself runs inside the page and is Google's; what it collects or sends from there is outside our code.

There are two spaces, on route pages only, on the wide website only. A phone never draws an ad.

- A tall one (160 × 600) in the left panel, when the window is at least 1,280 wide.
- A larger one (300 × 600) at the bottom of the right-hand column.

Both are labelled "Advertisement" and stay in view as the page scrolls.

## Step by step

1. The build reads three settings: `VITE_ADSENSE_CLIENT` (publisher), `VITE_ADSENSE_SLOT_SIDE` and `VITE_ADSENSE_SLOT_RAIL` (the two spaces). They come from the repository's variables in the deploy workflow.
2. With no publisher number, nothing is drawn and nothing is requested.
3. With one, the first space to appear adds the program from `pagead2.googlesyndication.com` to the page. It is added once.
4. Each space then asks the program to fill it, once.

## States and edge cases

- Off: no box, no label, no request.
- The program is blocked or does not arrive: the space stays empty. No message is shown.
- On the developer's own machine, adding `?ads=preview` draws labelled grey boxes instead. This never works on the built site.
- Nothing is cached or stored by our code.

## Rules

- Which pages carry ads is decided in one place in the app; today that is an open route page.
- The privacy text reads the same on/off switch, so it mentions ads when they are on.
- Switching them on also needs the privacy policy's version number raised.
- With ads on, the built site's security rule drops its list of allowed program sources, because this program loads from many places.
- The publisher number is not a secret; it appears in the page. No key is needed.
- Ads would earn money rather than cost it. The repository states no amount or fee.

## Reads and writes

No table, file store or background function is used.

## What else changes

The side panels scroll up only as far as the ad's top, so the ad stays on screen. The security rule change applies to the whole built site, not only route pages.

## Limits and known gaps

- Only route pages have ad spaces.
- Looks wrong: `lib/Ads.jsx` lines 70-81 draw the word "Advertisement" whether or not anything fills the space, so a blocked or unfilled ad leaves a label over an empty gap.
- A failed load of the program is not tried again until the app is reloaded.
- Not confirmed: whether the repository variables are set today, so whether ads are live.

## Where the code is

- `lib/Ads.jsx`: `askScript()`, `AdSlot`, `SideAd()`, `RailAd()`, `ADS_ON`
- `ClimbMatch.jsx`: `_isAdPage`, which picks the pages
- `lib/LegalView.jsx`: the privacy wording
- `scripts/lib/vite-csp.mjs`: the security rule
- `.github/workflows/deploy.yml`: the settings
