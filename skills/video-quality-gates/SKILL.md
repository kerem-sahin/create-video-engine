---
name: video-quality-gates
description: Run and fix the 4 deterministic HyperFrames video quality gates (First-Frame Hook Gate, Transition Variety Audit, Continuous Carry Check, and Visual/Motion Safety Gate) before rendering MP4 output.
compatibility: claude-code, cursor, codex, antigravity, gemini-cli
---

# Video Quality Gates (`audit-project`)

Use this skill whenever validating or fixing a HyperFrames HTML/CSS/GSAP video composition prior to `npx hyperframes render`.

## Running the Audit
```bash
npx create-video-engine audit ./index.html
# Optional: also inspect a captured frame 1 snapshot (.png or .ppm)
npx create-video-engine audit ./index.html --snapshot ./frame-0.1s.png
```

## How to Fix Each Gate Failure

1. **`firstFrame` (First-Frame Hook Gate):**
   - **Cause:** Scene 1 has `opacity: 0` at `t=0.0s`, uses `gsap.from('#scene-1', { opacity: 0 })` at `t=0`, sets `data-start > 0.15`, or lacks an `<h1>`/`<svg>`/`[data-hook]`.
   - **Fix:** Ensure Scene 1 (`#scene-1`) starts at `opacity: 1`, `data-start="0"`, and animates scale/position micro-motion (`scale: 0.94 -> 1`) instead of fading from an empty screen.

2. **`variety` (Transition Variety Audit):**
   - **Cause:** Two consecutive `<section class="scene">` blocks share the same `data-transition`, transitions are unspecified, or variety score is below `70%`.
   - **Fix:** Assign distinct `data-transition` tokens from `references/transition-atlas.md` (e.g., `scale-pop-hook` -> `clip-wipe-right` -> `3d-perspective-tilt` -> `iris-zoom-lock`).

3. **`continuity` (Continuous Camera & Carry Check):**
   - **Cause:** Scenes act like disconnected slides with no `#camera-rig`, no `data-carry` anchors, and no timeline overlap.
   - **Fix:** Wrap all scenes in `<div id="camera-rig" data-camera-rig="true">`, pass shared `data-carry="..."` / `data-carry-from="..."` elements between adjacent scenes, and overlap GSAP handoffs with `"-=0.35"`.

4. **`visualSafety` (Visual, Physics & Numeric Claims Gate):**
   - **Cause:** Missing `<filter id="motion-blur">` / blur tween, robotic `ease: "none"` or `"linear"`, or kinetic text blocks exceeding 15 words.
   - **Fix:** Add `<filter id="motion-blur">`, replace `linear`/`none` with `expo.out` / `power4.inOut` / `back.out(1.4)`, trim every text block to <= 15 words, and verify all numbers listed in `verifiedNumbers` against the user prompt.
