---
name: reverse-engineer-video
description: Reverse-engineer any reference MP4 video or website URL into reusable HyperFrames directorial specifications (STYLE.md, storyboard-recipe.json, and frame.md).
compatibility: claude-code, cursor, codex, antigravity, gemini-cli
---

# Reverse-Engineer Reference Video & Brand

Use this skill when the user shares a reference `.mp4` video they want to emulate, or a brand website URL whose visual system should drive a HyperFrames composition.

## Step 1: Analyze Reference Video (FFmpeg Cut & Cadence Detection)
```bash
npx create-video-engine reverse-video --video ./reference.mp4 --output-dir .
```
If no local `.mp4` exists yet and you want to inspect the target output schema, use `--mock`.

This creates:
- `STYLE.md`: Detected resolution, FPS, total duration, Average Shot Length (ASL), cuts/minute, pacing profile, and non-repeating transition map.
- `storyboard-recipe.json`: Structured shot timings and `carryAnchor` assignments.

## Step 2: Extract Brand Camera System from Website URL
```bash
npx create-video-engine extract-brand --url https://example.com --format 16:9 --output ./frame.md
```
This computes WCAG 2.1 contrast ratios (auto-adjusting low-contrast foreground colors), translates web fonts into viewing-distance video scale (`24px+` minimum, `8%` title-safe margin), and outputs `frame.md`.

## Step 3: Scaffold & Render
Feed both generated specs directly into a new HyperFrames engine:
```bash
npx create-video-engine init ./my-remake --frame-md ./frame.md --style-md ./STYLE.md --recipe ./storyboard-recipe.json
```
