# Chats

Chats are private messages between two climbers, and one group chat for each crew. The Messages page lists them all; each opens as its own screen with text, photos, videos, quick replies and shared float plans.

## What it does

**Messages** (`lib/Inbox.jsx`). On a phone it fills the screen. On the website it can also be a column at the side or a panel under the header button, which has an "Open messages" button.

- Three tabs: *All*, *Crews*, *Direct*.
- "Search messages…" filters chats by name as you type. From two letters it also searches the words inside your messages, and shows matches with the word in bold. Tapping one opens the chat at that message.
- "Message requests" with a count, when someone you do not know writes to you and your setting sends strangers there.
- **Coming up**: crew chats for trips still ahead (or with no day yet) and group events you are going to, soonest day first. Four show, then more on request. A small tag gives the day, or "Pick ? A day". Under a crew, a line says what is next, such as "Waiting on you: pick a day" or "Step 3 of 7: Meet-up".
- **Chats**: everything else, latest message first. A direct chat may show the climb you have in common: "In a crew: …", "Shared: …" or "Both want …".
- **Start a chat**: friends you have never written to. Eight show, then more.
- "Archived chats (n)" opens its own page with a search box.

Each chat has a "⋯" button: Mark as unread or read, Mute… (1 hour, 8 hours, 24 hours, Until I turn it back on), Archive or Unarchive, and Delete. Direct chats also have Restrict and Block. Swiping right archives and swiping left deletes.

**A direct chat** (`DirectChatScreen`). The name at the top opens the climber's profile. A small box at the top names a climb you share, with "View climb" and "Open crew" or "Start a crew with …". It can be dismissed.

**A crew chat** (`CrewChatScreen`). The top shows up to four faces, the crew's place, and "You + 2 climbers · group chat" (or "Just you so far · nobody else can read this yet"). Under it a plan strip (`CrewPlanStrip`) shows the climb, the day, the next step and one button that opens that step on the crew card.

**Writing** (`ChatComposer`). A row of quick replies shows while the box is empty (13 in a direct chat, 15 in a crew chat); one tap sends it. "+" attaches one photo or video, shown first with a box to describe it, then "Send photo" or "Send video". Enter or the arrow sends text.

**Messages** (`MessageRow`). Hold a message for about half a second (or right-click) for Nice, Haha, Love, Wow, Oof, and Report on someone else's. Tapping a photo or video opens it full screen (`ChatMediaViewer`) with "Save". A float plan sent as text is drawn as a card (`FloatPlanCard`) with "Save to my float plans" for the others in the crew.

## Step by step

**Sending a message**

1. The message appears in the chat at once.
2. If you are signed in, it is saved to `messages` (direct) or `crews_messages` (crew).
3. The database checks it: not blocked, not suspended, and no banned words. A message with a banned word is kept but hidden until a person reviews it.
4. The other climber's app hears about it live and shows it. If their app is closed, a phone alert is queued.

**Sending a video**

1. Pick a file. It must be MP4, MOV or WebM and at most 50 MB.
2. The app removes the location stored in the file, then uploads it to the private `chat-videos` store.
3. The message is saved with the file's path. If that save fails, the file is removed again.
4. Viewers get a private address that lasts one hour.

**A photo** also has its location removed before it is sent. It is stored inside the message row itself, not in a file store.

**Reading.** Opening a direct chat marks its messages read. Opening a crew chat saves the time in `crew_reads`; anything newer from others counts as unread.

**Accepting a request.** Open "Message requests", then Accept or Decline. Accepting moves the chat to your list. Replying does the same. Decline deletes your copy after asking.

**Copying a crewmate's float plan.** Tap "Save to my float plans". The app goes to your crews, opens your own plan for that crew with their details filled in, and asks you to add your own emergency contact. The sender's contact is not copied.

## States and edge cases

- **Loading:** "Loading your chats…". **Failed:** "Couldn't load your chats. Your conversations are still here — this list just couldn't be loaded."
- **Crew chats behind:** "Couldn't check your crew chats for new messages — the counts here may be behind until the connection returns."
- **Empty:** "No chats yet", "No crew chats yet", "No direct chats yet", or "Every chat is archived". Inside a new chat: "Start planning your climb." or "Plan the trip with your whole crew."
- **No match:** "No chats match …" and "No messages contain …". A failed search says "Couldn't search your messages just now."
- **Guest:** tapping Message says "Sign in to message …" and opens sign-in.
- **A send that failed** stays on your screen: "Couldn't send that message — it's on your screen but not saved. Try again." There is no retry button; you send it again. It is there until the app is closed or reloaded, also when many messages were missed while you were away.
- **How much loads:** your latest 100 direct messages at sign-in, then 50 at a time with "Load earlier messages".
- **Coming back to the app:** the open chat, the list of chats and the unread counts are read again, so a message sent while the phone was asleep is there. Only what is newer than the last read is asked for, so an unlock with nothing new downloads no messages.
- **Search** returns up to 40 matches and skips anything from before you deleted the chat.
- **Video problems:** "That video is 72 MB; videos can be up to 50 MB. Trim it and try again."; "This video could not be loaded".
- **Descriptions** are cut at 300 characters.
- **An archived chat** comes back by itself when a newer message arrives. A deleted one starts again from the next message.
- **Typing:** "Sam is typing…" shows for 4 seconds after the last key. The app sends it at most every 2 seconds and stores nothing.

## Rules

- Only the two people can read a direct message. Only the organizer and confirmed members can read or write in a crew chat.
- Someone who blocked you cannot be messaged: "You cannot message this climber. It wasn't sent."
- Photos and videos to a stranger are refused until you are friends, share a crew, or they have written back: "Photos and videos can be sent once you're friends, or after they reply."
- A sent message cannot be changed.
- A chat is a request only when your setting sends non-friends there, and the person is not a friend or crewmate, you have not accepted them and you have not replied. People you restrict always land there, with no badge.
- Delete removes your copy only: "They still have theirs."
- A suspended account cannot send.
- A held message shows to its author as "Hidden while ClimbMatch Safety reviews it", or "Removed by ClimbMatch Safety — only you can see it", with Appeal.
- Mute, archive, unread and accept are private to you.

## Reads and writes

- `messages`: direct messages, their photo, and whether they were read.
- `crews_messages`: crew messages. `crew_reads`: when you last read each crew chat.
- `conversation_state`: mute, archive, delete, unread and accept, for each chat.
- `chat-videos`: the private file store for videos.
- `crews` and `crew_members`: which crews you have, and who is in them.
- `profiles`: names and faces. `connections`, `blocked_users`, `restricted_users`: who is a friend, blocked or restricted.
- `user_reports` and `moderation_actions`: a row in each when a message is held by the banned-word check.
- `push_outbox`: the queued phone alert.
- `search_my_messages`: the database function behind the search.
- Background functions: `screen-content` can look at a new message, and `send-push` delivers alerts. The app itself calls neither from here.
- Live updates come from the database's own live channel on `messages` and `crews_messages`.

## What else changes

- The Messages button and the Crews tab show unread counts.
- A phone alert goes to the other person, or to each confirmed crew member. Several unread messages from one chat make one alert, unless a crew message names you with @ and your username. A muted chat sends none.
- The first message in a crew chat ticks "Said hi in crew chat" on the crew's checklist.
- Reports about a message appear on the Review desk with a saved copy.

## Limits and known gaps

- Reactions stay on your own screen. They are not saved, the other person never sees them, and they are gone after a reload.
- There is no editing, no unsend, and no "seen" mark for the sender.
- A crew nudge and a change of organizer are ordinary crew messages, not a separate kind.
- Looks wrong: `src/components/DirectChatScreen.tsx:87` prints "Active recently" for every climber who is not marked online, however long they have been away, because nothing is checked.

## Where the code is

- `lib/Inbox.jsx`: the Messages page. `lib/inboxOrder.js`: what counts as coming up, and the climb and step lines. `lib/chatPreview.js`: the one-line preview and the request rule. `lib/conversationState.js`: mute, archive, unread, accept.
- `src/components/DirectChatScreen.tsx`, `src/components/CrewChatScreen.tsx`: the two chat screens.
- `src/components/ChatComposer.tsx`, `src/components/MessageRow.tsx`, `src/components/ChatMediaViewer.tsx`, `src/components/TypingIndicator.tsx`: writing and showing messages.
- `src/components/CrewPlanStrip.tsx`, `src/components/DayTag.tsx`, `src/components/FloatPlanCard.tsx`: the plan strip, day tag and float plan card.
- `lib/useFocusMessage.js`: scrolls to the message a search found, loading up to 20 earlier pages.
- `lib/db-messaging.js`: `sendDirectMessage()`, `sendCrewMessage()`, `uploadChatVideo()`, `useMessageSearch()`, `setConversationState()`.
- `ClimbMatch.jsx`: `openDm()`, `sendCrewMsg()`, `saveFloatPlanFromChat()` and the live subscriptions.
