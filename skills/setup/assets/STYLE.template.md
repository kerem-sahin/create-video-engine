---
version: 1
name: "<Brand> — taste"
brand: <brand-slug>
updated: <YYYY-MM-DD>

# Normative (HyperFrames reads these from frame.md). Hex only. Real brand values only.
colors:
  ground: "#000000"      # source: <file / capture / sampled from …>
  ink: "#000000"         # source:
  accent: "#000000"      # source:
  # add roles the brand really has: muted, surface, accent-2 …

typography:
  display: { fontFamily: "<family>", weight: 700, tracking: "-0.02em" }   # source:
  body:    { fontFamily: "<family>", weight: 400 }                          # source:
  mono:    { fontFamily: "<family>", weight: 500 }                          # optional

spacing: { safe: "8%" }

# Ours. Numbers, never adjectives.
motion:
  ease: { enter: "power3.out", exit: "power2.in" }
  durations: { enter: [0.4, 0.7], hold_min: 1.2 }   # seconds
  camera: { push_in_max: 1.12 }

rhythm:
  shot_length: [1.5, 3.5]     # seconds, min–max
  cuts_per_10s: [3, 5]
  source: default             # measured | interview | default

format: { aspect: "16:9", length: [20, 35], fps: 30, min_text_px: 48 }   # min_text_px: 48 for 16:9 social, 40 for 9:16, 32 for a README/website hero

never:
  - "Inter, Space Grotesk, Instrument Serif, Geist or JetBrains Mono as the display face"
  - "centered white headline on a dark gradient"
  - "purple-blue gradients, glassmorphism cards, sparkle motifs"

signature: "<the one recurring element, from the brand's own world — ideally something the product itself does>"

sound:
  music: auto            # auto = the tool finds (Openverse CC0/CC BY) or generates a bed; none = silent bed by choice
  music_mood: "<3 words from the feel words, e.g. calm warm quiet>"
  music_gain: 0.5         # the bed sits under the effects
  sfx:                   # one sound per kind of visible action; names from skills/media-use/audio/assets/sfx
    action: click-soft
  volume: [0.25, 0.5]    # starting gains; the render must land at true peak −6…−1 dBTP
  source: "HyperFrames bundled SFX (Pixabay Content License)"
---

## What this brand is

<Two or three plain sentences: what it does, for whom, where it lives. Describe; don't sell.>

## Voice

<Language(s). Sentence length. Words it uses. Words it never uses. Example headline in its voice.>

## Do

- <concrete, checkable>

## Don't

- <concrete, checkable — the prose version of `never`, with reasons>

## References

| Reference | Taken (grammar) | Not taken | measured / guessed |
|---|---|---|---|
| <name> | <shot length, title entry…> | <its palette, logo, content> | measured |

## Learned

<!-- The learn skill appends here: date · video · rule · why -->
