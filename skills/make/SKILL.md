---
name: make
description: Make a new video for a brand that already has a taste file — brief, three story options, a numeric spec, the HyperFrames build, verification and hand-over. Use when the person asks for a video, a launch video, a demo, a Reel/TikTok/Short or a promo for a brand in this studio.
---

# Make: a video in this brand's taste, not a template's

The `hyperframes` skill (in `skills/hyperframes/`) is the authority on **how** to write a composition: its contract, timing, assets, determinism. Read its `SKILL.md` and `references/` the first time in a session. This skill decides **what** to make and keeps it inside the brand's taste. Where the two disagree on look or rhythm, `STYLE.md` wins; on the composition contract, HyperFrames wins.

All commands run from the studio root. `<dir>` below is `brands/<brand>/videos/<slug>`.

## 0. Preconditions

- `brands/<brand>/taste/STYLE.md` exists. If not, run the `setup` skill first.
- Read, in this order: `STYLE.md` (all of it), `taste/CHANGES.md` (last 10 entries), `taste/ledger.json` (last 5 videos), the `.txt` reasons in `taste/examples/rejected/` and `approved/`. These are the person's taste so far; do not re-ask what they already answered.

## 1. Brief (one message, prefilled)

Ask in **one** message, each item with your best guess so the person can say "yes":

1. **What this video is for**: a launch, one feature, an update, a how-to. One sentence.
2. **Destination** → aspect and length. Default: `STYLE.md` `format`.
3. **The facts it must show**: real numbers, real feature names, real UI. Every number on screen must come from the person or the product, never from you.
4. **The ending**: what the viewer should do (download, star, visit) and the exact words.
5. **Real material**: which screenshots, screen recordings or capture pages to use. Product shots must be the real product UI, never a mock-up you invented.

Write the answers to `<dir>/BRIEF.md`.

## 2. Three stories, the person picks

Write three different storylines, three to five lines each, in the brand's voice. They must differ in **structure**, not only in wording: e.g. problem → product → proof; one continuous product walk-through; a single bold claim proven three ways.

Avoid the structures, transitions and accent use of the last videos in `ledger.json`. If a story repeats the previous video's structure, say so next to it.

Show all three. The person picks one (or merges). Record the choice in `BRIEF.md`.

## 3. Create the project

```
npx hyperframes init <dir> --example blank --resolution <landscape|portrait|square> --skip-skills --non-interactive
cp brands/<brand>/taste/STYLE.md <dir>/frame.md
```

Copy only the assets you will use into `<dir>/assets/` (from `brands/<brand>/capture/`, the person's screenshots, the repo). Fonts the brand uses and HyperFrames doesn't bundle go to `<dir>/assets/fonts/*.woff2` with `@font-face`; check Turkish/other glyphs if the on-screen language needs them.

## 4. Spec before code

Write `<dir>/SPEC.md` (HyperFrames' `references/spec.md` format) before any scene:

- **LOOK**: from `frame.md` only — hex values, families, weights. No new colours.
- **RHYTHM**: shot lengths and cut rate inside `STYLE.md` `rhythm`. Total length inside `format.length`.
- **MOTION**: eases and durations from `STYLE.md` `motion`, as numbers.
- **SHOTS**: a table — start, end, what is on screen, the real asset used, the line of copy, the transition out.
- **BANNED**: everything in `never`, plus the transitions and structure of the previous video from `ledger.json`.
- **SIGNATURE**: where the brand's signature element appears.

- **SOUND**: the cue list — time, the visible action it belongs to, the effect file, the gain (from `STYLE.md` `sound`).
- **TYPE**: every on-screen text ≥ `format.min_text_px` (default 48 px at 16:9). Small labels may go to 32 px only if they are decoration, not information.

Every adjective in the spec becomes a number. If a value isn't in `STYLE.md`, write `chosen:` next to it so `learn` can confirm or reject it later.

## 5. Build

Follow the `hyperframes` skill to build the scenes. Then loop:

```
npx hyperframes check <dir> --json
```

until there are **no errors**. Read the warnings; fix the ones that a viewer would see (overflow, unreadable text, dead stretches).

**Transitions never pass through an empty frame.** The next scene's main content is on screen on its first frame (it may still be moving in); never fade one scene fully out before the next fades in. A cut is better than a gap.

### Sound

Every visible action that would make a sound in the real world (a keystroke, a click, a confirmation) gets one short effect, synced to the frame it happens. A logo or end card appearing is not such an action: no sound there unless `STYLE.md` names one.

**Trailer sounds are banned by default**: bass impacts, booms, whooshes, risers, swells and glitches (`impact-bass-*`, `whoosh*`, `riser`, `glitch-*`) make a product video sound like a movie trailer. Use them only if `STYLE.md` `sound` names them explicitly. If the product has its own sound for the moment (see `STYLE.md`), use the bundled effect closest in character to it.

- **Effects**: `skills/media-use/audio/assets/sfx/` (HyperFrames bundled, Pixabay Content License: commercial use allowed, no attribution required; see its `CREDITS.md` and `manifest.json` for what each file is). Copy the ones you use to `<dir>/assets/sfx/`.
- **Music** (unless `STYLE.md` says `music: none`): never ask the person for a file. Run
  ```
  npx create-video-engine music --mood "<STYLE.md music_mood>" --duration <root data-duration> --out <dir>
  ```
  It finds a CC0 or CC BY track on Openverse, or generates a calm bed when offline or when nothing fits, trims it to the exact length with fades, and writes the credit to `<dir>/CREDITS.md`. Mount it as one `<audio id="music" class="clip" src="assets/music/<file>" data-start="0" data-duration="<length>" data-volume="<music_gain>" data-track-index="<its own lane>">`. If the credit says CC BY, the attribution line goes into the hand-over and into the post's description — that is the licence's condition. Never use MusicGen (its weights are CC-BY-NC) or tracks marked NC/SA/ND.
- **Balance**: effects sit 6–10 dB above the bed; with music, `verify` judges integrated loudness (−16…−12 LUFS).
- Each sound is an `<audio id="sfx-01" class="clip" src="assets/sfx/<file>" data-start="<t>" data-duration="<len>" data-volume="<gain>" data-track-index="<lane>">` on the root; overlapping sounds go on another lane.
- After rendering, `verify` reports the true peak. Effects-only audio should land at −6…−1 dBTP; if it reports "too quiet", raise the gains (HyperFrames allows up to 3.98) and re-render.

Look at it before rendering the whole thing:

```
npx hyperframes snapshot <dir> --at <the start of every shot> -o <dir>/snapshots
```

Compare each still with `SPEC.md` and `STYLE.md`. Fix what doesn't match.

## 6. Render and verify

```
npx hyperframes render <dir> --quality draft -o <dir>/renders/draft.mp4
npx create-video-engine verify <dir> --mp4 <dir>/renders/draft.mp4
```

Follow the `verify` skill completely (measurements, then fresh-eyes review). Fix, re-render, re-verify. When it exits 0:

```
npx hyperframes render <dir> --quality delivery -o <dir>/renders/<slug>.mp4
npx create-video-engine verify <dir> --mp4 <dir>/renders/<slug>.mp4
```

The delivered file is only the one that passed verify.

## 7. Record it in the ledger

Append to `brands/<brand>/taste/ledger.json` `videos`:

```json
{ "slug": "<slug>", "date": "YYYY-MM-DD", "aspect": "16:9", "length": 24,
  "structure": ["hook: …", "product walk", "proof", "end card"],
  "transitions": ["hard cut", "push", "mask wipe"],
  "accent": "#hex", "music": null, "verified": true, "feedback": null }
```

## 8. Hand over

Give the person: the file path, one line per verify layer, and the five questions from the `verify` skill. Their answers are the input of the `learn` skill — start it as soon as they reply.

Do not describe the video as great, cinematic or stunning. Say what it is and what was checked.
