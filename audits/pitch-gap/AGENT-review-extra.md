# Extra review rules (read after AGENT-review.md; these win where stricter)

Check every `set.rappels` line, `set.descent_text` line and rappel table hard.

A descent line comes out when it only points at another route ("rappel route X"), or mentions rappels without the text giving the rope reach.

A rappels line (and its matching descent line and rappel table) comes out when:

- a longer rope is only "recommended" or "preferred";
- the rappel is only an alternative to walking off;
- the text reports or hedges an anchor (removed, doubtful, moved, a shrub, "if the tree is still there");
- any drop's length is unstated and no rope length in metres is given for it. "One rope" or "a single rope" with no length does not count. Nor does a rope that ends short of the ground, a rope length that appears only in a gear list or a linking note, or a pitch length standing in for a rope length;
- the text does not say which anchor a rappel starts from;
- a stated pitch or drop is more than the named rope can cover, or too close: a drop of 95 ft (29 m) or more with no rope named, a pitch of 100 ft (30 m) or more rappelled on a 60 m rope, a "full" 60 m rope, or a rope that "barely" reaches;
- the stated drops fall more than about 5 m short of the stated pitch lengths;
- the text disagrees with itself about the number of rappels.

A rappel table whose stations are inferred rather than stated comes out.

The two-rope sentence stays only where the text says two ropes are needed, or gives a drop over 35 m. It comes out where the text leaves the descent from the top unclear.

A pitch relayed from a book or another climber rather than climbed by the writer, or one where the writer may have been off route, comes out. The table goes with it if what is left no longer starts at pitch 1 or no longer covers every stored pitch but one.

A table with more pitches than the stored pitch count comes out, and the route becomes a skip with the reason given. Report it as a stored-value contradiction.

More, added after b796:

- An anchor may be named in a descent or rappel line only if the text names that anchor.
- A line saying one 60 m rope gets down a route comes out when the route or any rappelled pitch is 29 m or
  longer and the text does not give the number of rappels and their stations.
- A rappel line that covers only part of the way down from the top of the route comes out.
- "Should reach" is a hedge: the line comes out.

## More, added after b836 (thin texts)

- A table stays only if the text describes each pitch and its pitch count matches the stored count. When the count differs, or the page reads as a single lead or as a joke, or relays its description from another site or a book, the table and that route's rappels and descent lines all come out.
- "Rappel the route" on one rope with no number of rappels and no stations comes out.
- A two-rope sentence needs the text to say two ropes or give a rappel drop over 35 m. A long pitch is not a rappel drop.
- "None." is for a plain walk-off or an easy scramble. A descent with 5th class downclimbing keeps its descent note and gets no "None." line.
- No guessed times or distances in any line.

## More, added after b627 (round 6)

- `row.pitch_detail` may be an OBJECT with a note such as "not recorded" (Washington routes). It is a placeholder: treat it as no stored table. It is not a source, and its length or count is not evidence.
- "None." also comes out for an ungraded downclimb or a slide or gully that may hold snow. The descent note may stay.
- A descent note comes out when it goes up another formation, only names another route, lowers off with no station named, or is vague.
- A table whose own text calls the line approximate or guessed comes out.
- No note recommends soloing or climbing unroped, whatever the text says.
- Where the text gives one rappel drop over 35 m (about 115 ft) and the draft has no rappels line and the row has none, add the fixed sentence: "A single rope does not reach the stations on this descent, and no single-rope stations are recorded."
- A rope with no spare length over the stored route length does not support a rappel or lowering line.
- Do the rope arithmetic, even where the text states the reach outright: a doubled rope reaches HALF its length (60 m: 30 m, 70 m: 35 m, 80 m: 40 m). If the pitches being rappelled add up to more than that per rappel, the line comes out and the mismatch is reported (`wa_relocated`: "one rappel on a 70 m", 43 m of pitches). Allow only for a traversing route whose text gives the drop itself.
- "None." never goes on a peak whose way down crosses a glacier or snow, whatever the text calls it. A note does not tell a climber to rely on a fixed rope left in place.
