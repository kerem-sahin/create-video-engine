---
name: verify
description: Check a rendered video before anyone sees it: the measurements (blank, frozen or silent stretches, wrong length, missing audio, loudness, numbers nobody gave), then a fresh critic who has not seen the code looks at the frames as a stranger would, and for a lesson or a claim a facts critic checks every sentence on screen against the real source. Use after every draft and final render, and whenever the person asks "is it ready?" or "check this video".
---

# Verify

Two different questions: **is it broken?** (measured) and **is it good?** (looked at by someone who did not make it).

## 1. Measure

```
npx create-video-engine verify brands/<brand>/videos/<slug> --mp4 <rendered.mp4>
```

- Exit `1`: it is broken (blank or frozen stretch, empty first frame, wrong length, no sound when sound is expected, HyperFrames' own check failing). Fix, render, verify again; never show a broken video as done.
- Exit `2`: something could not be checked. That is not a pass: fix the cause or tell the person exactly what was not checked.
- Exit `0`: nothing is broken. Three warnings are hard limits all the same and must be fixed: `loudness` (not −16 LUFS ±1, or true peak above −1 dBTP), `numbers` (a number on screen that `BRIEF.md` does not have) and `SAFE ZONE` (at 9:16, text in the top 270, bottom 420 or right 130 px, where the platform's buttons sit; measured at HyperFrames' layout sample times, so check moved text with `snapshot` too). The other **warnings** are questions for your eye: a still stretch, a large empty area, a small subject, a weak first frame, a cut off the beat, the same transition again, the same layout again (`layout`: it names the cuts whose two shots sit alike, and another brand of the studio whose skeleton this video repeats). Look at that moment and decide; if you keep it, say why in one line in the hand-over.

`.cve/verify-report.json` has the details; quote problems with their time ("blank at 6.2–7.0 s").

## 2. Fresh critic

Whoever built the video does not grade it. Start a sub-agent whenever your tool can. Give it **only**:
- `.cve/frames/*.png` (one per shot, named by time) and `.cve/contact-sheet.png`;
- `BRIEF.md` (what the video is for and who it is for);
- the person's `Not liked` and `Never` lines from `taste/NOTEBOOK.md`;
- for a speech-led video, the words spoken at each frame's time;
- the person's own source files the video shows (their print, logo, screen, sketch), so it can compare what is on screen with what they made.

Not the code, not your reasoning, not `STYLE.md` rules. Ask it to:
1. Describe each frame in one line **as a stranger would**: what do I see, what does it tell me? A frame it cannot explain is a finding.
2. List problems ranked **P0** (a viewer would notice and it hurts: unreadable or cut-off text, collisions, an empty or muddy frame, the picture not matching the words, something the person said they dislike, their design shown differently from their own file (other weight, spacing, colour or wording), working marks left in (labels, notes, scan edges), a generic default that could be in anyone's video), **P1** (weakens it), **P2** (polish). Each tied to a frame time.
3. Look at the contact sheet as a whole: could the shots be one frame with the picture swapped? Name the shots that sit alike.
4. Answer: would a stranger stop scrolling at frame 0? Would the person post this?

Fix every P0, then run the critic again on the new frames (a new sub-agent, not the same one). P1 and P2: fix what you can; list the rest in the hand-over. If you cannot start a sub-agent, do the review yourself from the frames alone and say so.

## 3. Facts critic (any video that teaches or claims something)

A video can look right and teach something wrong: in our lessons a caption once said Git's warning the wrong way round, and another left out the commit that makes a fix work. Neither shows in frames. A second sub-agent that has not seen the code gets **only**:
- `.cve/claims.md` (verify writes it): every text on screen in time order, then the real code and recorded output from `sources.json`;
- `BRIEF.md` (who watches, what they should be able to do afterwards);
- read access to the source files and recordings named there, and the right to run the commands again in a copy.

Ask it, for every sentence a viewer reads:
1. **True?** Check it against the recording or the source first, then against what it knows; run it when in doubt. Quote the sentence and what proves or disproves it. Watch always/never/only and before/after.
   **A sentence that retells a message or output** (an error, a warning, a result): write, side by side, who acts on what in the original ("checkout would overwrite your local changes": checkout → your changes) and in the sentence, translated word for word into English, not paraphrased. If the actor and the thing acted on are swapped, it is false, however close it sounds. This is the error a reader misses most.
2. **Complete?** Would a viewer who does exactly what is shown get the promised result? Name a missing step ("commit after `git rm --cached`").
3. **Misleading?** A simplification may leave things out; it may not make the viewer believe something false. A result on screen that depends on a step not shown (a file edited off screen) needs one word about it.
4. **Written right?** Spelling and grammar in the viewer's language, including suffixes on code words and names.

A false sentence or a missing step that breaks the result is a P0: fix it, render, and run the facts critic again (a new sub-agent). Something true but left out on purpose goes in the hand-over. If you cannot start a sub-agent, do this yourself from `claims.md` alone, sentence by sentence, and say so.

## 4. Hand-over

Run the last verify with `--deliver` and give the person the `ready/<brand>-<slug>/` folder it printed (the video and its share copy, one folder down from the studio root). Show them the video, one line per measurement layer, the `MOMENTS` from verify (where to watch and listen), what the critics found and what you changed, and ask: would you post it as it is; if not, the one thing to change; what did you like. Their answers go to `learn`.

You cannot judge taste the way they can; never claim it "looks great".
