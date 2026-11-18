# create-video-engine

> **Stop installing cookie-cutter AI video skills.**  
> **Build your own deterministic, code-first AI video engine on top of [HyperFrames](https://github.com/heygen-com/hyperframes).**

[🇹🇷 Türkçe Dokümantasyon (README.tr.md)](./README.tr.md)

---

## Why This Exists

After reviewing dozens of AI video editing repositories for Claude Code and Codex, one lesson stood out clearly:

1. **Installing a random single-template skill makes every video look identical.**
2. **Long markdown prompt rules alone get forgotten halfway through code generation.**
3. **HyperFrames is the rendering engine — not a complete directorial system on its own.**

`create-video-engine` solves this gap. It is **not** another 50-line prompt wrapper — it is an **Agent Skill + Zero-Dependency Executable CLI** that turns the best mechanics from the ecosystem into **real deterministic scripts** and **your own personalized HyperFrames studio**.

---

## Architecture

```mermaid
flowchart TD
    A["1. Inputs<br/>Website URL, Local HTML, or Reference .mp4"] --> B["2. Brand & Style Extractors<br/>extract-brand.mjs -> frame.md<br/>reverse-engineer-video.mjs -> STYLE.md"]
    B --> C["3. Engine Scaffolder<br/>scaffold-engine.mjs -> Custom HyperFrames Studio<br/>(AGENTS.md + index.html + engine.config.json)"]
    C --> D["4. Four Deterministic Quality Gates<br/>audit-project.mjs (0–100 Score)"]
    D -->|FAIL| C
    D -->|100/100 PASS| E["5. HyperFrames Pipeline<br/>npx hyperframes lint -> check -> snapshot -> render (.mp4)"]
```

---

## The 4 Deterministic Quality Gates (`audit-project.mjs`)

Instead of hoping an LLM remembers your prompt rules, `create-video-engine audit` physically parses your HTML/CSS/GSAP code (and optional rendered PNG/PPM snapshots) and exits non-zero if any gate fails:

| Gate | Inspired By | What It Enforces in Code |
|---|---|---|
| **1. First-Frame Hook Gate** | `brag` | Verifies Scene 1 has a focal hook (`<h1>`, `<h2>`, `<svg>`, `[data-hook]`) visible at `t=0.0s` (`opacity: 1`, `data-start <= 0.15`, no `gsap.from(..., { opacity: 0 })` blank screen). Optionally inspects PNG/PPM pixel variance on frame 1 snapshots. |
| **2. Transition Variety Audit** | `saas-motion-kit` | Scans every `<section>` / `.scene` transition signature (`data-transition` + GSAP tween targets). **Blocks consecutive repeated transitions** and requires `>= 70%` transition variety across the composition. |
| **3. Continuous Carry Continuity** | Clean-room continuous flow | Rejects disconnected "PowerPoint slide" cuts. Requires `#camera-rig`, shared `data-carry` / `data-carry-from` morph anchors across scenes, and overlapping GSAP timeline handoffs (`"-=0.35"`). |
| **4. Visual, Physics & Numeric Gate** | `open-edit` & motion design | Requires SVG `#motion-blur` / CSS blur tweens, rejects robotic `ease: "none"` or `"linear"` on primary entrances, flags kinetic text blocks over `15` words, and extracts every on-screen statistic (`verifiedNumbers`) for fact-checking. |

---

## Quick Start

### Option A: Use as an AI Agent Skill (Claude Code, Cursor, Antigravity, Codex)

Install the skill pack directly into your coding agent:

```bash
npx skills add <your-github-username>/create-video-engine
```

Then ask your agent:
> *"Set up my custom HyperFrames video engine for a 16:9 SaaS launch using https://myproduct.com as brand inspiration."*

### Option B: One-Command Standalone Studio Builder (Zero npm Dependencies)

Requires **Node.js 20+** (plus **FFmpeg / FFprobe** and **Google Chrome / Chromium** for video reverse-engineering and MP4 rendering).

```bash
# 1. Check your local environment (Node, FFmpeg, FFprobe)
npx create-video-engine doctor

# 2. Build a 100% self-contained personal studio in ONE command
#    (extracts brand -> frame.md, reverse-engineers MP4 -> STYLE.md, bundles local scripts & skills)
npx create-video-engine init ./my-studio \
  --preset saas-launch \
  --lang en \
  --url https://example.com \
  --video ./reference.mp4

# 3. Audit & render directly to MP4 inside your new studio
cd ./my-studio
npm run audit
npm run render
# -> outputs ./out/video.mp4 + ./out/frame-0.1s.png

# 4. Or preview & render via HyperFrames CLI
npx hyperframes preview
npx hyperframes lint && npx hyperframes check && npx hyperframes render
```

You can also invoke each building block standalone (`extract-brand`, `reverse-video`, `analyze-audio`, `auto-cut`, `audit`, `render`) — run `npx create-video-engine --help` for full flags.

---

## Multi-Profile Libraries (`profiles/`) & Component Registry

Run multiple channels, apps, or clients out of **one studio** without overwriting styles:

```bash
# 1. Add a 16:9 YouTube channel profile with developer/creator components
npx create-video-engine profile create youtube-channel \
  --target ./my-studio \
  --preset talking-head-broll \
  --aspect 16:9 \
  --components youtube-lower-third,code-terminal,metric-counter,before-after-split

# 2. Add a 9:16 mobile app profile from a real website & screenshots
npx create-video-engine profile create my-app \
  --target ./my-studio \
  --preset kinetic-reels \
  --aspect 9:16 \
  --url https://myapp.com \
  --assets ./screenshots

# 3. List all profiles or compose a ready-to-render video from any profile
npx create-video-engine profile list --target ./my-studio
npx create-video-engine profile compose my-app --target ./my-studio
```

### Included Scene Components (`npx create-video-engine components` — 10 Anti-Slop Blocks)
* `device-mockup` — 3D framed iPhone / desktop preview displaying real screenshots
* `kinetic-typography` — Beat-locked headline with marker highlight & word-stagger rhythm
* `code-terminal` — macOS terminal card with command prompt & verified pass badge
* `metric-counter` — Dual verified KPI cards with animated bar fills
* `youtube-lower-third` — Chapter banner, creator lower-third & subscribe CTA
* `before-after-split` — Side-by-side legacy vs. automated engine comparison
* `cursor-demo` — Oversized `110px` tip-anchored (`21% 14%`) cursor clicking an interactive card with click ripple
* `typing-bar` — Live natural-language input bar with marker highlights and preview card drop
* `rail-captions` — Drop / Rail / Embed caption layout keeping the composition centered
* `signature-outro` — Rounded app icon, title, subtitle, staggered feature chips, CTA & truthful trust line

### Codebase Harvesting, Procedural Sound Pass & Anti-Repetition Ledger
* **`harvest-repo`:** Auto-extracts colors (including Tailwind v4 `oklch()` & Swift `Theme.swift`), real product copy, and app icons/screenshots directly from a local repository (`--repo`).
* **`sound-pass`:** Synthesizes beat-locked procedural music (`nylon-guitar`, `electric-piano`, `marimba-pluck`, `oud-hicaz`) + one-room reverb foley (`click`, `swish`, `tick`, `chime`, `stamp`) + **Top 5 Risk Timestamps** for quick human spot-checking.
* **Cross-Video History Ledger (`history.json`):** Automatically rotates transitions and musical palettes across consecutive runs for the same profile so your channel never outputs clones.
* **`analyze-audio` & `auto-cut`:** Extracts BPM/beats (`beats.json`), removes dead-air silences from raw MP4s, normalizes audio (`-15 LUFS`), pads audio (`apad`), and tags exports with explicit `bt709` color space + optional `--poster` capture.

---

## Presets Included

| Preset | Default Aspect | Pacing Profile | Ideal For |
|---|---|---|---|
| `saas-launch` | `16:9` (1920x1080) | Dynamic SaaS Launch | Product demos, feature drops, landing page reels |
| `kinetic-reels` | `9:16` (1080x1920) | High-Velocity Kinetic | TikTok, Reels, YouTube Shorts typography hooks |
| `talking-head-broll` | `16:9` (1920x1080) | Dynamic SaaS Launch | Speaker cutdowns + automated motion B-roll cards |
| `cinematic-explainer` | `16:9` (1920x1080) | Cinematic Editorial | Narrative explainers, 3D card depth, slow camera drifts |

---

## Repository Layout

```text
create-video-engine/
├── SKILL.md                          # Main single-skill entry point (npx skills add)
├── bin/cli.mjs                       # Unified CLI entrypoint (init, profile, harvest-repo, sound-pass, components, analyze-audio, auto-cut, audit, render, doctor)
├── scripts/
│   ├── audit-project.mjs             # 4 Deterministic Quality Gates + PNG/PPM snapshot inspector
│   ├── extract-brand.mjs             # URL/HTML -> WCAG-checked frame.md generator (supports oklch/hsl & dark-mode CSS vars)
│   ├── harvest-repo.mjs              # Local repo -> colors, copy, icons & screenshots harvester
│   ├── reverse-engineer-video.mjs    # FFmpeg hard-cut & soft-fade analyzer -> STYLE.md + storyboard-recipe.json
│   ├── profile-manager.mjs           # Multi-brand/channel profile library manager & history-aware composer
│   ├── components-registry.mjs       # 10 reusable anti-slop motion components
│   ├── sound-pass.mjs                # Procedural beat-locked music & room-reverb foley + 5 risk timestamps
│   ├── analyze-audio.mjs             # FFmpeg BPM, beat timestamps & silence extractor -> beats.json
│   ├── auto-cut.mjs                  # FFmpeg dead-air remover & EBU R128 loudness normalizer
│   ├── render-video.mjs              # Built-in headless Chrome CDP + FFmpeg BT.709 MP4 & poster renderer
│   ├── scaffold-engine.mjs           # Self-contained personal studio builder
│   └── lib/                          # Shared zero-dependency HTML/color/preset/CLI utilities
├── skills/
│   ├── create-video-engine/SKILL.md  # Meta-engine builder skill
│   ├── video-quality-gates/SKILL.md  # Gate troubleshooting & enforcement skill
│   └── reverse-engineer-video/SKILL.md
├── references/
│   ├── transition-atlas.md           # 12 non-repeating HyperFrames transitions
│   └── gsap-hyperframes-patterns.md  # Deterministic timeline & SVG motion blur recipes
└── tests/run-tests.mjs               # Automated test suite (gates, FFmpeg reverse-engineering, scaffolding)
```

---

## Running Tests Locally

```bash
npm test
```

## License

MIT — See [LICENSE](./LICENSE). Built to extend [HeyGen HyperFrames](https://github.com/heygen-com/hyperframes).
