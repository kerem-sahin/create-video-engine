---
name: create-video-engine
description: Build a custom, deterministic AI video engine on top of HyperFrames. Use when a user wants to set up their own video production system, extract brand tokens from a URL into frame.md, reverse-engineer a reference MP4 into STYLE.md, or enforce automated quality gates (first-frame hook, transition variety, carry continuity, visual safety) before rendering MP4 videos.
compatibility: claude-code, cursor, codex, antigravity, gemini-cli
---

# Create Video Engine (HyperFrames Meta-Skill)

Instead of generating cookie-cutter videos from generic prompts, use this skill to build and operate a **personalized, deterministic video engine** powered by **HyperFrames** (`heygen-com/hyperframes`) and verified by executable Node.js scripts.

## Mode A: Build the User's Custom Video Engine (First-Time Setup)

Ask the user 3 concise questions (or infer from provided links/files):
1. **Format & Preset:** `saas-launch` (16:9), `kinetic-reels` (9:16), `talking-head-broll` (16:9), or `cinematic-explainer` (16:9).
2. **Brand Identity (Optional):** A website URL or HTML file to extract palette, WCAG-safe contrast, and fonts into `frame.md`.
3. **Reference Style (Optional):** An `.mp4` reference video to reverse-engineer cut pacing and storyboard beats into `STYLE.md`.

Then run the deterministic **one-command standalone builder** (or run each extractor separately):
1. Check environment readiness:
   ```bash
   npx create-video-engine doctor
   ```
2. Build a **100% self-contained studio directory** (bundles `scripts/`, `references/`, `package.json`, `frame.md`, `STYLE.md`, `.claude/skills/video-director/SKILL.md`, and `index.html`):
   ```bash
   node ./scripts/scaffold-engine.mjs --target <dir> --preset <preset> --aspect <16:9|9:16|1:1> --lang <en|tr> [--url "<URL>" | --html "<site.html>"] [--video "<ref.mp4>"]
   ```
3. *(Multi-Brand / Multi-Channel Support & Zero-Config Repo Harvesting)* Create separate brand/channel libraries inside `profiles/` (including auto-harvesting colors, features, and screenshots from a local repo via `--repo`), and automatically rotate transitions/music across runs using `history.json`:
   ```bash
   node ./scripts/profile-manager.mjs create youtube-channel --target <dir> --preset talking-head-broll --aspect 16:9 --lang en
   node ./scripts/profile-manager.mjs create product-app --target <dir> --preset kinetic-reels --aspect 9:16 --repo /path/to/app
   node ./scripts/profile-manager.mjs compose product-app --target <dir> --components device-mockup,typing-bar,metric-counter,signature-outro
   ```
4. *(Audio Beat-Sync, Procedural Sound Pass & Talking-Head Auto-Cut)* Extract beats, synthesize beat-locked music + one-room reverb foley (`soundtrack.wav` + 5 risk timestamps), or strip dead-air silences & normalize audio:
   ```bash
   node ./scripts/sound-pass.mjs --html ./index.html --style nylon-guitar --output ./soundtrack.wav --report ./sound-report.json
   node ./scripts/analyze-audio.mjs --audio ./music.wav --output ./beats.json
   node ./scripts/auto-cut.mjs --video ./raw-talking-head.mp4 --output ./clean.mp4 --normalize
   ```
5. *(Optional)* Also initialize HyperFrames Studio inside `<dir>`:
   ```bash
   cd <dir> && npx hyperframes init .
   ```

## Mode B: Produce & Render a Video with the Engine

Before writing or editing `index.html`, read:
- `frame.md` (camera safe zones, palette, viewing-distance font sizes)
- `STYLE.md` (pacing cadence, shot windows, carry anchors)
- [references/transition-atlas.md](references/transition-atlas.md)
- [references/gsap-hyperframes-patterns.md](references/gsap-hyperframes-patterns.md)

### Mandatory Verification & Render Pipeline (Do NOT Skip)
Never deliver an `.mp4` until ALL checks pass:
1. **Deterministic Quality Gates:**
   ```bash
   node ./scripts/audit-project.mjs ./index.html
   ```
   Confirm `PASSED (100/100)` across all 4 gates (`firstFrame`, `variety`, `continuity`, `visualSafety`) and review `verifiedNumbers` against the user's prompt brief.
2. **Deterministic BT.709 MP4 Render, Poster & Frame 1 Snapshot Verification:**
   ```bash
   node ./scripts/render-video.mjs ./index.html --audio ./soundtrack.wav --output ./out/video.mp4 --snapshot ./out/frame-0.1s.png --poster ./out/poster.jpg
   node ./scripts/audit-project.mjs ./index.html --snapshot ./out/frame-0.1s.png
   ```
   *(If using HyperFrames CLI directly: `npx hyperframes lint && npx hyperframes check && npx hyperframes render`.)*
