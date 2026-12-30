# Messages

This code sends and reads chat: direct messages between two climbers, and the chat each crew has. It also handles videos in chat, what is unread, searching old messages, and filing a conversation away.

## What it does

All of it is in `lib/db-messaging.js`.

**Sending**

- `sendDirectMessage(recipientId, userId, body, image, video)` and `sendCrewMessage(crewId, userId, body, image, video)`: save one message and give back the stored row.
- `chatVideoProblem(file)`: checks a picked video and says what is wrong with it, or nothing when it is fine.
- `uploadChatVideo(file)`: stores the video and gives back its place in the store.
- `useChatVideoUrl(path)`: a private web address to play a video, good for one hour.

**Reading**

- `fetchMyDirectMessages(userId)`: my latest 100 direct messages, sent or received, in one read. The screen sorts them into conversations.
- `fetchOlderDirectMessages(…)` and `fetchOlderCrewMessages(…)`: one conversation, 50 at a time, going back in time.
- `useCrewLastMessages(crewIds)`: the newest message in each of my crews' chats.
- `useMessageSearch(userId, text)`: my messages that contain some words, newest first, 40 at most.

**Unread and filing**

- `markDmThreadRead(userId, partnerId)`: marks everything one person sent me as read.
- `markCrewRead(crewId, userId)`: remembers when I last looked at a crew chat.
- `fetchCrewLastReads(userId)` and `countCrewUnread(crewId, userId, since)`: used together for the unread number on a crew chat.
- `useMyConversationState(userId)` and `setConversationState(kind, id, changes)`: archive, mute, mark as unread, delete, and accept a message request. These are my own filing; the other person sees nothing.

## Step by step

**Sending a direct message.**
1. One row goes into `messages`.
2. The database checks it: the other climber must not have blocked me, and a photo or video is only allowed between friends, crewmates, or once they have written back.
3. Its words are screened. A message with a blocked word is held: only the sender sees it.
4. The other climber's phone gets one alert. More messages do not buzz again until they have read the earlier ones, or after 5 minutes if that alert was never shown.
5. A muted conversation sends no alert.

**Sending a video.**
1. The type and size are checked.
2. The recording place inside the file is overwritten with zeros. The picture and sound are not touched.
3. The file goes to the private `chat-videos` store, in a folder named for the sender.
4. The message is saved with the file's place. If the message is refused, the file is deleted again.
5. Whoever can read the message can ask for a one-hour address. It is asked for again after 50 minutes.

**Opening a chat.**
1. The newest 50 messages are read. If fewer came back, there is nothing older and *Load earlier messages* is hidden.
2. The chat is marked read.
3. *Load earlier messages* asks for the 50 before the oldest one shown.
4. If I deleted the conversation before, nothing from before that moment is fetched.

**Counting unread crew messages.**
1. The times I last looked are read from `crew_reads`.
2. For each crew, messages newer than that, not written by me, are counted.

## States and edge cases

- **A failed read is an error**, on every reading function. An empty answer means there are no messages. This matters most for `fetchMyDirectMessages`, whose empty answer lets the screen say there are no chats yet.
- **Nobody has written** in a crew: that crew is simply missing from the "newest message" answer.
- **Search** needs 2 letters or more, keeps its answer for 30 seconds, and retries once. It leaves out anything I deleted.
- **Signed out**: nothing is read. Sending a video says "Sign in to send a video."
- **No database**: the functions do nothing and answer empty.
- **Videos**
  - MP4, MOV or WebM only: "That video format can't be sent — use an MP4, MOV or WebM video."
  - 50 MB at most: "That video is 72 MB; videos can be up to 50 MB. Trim it and try again."
  - No file: "No video was picked."
- **Photos** in chat are stored inside the message itself, not as a file.
- **Crew ids** are sent 100 at a time.
- **The clock** for a crew chat's "last looked" is the server's, not the phone's.

## Rules

- **Who can read.** A direct message: the two climbers. A crew message: the organizer and confirmed members. Someone only invited cannot read the chat.
- **Who can write.** Only as yourself, and only while your account is in good standing.
- **A sent message cannot be changed.** The only thing the receiver can change is "read". The database refuses anything else: "a sent message cannot be rewritten".
- **Blocked**: "you cannot message this climber".
- **Photos and videos to a stranger**: "Photos and videos can be sent once you’re friends, or after they reply."
- **Taken-down or held messages** are seen by their sender and the safety team only.
- **Filing is private.** Archive, mute, unread and delete are readable only by the person who did them. Deleting hides the conversation from me; the other person keeps theirs.
- **Videos are private.** There is no public address. Reading one needs a message that names it, or that it is in my own folder.

## Reads and writes

- `messages`: direct messages. Read, added, and marked read.
- `crews_messages`: crew chat. Read, added, counted.
- `crew_reads`: when I last looked at each crew chat. Read and written.
- `conversation_state`: my filing of each conversation. Read and written.
- `crews`: only to reach each crew's newest message.
- `profiles`: the sender's shown name, picture and handle, with older messages.
- The `chat-videos` file store: upload, delete after a refused send, and one-hour addresses.
- The database function `search_my_messages`. It runs with my own rights, so it finds only what I may read.
- The content screening job. This file does not call it; the database sends each new message to it.
- No other outside service.

## What else changes

- **A phone alert** for a new message. In a crew chat, a climber mentioned by @handle is always alerted; others once until they look.
- **The unread badges** on Crews and Messages follow the read marks.
- **After sending**, the lists that show crew chats are asked to read again: the newest message, and "has anyone said hi".
- **A blocked word** also files an automatic report for the Review desk.
- **New messages from others** reach an open app through live channels opened in `ClimbMatch.jsx`, not in this file.

## Limits and known gaps

- The inbox starts from my latest 100 direct messages in all. A climber with many busy chats would not see a conversation whose last message is older than those 100.
- Looks wrong: `markDmThreadRead()` and `markCrewRead()` never look at whether the save worked. A failure is silent, and the chat shows as unread again on the next visit (`lib/db-messaging.js` lines 203 and 230).
- Looks wrong: sending or reading a direct message asks a list called "direct-messages" to refresh, and nothing in the app reads under that name, so it does nothing (`lib/db-messaging.js` line 87). The screen keeps its own copy.
- Paging back uses the exact time of the oldest message shown. Two messages saved at the very same instant, one on each side of a page, would lose one.
- One unread count is asked per crew.
- WebM videos are sent as they are: that format has no standard place for a location.
- Not confirmed: any limit on the length of a message. The database sets none on `messages` or `crews_messages`.

## Where the code is

- `lib/db-messaging.js`: every function above.
- `lib/videoPrivacy.js`: `videoWithoutLocation()`.
- `lib/conversationState.js`: turns my filing into what the inbox and badges show.
- `lib/profileCols.js`: `PROFILE_NAME_COLS`, the sender's details.
- `ClimbMatch.jsx`: opens chats, listens for new messages and holds them on screen.
