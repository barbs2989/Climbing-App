# Photos and topos

This code prepares, uploads, lists, describes, likes and removes photos. That covers topos (photos of a wall with climbs drawn on them), photos on climbs and areas, trip report photos, group photos, and a climber's own profile photos.

## What it does

There are three files. `lib/photoUpload.js` gets a photo ready. `lib/db-photos.js` uploads and reads. `lib/db-photo-files.js` deletes files that nothing uses any more.

**Getting a photo ready**

- `preparePhotoForUpload(file)`: takes out the location and makes the photo smaller.
- `photoUploadOptions(file)`: the file type, and how long browsers may keep a copy (`PHOTO_CACHE_SECONDS`, one year).
- `photoObjectPath(uid, file)`: the file's name in storage: my account id, then a random id, then the cleaned name. The name is cut at 60 characters and its ending at 5.

**Uploading**

- `uploadTopoPhoto(areaId, routeId, file, alt, caption, id)`: a topo for a climb.
- `uploadAreaPhoto(areaId, file, alt)`: a photo of an area.
- `submitRoutePhoto(routeId, file, alt, pitch)`: a photo on a climb, or on one of its pitches.
- `uploadLogPhoto(file)`, `uploadGroupPhoto(file)`, `uploadProfilePhoto(file)`: these upload the file and return its address. The caller saves the address.

**Reading**

- `useRouteTopos(routeId, areaId)`: topos for a climb, plus photos from the same area with this climb drawn on them. Newest first.
- `useAreaTopos(areaId, enabled)`: the 60 newest topos of an area.
- `useAreaPhotoFeed(areaId)`: the 40 newest photos from an area and everything inside it.
- `topoPhotoUrl(storagePath)`: a file's web address.

**Profile photos**

- `saveProfileAvatar(userId, url)`, `removeProfileAvatar(userId, url)`: my main picture.
- `saveProfilePhotos(userId, photos)`, `removeProfilePhoto(userId, url, photos)`: my strip of photos.
- `saveProfilePhotoAlts(userId, alts, photos)`: descriptions for that strip.

**Words, likes and saving**

- `updateTopoAlt(topoId, alt)` and `updateTopoCaption(topoId, caption)`.
- `usePhotoLikes(routeId, urls, userId)` and `setPhotoLike(userId, routeId, url, liked)`.
- `useSavedMedia()`, `useToggleSavedMedia()` and `useMediaSrc(url)`: photos kept on this device for use without signal.
- `removeUnusedPhotoFiles(urls)`: deletes files nothing points at. `photoUrlsIn(photos)` lists the addresses in a saved set of photos.
- `savePinnedStates(userId, names)`: the states I pinned. It is not about photos, but it lives in this file.

Drawing lines, deleting topos and deleting climb photos are in `lib/db-moderation.js`.

## Step by step

**Preparing a photo.**
1. The location the camera stored is taken out (`lib/photoPrivacy.js`).
2. The photo is scaled so that its long side is 2048 pixels at most.
3. It is saved again as a JPEG at quality 0.85. A PNG with see-through parts stays a PNG.
4. A photo already within 2048 pixels and 1 MB is left as it is. So is one that would come out larger.
5. The work is done once per photo. If the upload asks again for the same file, it gets the finished copy.

**Adding a topo.**
1. The app checks that I am signed in.
2. The photo is prepared and uploaded to my own folder.
3. One row goes into `topos`, with the area, the climb, the file name, the description and the caption.
4. If the database refuses the row, the uploaded file is deleted again.
5. If the connection dropped instead, the file stays, because the row may have been saved.
6. A topo kept on the device and sent later carries its own row id, so sending it twice cannot make two.

**Adding a photo to a climb.** The first steps are the same. The row then goes into `contributions` with the kind `photo`, holding the address, the description and the pitch.

**Changing my main picture.**
1. The new file is uploaded.
2. The address is saved on my profile at once.
3. The old file is deleted if nothing else uses it.

**Removing a photo from my strip.** The profile is saved first, then the file is deleted. A failure to delete the file is not shown, because the photo has already left the profile.

**Liking a photo.** The like shows on the tap. If the save is refused, it changes back.

**Cleaning up a file.**
1. The database is asked which of these files nothing uses, up to 100 at a time.
2. It looks only in my own folder.
3. It checks profiles, logs, group posts, groups, topos, climb photos, messages, crew messages and the copies kept with reports.
4. Only the files it names are deleted. A failure is ignored and the file stays.

## States and edge cases

- **No database.** Uploads return `null` and nothing is read.
- **Not signed in.** Each upload says what is needed: "Sign in to add a photo.", "Sign in to add a topo photo.", "Sign in to add a profile photo other climbers can see.", "Sign in to add a group photo other climbers can see.", "Sign in to attach a photo.", "Sign in to add a photo other climbers can see." A like says "Sign in to like a photo."
- **Offline.** A climb saved to the phone shows its saved topos, marked with where they came from (`_savedFrom`).
- **A failed read** is an error, not an empty list.
- **A photo the browser cannot open** is uploaded at its own size, after its location is taken out.
- **A moving GIF** becomes a still picture when it is redrawn.
- **An area too broad for photos.** `useAreaPhotoFeed` returns `place: false` and no photos.
- **A photo no longer on my strip.** Removing it says "That photo is not on your profile any more — reload and try again."
- **No address for an uploaded file.** The message is "The photo uploaded but its address could not be resolved."
- **A photo nobody likes** is missing from the answer. That means zero.

## Rules

- **Files:** 15 MB each at most (15 MiB). The bucket takes JPEG, PNG, WebP, HEIC and HEIF.
- **Folders:** I can write, replace and delete only in my own folder. An admin may delete any file in the bucket.
- **Public files:** anyone with a photo's address can open it. Only the owner and admins can list a folder.
- **Topos:** everyone can see them. One taken down by moderation is hidden. Only the uploader may change or delete one. Suspended accounts cannot post.
- **An area photo** belongs to an area and never to a climb. Peaks and single crags take photos. States, countries and ranges do not. A place takes none when what it holds is spread more than 2 km from it.
- **Moving a topo** to another place is refused while other climbs there are drawn on it.
- **Descriptions** are 300 characters at most. **Captions** have no limit. A **pitch name** is cut at 40.
- **Blocked words** in a topo's description or caption hold the topo back until it is checked.
- **Likes:** one per climber per photo. The answer gives the number and whether I liked it, never who did.
- **Photo addresses** on climbs and likes must start with `https://`.

## Reads and writes

**Tables read and written**
- `topos`: add, read, change the description and caption.
- `topo_lines`: read, along with each topo.
- `photo_likes`: add and delete.
- `contributions`: add, for a photo on a climb.
- `profiles`: `avatar`, `photos`, `photo_alts` and `pinned_states`.
- `routes`: read, for the name of the climb.

**Through database functions**
- `area_photos`: `topos`, `contributions`, `routes` and `areas`.
- `photo_likes_for`: `photo_likes`, 300 photos per question. Longer lists are split.
- `my_unused_photos`: `profiles`, `climb_logs`, `group_posts`, `groups`, `topos`, `contributions`, `messages`, `crews_messages` and `user_reports`.

**Storage bucket:** `topo-photos`. Every kind of photo on this page goes there, not only topos.

**Background functions:** none are called from here. The database sends a new or changed topo to be screened.

**Outside services:** none, beyond Supabase storage and its sign-in session.

**On the device:** saved photos and topos, through `lib/offline.js`.

**Names of the saved answers:** `route-topos`, `area-topos`, `area-photo-feed`, `photo-likes`.

## What else changes

- **A new topo or area photo** refreshes the climb's topos, the area's topos, the area photo feed, the area's contributors and Ranks.
- **A new photo on a climb** also refreshes the climb's edits and the desk's counts, because it is stored with them.
- **Points:** photos on a climb earn 5 once per climb, topos 5 once per area, and a drawn line 2.
- **A profile photo change** refreshes the places that show climbers.
- **Taking a photo off a log, a group or a post** calls the same clean-up of files.

## Limits and known gaps

- Looks wrong: `lib/db-photos.js:368` and `432`. Removing a profile photo or main picture deletes the file without asking whether anything else uses it. The clean-up in `lib/db-photo-files.js` does ask. If the picture was reported, the copy kept with the report stops loading.
- The feed of an area shows 40 photos and has no way to ask for more.
- `useAreaTopos` stops at 60 with no sign that there are others.
- One clean-up handles 100 files. Any past that stay.
- Browsers may keep a photo for a year, so a deleted photo can still show on a device that already loaded it.
- A file whose row failed because the connection dropped stays in storage, and nothing comes back for it.

## Where the code is

- `lib/db-photos.js`: uploads, reads, profile photos and likes.
- `lib/db-photo-files.js`: deleting unused files.
- `lib/photoUpload.js`: making a photo ready.
- `lib/photoPrivacy.js`: taking out the location.
- `lib/unsentTopos.js`: topos kept on the device until they can be sent.
- `lib/offline.js`: photos saved on the device.
- `lib/db-moderation.js`: lines, captions on climb photos, and deleting.
- `src/components/MeTab.tsx`: where profile photos are changed.
- `supabase/migrations/0026_topos.sql` and `supabase/migrations/0150_topo_photos_bucket_limits.sql`: the bucket and its limits.
