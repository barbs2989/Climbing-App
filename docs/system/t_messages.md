# Messages

This is the chat: messages between two climbers, messages in a crew, and each climber's own filing of those chats. It is four database tables.

## What it does

### `messages`

One row is one direct message from one climber to another.

| Column | What it means |
|---|---|
| `id` | The message's id. |
| `sender_id`, `recipient_id` | Who sent it and who it is for. |
| `body` | The words. Required. The database sets no length limit. |
| `image_url` | A photo: empty, a secure web address, or the picture itself written as text (png, jpg, gif, webp, heic, heif or avif). |
| `video_path` | Where a video file is stored. It must sit in the sender's own folder and end in mp4, mov or webm. |
| `read` | Whether the recipient has opened it. Default false. |
| `created_at` | When it was sent. |
| `moderation` | `visible` (default), `held` or `removed`. |

### `crews_messages`

One row is one message in a crew's chat. It has `id`, `crew_id`, `user_id` (the author), `body`, `image_url`, `video_path`, `created_at`, `updated_at` and `moderation`, with the same rules as above. There is no per-message read mark.

### `conversation_state`

One row is one climber's filing of one chat. It never changes the other side's view.

| Column | What it means |
|---|---|
| `user_id`, `kind`, `target_id` | Whose row; `dm` or `crew`; the other climber or the crew. |
| `archived_at` | Archived. The chat returns when a newer message arrives. |
| `cleared_before` | Deleted for me: everything up to this time is hidden. |
| `muted_until` | Muted until this time, or for ever. The choices are 1 hour, 8 hours, 24 hours, or until turned back on. |
| `marked_unread` | Marked as unread by hand. |
| `accepted_at` | A message request that was accepted. |
| `updated_at` | Last change. |

### `crew_reads`

One row per crew and climber: `crew_id`, `user_id`, `last_read_at`. It is how crew unread counts are worked out.

## Step by step

**Sending a message**

1. The climber types, may add a photo or a video, and sends.
2. A video is checked, has its recording place removed, and is uploaded to the private file store `chat-videos`. Then the message row is written.
3. Database triggers (checks that run on their own) set `moderation` to `visible` whatever was sent, run a word screen that can set it to `held`, and, for direct messages, apply the block and stranger rules.
4. If the row is refused, the uploaded video is removed again.
5. After saving, the database queues a phone alert and asks the background function `screen-content` to look at it, if that is set up.

**Reading**

1. At the start the app fetches the latest 100 direct messages, and the newest message of each crew chat.
2. "Load earlier messages" fetches 50 older ones at a time.
3. Opening a direct chat marks that person's messages `read`. Opening a crew chat writes `crew_reads`. The database replaces the time sent with its own clock.

**Archive, mute, unread, delete, accept**

1. The screen changes at once.
2. The app writes the `conversation_state` row and checks one came back.
3. Delete asks first: it deletes your copy, and a later message starts the chat again. Decline on a request is the same thing.

**Search**

A term of at least 2 characters calls `search_my_messages()`, which returns at most 40 newest matches the climber may read, leaving out what they deleted.

## States and edge cases

- A failed read throws an error. It is never shown as an empty inbox.
- Video: at most 50 MB; MP4, MOV or WebM only. The message says "That video is ... MB; videos can be up to 50 MB. Trim it and try again."
- A video link is signed (works only for a while) for one hour.
- A guest has no chats and can write none.
- A held message is seen by its author and admins only.
- A sent direct message cannot be rewritten: "a sent message cannot be rewritten".

## Rules

| Table | Read | Write |
|---|---|---|
| `messages` | Sender and recipient. A held or removed one: only its sender, or an admin who is one of the two. | Send: only as yourself. Change: only the recipient, and only marks such as `read`. Delete: sender or recipient. |
| `crews_messages` | Confirmed crew members and the crew's creator. Held or removed ones: the author. | Send: confirmed members and the creator, as themselves. No rule allows changing or deleting. |
| `conversation_state` | Owner only | Owner only |
| `crew_reads` | Owner only | Owner only |

- A restricted account (suspended or banned) cannot send.
- If the recipient blocked the sender: "you cannot message this climber". It does not say a block exists.
- A photo or video to a stranger is refused: "Photos and videos can be sent once you’re friends, or after they reply." Friends, people in the same crew as confirmed members, and anyone who wrote to you first are not strangers.
- Only ClimbMatch Safety functions can change `moderation`; a climber trying is refused.
- A chat video can be opened by its uploader, an admin, or anyone who can read a message row naming it.

## Reads and writes

- The four tables, by `lib/db-messaging.js`.
- File store `chat-videos` (private).
- `user_reports` and `moderation_actions`: written when screening holds a message.
- `push_outbox`: queued phone alerts.
- The background function `screen-content`, which may ask an outside AI model about words and Amazon's image service about pictures that are web addresses in the project's own file store.

## What else changes

- A direct message queues one alert, then stays quiet while an earlier one from that person is unread. A muted chat sends none.
- A crew message alerts other confirmed members, once until they read the chat; a message naming them with `@username` alerts them anyway. The preview is at most 80 characters.
- Alerts also obey blocks, restricted senders, the climber's notification switch, and caps of 10 an hour and 30 a day by default.
- A held item opens a report for a person to look at.
- Removing a climber for safety marks their messages `removed`.
- A message with a photo counts as using that photo file, so it is not offered as unused.
- Deleting an account removes the climber's direct messages (both directions), their crew messages, filing rows, read marks and video files. Deleting a crew removes its chat and read marks.

## Limits and known gaps

- Photos are stored inside the message row itself, not in the file store.
- The image check skips pictures written into the row, so only web-address pictures are looked at.
- Not confirmed: whether phone alerts are switched on for everyone on the live server; the database has a switch for it.
- Not confirmed: whether the outside screening keys are set on the live server.

## Where the code is

- `lib/db-messaging.js`: `sendDirectMessage()`, `sendCrewMessage()`, `uploadChatVideo()`, `fetchMyDirectMessages()`, `markDmThreadRead()`, `markCrewRead()`, `useMessageSearch()`, `setConversationState()`
- `lib/conversationState.js`: `useConversationState()`
- `lib/Inbox.jsx`, `lib/videoPrivacy.js`, `src/components/MessageRow.tsx`
- `supabase/functions/screen-content/index.ts`
- `supabase/migrations/0539_chat_videos.sql`: the video file rules
- `SUPABASE_FUNCTIONS.sql`: `guard_message_not_blocked()`, `guard_message_image_from_stranger()`, `push_on_message()`, `push_on_crew_message()`, `search_my_messages()`
