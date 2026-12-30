# Photo and video files

This part is the file store: where the picture and video files themselves are kept. The database only records their addresses. A "bucket" is one named folder of the store with its own rules.

## What it does

There are two buckets the app uses.

**`topo-photos`** (public). A file in it can be opened by anyone who has its address.

It holds topo photos, area photos, route photos, trip-report photos, profile photos and avatars, group photos and covers, and the photos on group posts.

- Size limit: 15 MiB (15,728,640 bytes) per file.
- Types accepted: JPEG, PNG, WebP, HEIC, HEIF.
- File path: the uploader's account id, then a random id and the photo's own name cut to letters, digits, `-` and `_` (up to 60).
- Cached for a year, since a path is never reused.

**`chat-videos`** (private). Videos sent in direct and crew messages.

- Size limit: 50 MB per file.
- Types: MP4, MOV (QuickTime), WebM.
- File path: the sender's account id, then a random id.
- Opened only through a signed address that works for one hour.

Photos sent in chats are not files here: they are stored inside the message row itself.

## Step by step

**Uploading a photo**
1. The climber picks it.
2. The app removes the location the camera saved inside it (GPS, XMP and IPTC data, and extra pictures or clips appended after it). PNG metadata is removed. Other formats are redrawn as JPEG.
3. It is scaled to at most 2,048 pixels on the long side and saved as JPEG at 85% quality. A PNG with any see-through pixel stays PNG. A small photo, or one that would get larger, is left as it is.
4. It is uploaded, then a database row is written with its address. For topo, area and route photos, if the database refuses the row the file is removed again.

**Sending a video**
1. The app refuses a wrong type or one over 50 MB, with words such as "That video is N MB; videos can be up to 50 MB. Trim it and try again."
2. It overwrites any recording position in an MP4 or MOV file with zeros.
3. It uploads, then sends the message. A message that fails removes the video.

**Showing a small photo.** For avatars and thumbnails the app asks the store for a resized copy, at 96, 192, 384, 768 or 1,080 pixels, quality 75. If that fails it uses the original. Full-screen views and topo editing use the original.

**Cleaning up**
1. After a row lets go of a photo (avatar replaced, log or post deleted and so on), the app asks `my_unused_photos()` which of the addresses nothing points at, at most 100 at a time.
2. It deletes only those. A failure is ignored; the file stays.

## States and edge cases

- A guest can open public photos by address but cannot upload, list or delete.
- A file the browser cannot read to remove its location is refused rather than uploaded.
- With no signal, saved route photos and topos can be read from the device.
- A suspended or banned account cannot upload or replace a file.
- A file left behind after a failed cleanup is shown nowhere.

## Rules

The storage rules are in the database migration files, not in `SUPABASE_SCHEMA.sql`.

| Bucket | List or read through the storage interface | Upload | Replace | Delete |
|---|---|---|---|---|
| `topo-photos` | your own folder, or admin (public addresses work for anyone) | your own folder | your own folder | your own folder, or admin |
| `chat-videos` | your own folder, admin, or a message you can read that names the file | your own folder | no rule | your own folder |

For `chat-videos` "a message you can read" uses the message tables' own rules, so a hidden or removed message stops serving its video to others.

## Reads and writes

- `topo-photos`: written by every photo upload; read by every screen with a photo; read by `screen-content` to check images; cleared by `delete-account`.
- `chat-videos`: written and read by messaging; cleared by `delete-account`.
- Records that point at files: `topos`, `contributions`, `climb_logs`, `profiles`, `groups`, `group_posts`, `messages`, `crews_messages`, `user_reports` (copies of reported media).

## What else changes

- A file named in a report is treated as in use, so cleanup keeps it.
- Deleting an account deletes everything in that account's folder in both buckets before the account is removed. If that fails, the account is not deleted.
- Deleting a topo, a route photo or a profile photo deletes its file after the row.

## Limits and known gaps

- The size and type limits are on the bucket; nothing limits how many files an account uploads.
- Not confirmed: whether the unused `guide-documents` bucket, whose rules were dropped, still exists.
- Not confirmed: the live bucket settings; the figures here come from the migrations.

## Where the code is

- `lib/db-photos.js`: the upload functions, `topoPhotoUrl()`, `photoObjectPath()`
- `lib/photoUpload.js`, `lib/photoPrivacy.js`, `lib/videoPrivacy.js`, `lib/photoThumb.js`
- `lib/db-photo-files.js`: `removeUnusedPhotoFiles()`
- `lib/db-messaging.js`: `uploadChatVideo()`, `useChatVideoUrl()`
- `supabase/functions/delete-account/index.ts`
- `supabase/migrations/0026_topos.sql`, `supabase/migrations/0150_topo_photos_bucket_limits.sql`, `supabase/migrations/0496_signed_out_cannot_list_photos_or_read_crew_notes.sql`, `supabase/migrations/0539_chat_videos.sql`, `supabase/migrations/0675_restricted_accounts_cannot_edit_either.sql`, `supabase/migrations/0263_reports_reach_the_content.sql`
