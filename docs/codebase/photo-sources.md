# Where route photos can legally come from

Researched 2026-12-17 (owner note: "Are there any places online where we can legally use photos of routes?"). This is research, not legal advice; nothing here is shown in the app (no-sources rule). Nothing was built: the app's own climbers' uploads stay the primary source, and every outside source below needs a per-file license check and a credit line that we do not currently have a surface for.

## Usable, per file
| Source | Terms | How to use it |
|---|---|---|
| **Wikimedia Commons** | Free licenses only (CC BY, CC BY-SA, CC0, public domain); NC-only files are not allowed on Commons. Credit required for BY / BY-SA. | MediaWiki API `imageinfo` with `iiprop=extmetadata` returns license, author, credit per file. Store license + author with the photo. BY-SA share-alike applies to adaptations of the photo, not to the app. |
| **Flickr (CC-licensed)** | Search API `license` param. Safe set: CC BY, CC BY-SA, CC0, Public Domain Mark. Exclude every NC and ND license. | Per-photo license can be changed by the owner; re-check at import and keep the owner's name. |
| **US federal land agencies (NPS, USFS, BLM, USGS)** | Works of federal employees are public domain. NPS: no copyright symbol or a non-NPS credit means do not assume; some park galleries mix copyrighted images. NPS museum collections have their own policy. | Use only images credited to the agency/staff. USFS and BLM post theirs to Flickr (check the license shown there). |
| **Unsplash / Pexels** | Free to use, but generic scenery, almost never a named route. | Fine as decoration only, never as "the route". |

## NOT usable
- **Mountain Project, theCrag, 27 Crags, guidebook and club sites, Instagram**: contributors keep copyright and give the site a non-exclusive license to display it. onX told OpenBeta (2024) that the license does not extend to any other platform. Scraping or hotlinking is out.
- Any **NC / ND** licensed photo. Any photo found by image search with no license.

## What we recommend
1. Keep user uploads (`contributions` kind `photo`, `topo-photos` bucket) as the main source; make sure the upload sheet's terms say the uploader owns the photo (or has permission) and grants ClimbMatch a license to show it.
2. If outside photos are ever added, add Commons/Flickr-CC/federal only, store `license`, `author`, `origin_url` per photo, and show author + license under it. Owner approval needed, since it changes the app (credit line on screen).

Sources: Wikimedia Commons "Reusing content outside Wikimedia" and "Commons:Licensing"; mediawiki.org Content reuse; nps.gov photo gallery and museum image pages; doi.gov/copyright; fs.usda.gov photo pages; EFF 2021 OpenBeta article; gripped.com "Mountain Project Replies to Open Beta Copyright Issues".
