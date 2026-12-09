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

# Ours. Starting points for the first video; the notebook and the person's notes override them.
motion:
  ease: { enter: "power3.out", exit: "power2.in" }
  durations: { enter: [0.4, 0.7], hold_min: 1.2 }   # seconds
  camera: { push_in_max: 1.12 }
  spring: { preset: settle, stiffness: 180, damping: 16 }   # preset: snappy | soft | settle (CVE.ease in parts/cve-motion/cve-motion.js, installed with `add cve-motion`); stiffness/damping are that preset's values
  continuity: carry           # carry = a shared element crosses each cut | colour = a shared colour/shape position only

rhythm:
  shot_length: [1.5, 3.5]     # seconds, min–max
  cuts_per_10s: [3, 5]
  source: default             # measured | interview | default

format: { aspect: "16:9", length: [20, 35], fps: 30, min_text_px: 48 }   # min_text_px: 48 for 16:9 social, 40 for 9:16, 32 for a README/website hero

never:
  - "Inter, Space Grotesk, Instrument Serif, Geist or JetBrains Mono as the display face"
  - "centered white headline on a dark gradient"
  - "purple-blue gradients, glassmorphism cards, sparkle motifs"

# This brand's own compositions: where the subject and the words sit. make picks one per shot, never
# the same twice in a row; verify measures it from the pixels. 3-5 entries, each from the brand's world.
# A brand with several works in WORK.md (a person sharing their own projects): each work has its own family in
# NOTEBOOK.md → "Layouts by work"; keep here only what every work shares, or leave it empty (layouts: []).
layouts:
  - name: "<short name, e.g. ticket>"
    from: "<where in the brand's world it comes from: the app's spot card, the shop window, the label>"   # source:
    frame: "<where things sit: e.g. the photo card fills the width edge to edge, the title inside the card at its foot, nothing above it>"
  # - name: … (at least one without a headline, one where the words or a number carry the frame alone, one close detail)

signature: "<the one recurring element, from the brand's own world — ideally something the product itself does>"

sound:
  track: null            # the person's own track (a file they own the rights to); without one the video has no music and they add a sound when posting
  product_sound: null    # the product's own sound if it has one ("a soft bell on save"), exactly as found
---

## What this brand is

<Two or three plain sentences: what it does, for whom, where it lives. Describe; don't sell.>

## Voice

<Language(s). Sentence length. Words it uses. Words it never uses. Example headline in its voice.>

## Do

- <concrete, checkable>

## Don't

- <concrete, checkable — the prose version of `never`, with reasons>

What this person liked, disliked and banned lives in `NOTEBOOK.md` next to this file.
