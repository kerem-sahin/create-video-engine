# Lane: explainer

Lessons and explanations without a camera: code, a tool, an idea, how something works. Read after `make` step 0; it adds what is specific to teaching.

## Extra brief questions (fold into the one message)

- Who watches, and what do they already know? ("has never used it" changes every line.)
- The one thing they can do or explain afterwards. A second thing is a second video.
- Which real material: their own code, project, tool, document? Take the example from something they made when you can; it is theirs alone.
- Text on screen only, or their own recorded voice?

## Find the lesson before the stories

Write in `BRIEF.md`:

1. **The question** a viewer would really ask, as a concrete situation ("you typed aaaa, how did the app know?"), not the topic's name ("Sets in Swift"). It is the hook and frame 0.
2. **The shortest true answer**, one sentence.
3. **The trap**: where the obvious answer fails, shown by really trying it (remove the condition in a copy, run it, record what happens). A lesson with a trap is remembered; a definition is not. No honest trap: leave it out.

The three stories differ in how they teach: a question answered, a mistake followed to its cause, one thing taken apart, two ways compared.

## True on screen

- Code and output go on screen only through `real-source`: code read from the file, output from a recorded run. Never typed by hand, never "roughly what it prints". Work on a copy; their project stays untouched. Say on screen when a shown run is an experiment.
- Every sentence is checked against the source or by running it, also the small ones ("always", "only", "must"). A simplification may leave things out; it may not be false. The `verify` skill's facts critic checks this again from `.cve/claims.md` before anyone sees the video.
- Numbers and results drawn as a picture come from the same recording.
- Something you drew to explain (boxes, an input field) must not look like the product's real screen. Tell the person which parts are drawn.

## Teach with the picture

- Show the idea **happening**, in a picture made for this lesson: repeated letters slide into one, a commit moves to another branch, water rises in two glasses at different speeds. Design this scene first; it is the one people remember.
- Code and terminal panels are **evidence, not the lesson**. At most half of the shots may be one, never more than two in a row, and frame 0 is the situation itself (what the viewer typed, saw or lost), not a terminal. The same panel with new text in it is a slide deck. Write in `BRIEF.md` what each shot's picture is before building; a row that says "terminal" again gets another picture.
- A reading pause is at most about 3 s without anything changing; then the next thing happens.
- Show the **least code** that carries the point, usually one to four lines, large. One highlight at a time, on the exact words the line talks about.
- A new term appears after its effect has been seen, with a plain-language meaning next to it.
- One caption at a time, one idea per caption, about 4–9 words, in the viewer's everyday words. The picture changes when the caption does. Reading code takes longer than reading text: nothing competes with a marked line while it is read.
- End with what to remember: at most three lines, the same words used in the lesson.
- 30–50 s for a short. A long lesson is chapters, each with its own question; show the next one's question before the break.

YouTube refuses `<` and `>` in titles and descriptions: spell the operator out in `share-copy.txt`.

## Captions and layout

There are no word timings without a voice: write captions as timed text in the composition. (`captions` is for recorded speech; its `frame-vars.mjs` makes the brand's CSS variables for every explainer.) At 9:16 the lesson lives between the top 270 px and the bottom 420 px; fill that area, and set `"text_led": true` in `shots.json` so verify judges that area instead of the whole frame.

## A series

The second video of a series keeps the first one's frame (header, type, colours, where captions sit) and changes the lesson's picture. Keep what repeats in `brands/<brand>/library/series-<name>/` and import it from each `build.mjs`; never copy it from video to video. Write the series' rules next to it in `SERIES.md`; the person's taste stays in `NOTEBOOK.md`.

## With their voice

Their text is known, so captions come from the script, not from the transcript (speech recognition misspells code words). Place each sentence on the pauses you measure in the recording. Offer no synthetic voice unless they ask.
