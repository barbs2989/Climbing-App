# Area descriptions that follow a web page too closely: brief for one file

Each entry in the input file is a short description of a climbing area shown in a climbing app, with
the web page(s) it follows too closely and the words it shares with them (`shared`). The app's rule:
facts may come from anywhere, but every sentence must be OUR OWN.

For every entry, write a new description that keeps the facts and shares no run of 8 or more words
with the page, and does not follow the page sentence by sentence either. Write the output file as one
JSON object `{ "<id>": "<new text>", ... }` holding EVERY id from the input.

1. Open each page in `pages` (WebFetch, or curl with a browser user agent) so you can see what must
   not be repeated. If a page will not load, still rewrite, changing sentence order and structure.
2. Rebuild the description: change the order of ideas, the sentence structure and the wording. Do not
   just swap synonyms into the same sentences.
3. Keep every fact that is in the current description (names, numbers, grades, dates, directions,
   rock, who made a first ascent). A list of names and a date cannot be reworded: keep the names, but
   build the sentence around them differently.
4. Add NO new fact, even one you see on the page. If an entry has a `check` note, it names a claim in
   the description that may be wrong: compare it with the page and with one other source, correct it
   if both agree it is wrong, or cut that one claim if you cannot tell. Say what you did in your reply.
5. Never name a website, book or other source. No "according to", no "is said to".
6. No advice that fits any crag, no talk of what is "listed" or "recorded", nothing about what is not known.
7. Plain sentences, US spelling, no em dashes, no semicolons, no emoji. About the same length as the
   original, never longer by more than a sentence.

When done, run the validator named in your task until it prints 0 refused, then reply with one line:
entries written, and anything you were unsure about.
