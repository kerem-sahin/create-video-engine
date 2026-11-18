---
name: create-video-engine
description: Build a custom, deterministic AI video engine on top of HyperFrames with brand extraction (frame.md), reference video reverse-engineering (STYLE.md), and 4 automated quality gates.
compatibility: claude-code, cursor, codex, antigravity, gemini-cli
---

# Create Video Engine (HyperFrames Meta-Skill)

Use this skill to assemble a bespoke HyperFrames video production engine instead of relying on generic templates.

## Workflow
1. **One-Command Standalone Studio Builder** — Build a complete self-contained studio (including `frame.md`, `STYLE.md`, bundled `scripts/`, `package.json`, and `.claude/skills/video-director/SKILL.md`):
   ```bash
   npx create-video-engine init ./my-studio --preset saas-launch --lang en --url "<URL>" --video "<ref.mp4>"
   ```
2. **Multi-Profile Libraries (`profiles/`) & Repo Harvesting** — Maintain separate brand/channel identities (including auto-harvesting colors, features & screenshots via `--repo`) and compose with 10 anti-slop components (`device-mockup`, `kinetic-typography`, `code-terminal`, `metric-counter`, `youtube-lower-third`, `before-after-split`, `cursor-demo`, `typing-bar`, `rail-captions`, `signature-outro`):
   ```bash
   npx create-video-engine profile create my-app --target ./my-studio --preset kinetic-reels --aspect 9:16 --repo /path/to/app
   npx create-video-engine profile compose my-app --target ./my-studio --components device-mockup,typing-bar,cursor-demo,signature-outro
   ```
3. **Procedural Sound Pass, Beat-Sync & Raw Video Auto-Cut:**
   ```bash
   npx create-video-engine sound-pass --html ./index.html --style nylon-guitar --output ./soundtrack.wav --report ./sound-report.json
   npx create-video-engine analyze-audio --audio ./track.wav --output ./beats.json
   npx create-video-engine auto-cut --video ./raw.mp4 --output ./clean.mp4 --normalize
   ```
4. **Audit & Render to MP4:**
   ```bash
   cd ./my-studio
   npm run audit
   npm run render
   node ./scripts/audit-project.mjs ./index.html --snapshot ./out/frame-0.1s.png
   ```
   *(Or use `npx hyperframes lint && npx hyperframes check && npx hyperframes render`.)*

Read [../../references/transition-atlas.md](../../references/transition-atlas.md) and [../../references/gsap-hyperframes-patterns.md](../../references/gsap-hyperframes-patterns.md) before authoring scenes.
