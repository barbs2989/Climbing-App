# Route: Photos

The Photos tab shows every picture climbers have shared of this climb, and lets you add one. The System map also files topos here, meaning photos with the climb's line drawn on them. On screen, topos are viewed and drawn on the Overview tab.

## What it does

- **The heading** says "Photos · N".
- **+ Add photo** opens the add sheet.
- **Swipe or Grid**, when there are two or more photos. The tab opens on Swipe.
  - **Swipe:** one photo at a time, 292 pixels high, with a counter, the caption, "Photo by …" and a strip of small pictures. Dots appear when there are 12 photos or fewer.
  - **Grid:** all of them as small pictures.
- **Tapping a photo** opens it full screen with "Photo 2 of 9", Previous and Next.

**The opened photo** has:

- the caption, and "+ Add a caption" or "Edit caption" on your own photo;
- a chip to keep the photo on the device for offline use;
- Like, with the number of likes;
- "View full trip report →" when it came from a report;
- Remove on your own photo; Take down for ClimbMatch's moderators;
- Report on someone else's photo, with a list of reasons;
- comments, where you can also reply, like, and block a climber.

**Order of the photos:** trip-report photos and stored route photos first, then shared ones, then any a guest added during this visit.

**Topos (drawn on Overview).** A topo photo can be opened, zoomed, captioned and described for people who cannot see it. A line can have variations and markers, with a key for each. You can draw your own line, and see which other climbs are drawn on the same photo.

## Step by step

**Adding photos**

1. Tap "+ Add photo", then "Choose from camera or library". You can choose several.
2. You can describe each photo. Then tap "Add N photos"; the button reads "Adding…".
3. For each photo, `submitRoutePhoto()` first removes the location stored inside the file, then shrinks it so the longest side is at most 2,048 pixels. A photo already that size and under 1 MB is not shrunk.
4. The file goes into the `topo-photos` store.
5. A row of kind `photo` goes into `contributions` with the web address and the description. If that row fails, the uploaded file is taken back.
6. The list is read again and the photo appears.

**Removing a photo**

1. Tap Remove. The app asks "Remove your photo?" and says it is removed for everyone and cannot be undone.
2. `deleteRoutePhoto()` deletes the row, then the file.

**Reporting a photo**

1. Tap Report and pick a reason.
2. A row goes into `content_reports`. "Reported — thanks. Someone will take a look."

**Liking.** The number changes at once and a row is added to `photo_likes`. A second tap takes it back. If it fails: "Couldn’t save your like — try again."

**Adding a topo.** The photo goes to `topo-photos` and `topos`; the drawn line goes to `topo_lines`. The steps are on the Overview page.

## States and edge cases

- **No photos:** "No photos yet — be the first to add one."
- **Could not load:** "Couldn’t load this route’s photos — try again in a moment."
- **Offline with saved photos:** "No signal. Showing the photos you saved on this device. Any others need a connection."
- **Several photos, one fails:** "Added N, then it stopped. …" The ones already sent stay.
- **A picture that will not load** is replaced by a standard cover.
- **A guest** can pick a photo, but "You're signed out, so this stays on your device for this visit only — sign in to share a photo with other climbers." It is gone after the visit.
- **A guest looking at photos** sees the number of likes but no Like button, and cannot report.
- **Reporting the same photo twice** is accepted quietly; only the first report is stored.
- **A target mark on a photo** means there is topo information for that picture on this device.

## Rules

- A shared photo is seen by everyone who opens the climb.
- Only you can caption or remove your own photo. A moderator can take down any.
- You cannot report your own photo.
- Location data is removed from a photo before it is uploaded.
- Only the owner of a topo photo can delete it, and not while other climbers' lines are on it: "Other climbers have drawn their lines on this photo, so it stays up for them."
- A topo photo or line removed by ClimbMatch Safety is seen only by its owner, with "Ask for another look".

## Reads and writes

- `contributions`: the shared photos (kind `photo`), read, added and deleted.
- `climb_logs`: photos attached to trip reports, read.
- `profiles`: the name and picture beside each photo, read.
- `photo_likes`: likes, written; read through `photo_likes_for`.
- `content_reports`: reports, written.
- `comments`, `comment_likes`, `comment_reactions`: comments on a photo.
- `topos` and `topo_lines`: topo photos and lines.
- `set_route_photo_caption`: the database function that changes a caption.
- `topo-photos`: the file store for both route photos and topos.
- No outside service is used.

## What else changes

- The first four photos also show on Overview, and on a wide screen one can become the page's large picture.
- Saving the climb offline can keep its photos on the device.
- A report joins the Review desk's safety queue.
- A new topo line shows on every climb drawn on that photo.

## Limits and known gaps

- Photos have no sorting and no filter.
- Topos cannot be drawn from this tab. The target mark only points to Overview.
- The page does not link to the discussion, unlike the other tabs.
- The add sheet itself does not check what is in a picture.
- Not confirmed: whether the database holds back any new photo before others see it.

## Where the code is

- `src/components/RoutePhotosTab.tsx`: the tab. The add sheet is in `RouteDetail.jsx`.
- `src/components/RoutePhotoLightbox.tsx`: the opened photo. `src/components/PhotoLike.tsx`: likes.
- Topos: `src/components/TopoSection.tsx`, `src/components/TopoPhotoModal.tsx`, `src/components/TopoSlide.tsx`, `src/components/TopoThumb.tsx`, `src/components/TopoPinKey.tsx`, `src/components/TopoPinLegend.tsx`, `src/components/TopoVariantKey.tsx`.
- `lib/db-photos.js`: `submitRoutePhoto()`, `uploadTopoPhoto()`, `useRouteTopos()`, `setPhotoLike()`.
- `lib/db-moderation.js`: `deleteRoutePhoto()`, `reportPhoto()`, `updateRoutePhotoCaption()`, `submitTopoLine()`.
- `lib/photoUpload.js`: `preparePhotoForUpload()`. `ClimbMatch.jsx`: `addRoutePhotos()`, `removeRoutePhoto()`.
