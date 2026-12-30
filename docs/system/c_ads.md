# Ads

This holds the two advertisement slots on the website's climb pages. They are switched on only when the site is built with an ad account's id. Without one nothing is drawn: no box, no label, and no request to the ad network. The same file also makes the website's side panels move with the page.

## What it does

**The two slots, in `lib/Ads.jsx`**

- `SideAd` is a tall ad, 160 by 600 pixels, last in the left panel.
- `RailAd` is a wider one, 300 by 600, last in the right panel, under the climb's map.
- Both carry a small label, "Advertisement". Both are drawn at true size, though the website around them is enlarged by 10%.

**The switches**

- `ADS_CLIENT` is the ad account id the site was built with. `ADS_ON` is true when there is one.
- `adPreviewOn()` is true only on a programmer's own machine with `?ads=preview` in the address. It draws grey boxes with the size written in them. A published build can never do this.
- `adsActive()` is true for either.

**The side panels**

- `useRailFollow()` makes a panel move up with the page instead of having its own scroll bar. With an ad in it, the panel stops when the ad reaches the top, so the ad stays in view. Without one, it stops when its last card shows.
- `FollowColumn` is a panel column that always does this.
- `LeftColumn` does it too, except on an area page, where the list of areas scrolls on its own.

## Step by step

1. `ClimbMatch.jsx` asks whether this page carries ads. It does when `adsActive()` is true, the Climbs tab is open, a climb is open, and no other full page covers it.
2. If the window is wide enough, it draws the slot in each panel.
3. The first slot to appear adds one script to the page, from `pagead2.googlesyndication.com`, with the ad account id in its address. It is added once, however many slots there are.
4. Each slot then asks the network, once, to fill it.
5. The network's own script chooses and draws the ad.

**Turning ads on** is a build setting, not a switch in the app. `.github/workflows/deploy.yml` passes three values to the build: `VITE_ADSENSE_CLIENT`, `VITE_ADSENSE_SLOT_SIDE` and `VITE_ADSENSE_SLOT_RAIL`.

## States and edge cases

- **No account id:** nothing is drawn or loaded anywhere.
- **Window under 1,280 px wide:** no ad. That covers phones, most tablets and small laptop windows.
- **Window under 764 px tall:** the left ad is not drawn, because its foot would be cut off. The right one still can be.
- **Any page that is not a climb** (Home, crews, an area, a profile): no ad.
- **The script is blocked or has not arrived:** the slot stays empty under its label. Nothing else on the page is affected.
- **Offline:** the same. The slot stays empty.
- **A guest and a signed-in climber** are treated alike. The code has no paid or ad-free account.
- **Changing the window's size** or scrolling moves the panels again at the next frame.

## Rules

- No ad is drawn on a phone-width screen.
- This code hands the network the account id, the slot ids and the slot sizes. It passes no name, email or account.
- When ads are on, the Privacy Policy gains a sentence. It says climb pages on the website carry Google AdSense ads, that Google may set cookies and read your browser type and rough location, and that we do not hand it your account details.
- The file's own note says to raise `POLICY_VERSION` in `lib/policy.js` when ads are switched on. That is a step for a person. It does not happen by itself.
- When ads are on, the build leaves out the rule that limits which sites' scripts may run (in `scripts/lib/vite-csp.mjs`). The other browser safety rules stay.

## Reads and writes

- **Tables, file stores, background functions:** none.
- **Outside service:** `pagead2.googlesyndication.com`, Google's ad network. It is contacted only when an account id is set and a slot is drawn.

## What else changes

- The Privacy Policy text, through `ADS_ON` in `lib/LegalView.jsx`.
- The website's safety rule about scripts, as above.
- The panel movement works with or without ads. It is also used for the website's ordinary side panel in `lib/DesktopShell.jsx`.

## Limits and known gaps

- Only climb pages carry ads. Adding a page means changing `_isAdPage` in `ClimbMatch.jsx`.
- There is no message when an ad does not load, and no count of how many were shown.
- If the account id is set but a slot id is not, the slot is drawn with an empty id. The code does not check for this.
- A slot asks for one ad when it appears. This code never asks for a fresh one while it stays on screen.
- Not confirmed: whether an account id is set for the live site today. That is a setting outside the code.
- Not confirmed: what the network's script does once loaded, including which cookies it sets.

## Where the code is

- `lib/Ads.jsx`: everything above, with `AdSlot` and `askScript()` inside it.
- `ClimbMatch.jsx`: `_isAdPage` and the two panels.
- `lib/wideLayout.js`: the widths and heights, `useAdSideWidth()` and `useFullWidth()`.
- `lib/DesktopShell.jsx`: the right panel on other pages.
- `lib/LegalView.jsx`: the policy sentence.
- `scripts/lib/vite-csp.mjs` and `.github/workflows/deploy.yml`: the build side.
