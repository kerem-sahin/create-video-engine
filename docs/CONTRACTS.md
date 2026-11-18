# Contracts (Phase 1)

The fixed interfaces every part of `create-video-engine` builds against. Change them here first, then in code.

## 0. Principles

- **Thin layer on HyperFrames.** Never reimplement what `hyperframes` does (render, lint, check, capture, snapshot). Call it.
- **Pinned engine.** One HyperFrames version per release: `HYPERFRAMES_VERSION` in `src/lib/constants.mjs` (currently `0.9.67`). Studios install exactly that version locally. Never `@latest`, never `skills update`.
- **No runtime npm dependencies** in this package. Node ≥ 22 built-ins only (`node:child_process`, `node:fs`, `node:test`, …). External tools: `ffmpeg`, `ffprobe`, and the studio's local `hyperframes`.
- **No telemetry** of our own. Every `hyperframes` call we make sets `HYPERFRAMES_TELEMETRY=0` and `DO_NOT_TRACK=1`.
- **Never report success that wasn't measured.** A check that could not run is `skipped` or `error`, never `pass`.
- ESM (`.mjs`), no TypeScript build step, no bundler.

## 1. This repository

```
create-video-engine/
├── package.json            name create-video-engine, "type":"module", bin, engines node>=22, zero deps
├── bin/cli.mjs             dispatcher only (no logic)
├── src/
│   ├── lib/                constants.mjs, exec.mjs, log.mjs, fsx.mjs   (shared helpers)
│   ├── doctor.mjs          export async function runDoctor(argv) → exit code
│   ├── init.mjs            export async function runInit(argv)  → exit code
│   ├── verify/index.mjs    export async function runVerify(argv) → exit code
│   └── refs/index.mjs      export async function runRefs(argv)  → exit code
├── skills/                 our agent skills (SKILL.md + assets), copied into studios by init
│   ├── setup/  make/  verify/  learn/
├── templates/studio/       files copied verbatim into a new studio
├── docs/
└── tests/                  node:test, run with `npm test` (`node --test tests/*.test.mjs`; Node 24 rejects a bare directory)
```

CLI surface (`npx create-video-engine <command>`):

| Command | Purpose |
|---|---|
| `doctor [--json]` | environment check |
| `init <dir> [--no-install] [--json]` | create a studio |
| `verify <video-project-dir> [--mp4 <file>] [--json] [--no-hf-check]` | layers 1–2 of verification |
| `refs <video-file> --out <dir> [--json]` | analyse a reference video into grammar notes |
| `music --mood "<words>" --duration <s> --out <video-project-dir> [--bpm <n>] [--offline] [--json]` | find or generate a music bed (§6) |
| `--help`, `--version` | |

Exit codes for every command: `0` ok · `1` checks ran and found errors · `2` could not run / something skipped that was required · `64` bad usage.

## 2. A studio (what `init` creates)

One person, many brands. Each brand has its own taste.

```
<studio>/
├── studio.json             { "schema":1, "engine":"create-video-engine@<ver>", "hyperframes":"0.9.67", "brands":[] }
├── package.json            private; devDependencies { "hyperframes": "0.9.67" } exact; scripts below
├── AGENTS.md               entry point for any agent (what this studio is, where skills are, the golden rules)
├── CLAUDE.md               single line: @AGENTS.md
├── .gitignore              node_modules/, .hyperframes/, *.mp4 under videos/*/out/, renders/
├── skills/                 canonical copies: ours (setup, make, verify, learn) + HyperFrames' bundled
│                           (hyperframes, hyperframes-cli, media-use) copied from node_modules/hyperframes/dist/skills
├── .claude/skills/         same skill folders, copied (Claude Code discovery). No symlinks.
└── brands/
    └── <brand-slug>/
        ├── brand.json      { "name", "slug", "sources": { "url"?, "repo"?, "screenshots"? }, "createdAt" }
        ├── capture/        `hyperframes capture` output (if a URL was given)
        ├── references/     <ref-slug>/ = output of `create-video-engine refs`
        ├── taste/
        │   ├── STYLE.md    the brand's taste (format §3)
        │   ├── CHANGES.md  append-only log of taste changes
        │   ├── ledger.json { "videos": [ { "slug","date","transitions":[],"structure":[],"accent":"#hex","music":null } ] }
        │   └── examples/   approved/ and rejected/ frames (PNG) with a one-line .txt reason each
        └── videos/
            └── <video-slug>/   a HyperFrames project; its root `frame.md` is a copy of taste/STYLE.md at make time
```

Studio `package.json` scripts: `"doctor": "create-video-engine doctor"`, `"verify": "create-video-engine verify"`, `"hf": "hyperframes"`. `create-video-engine` itself is also a devDependency (same version as the one that ran `init`), unless `init` runs from a local checkout, then `file:` path.

## 3. STYLE.md format

`STYLE.md` **is a HyperFrames `frame.md`**: HyperFrames reads `frame.md` at a project root and treats its frontmatter `colors`, `typography`, `spacing`, `components` as normative and the prose as intent. We add our own keys; HyperFrames ignores keys it doesn't know.

```yaml
---
version: 1
name: <Brand> — taste
brand: <brand-slug>
updated: 2026-11-18
colors:                 # normative. hex only. roles, not just names
  ground: "#F1F0EC"
  ink: "#111111"
  accent: "#34C759"
typography:             # normative. real families the brand uses
  display: { fontFamily: "Bricolage Grotesque", weight: 800, tracking: "-0.02em" }
  body:    { fontFamily: "Geist", weight: 400 }
  mono:    { fontFamily: "Geist Mono", weight: 500 }
spacing: { safe: "8%" }
motion:                 # ours. numbers, never adjectives
  ease: { enter: "power3.out", exit: "power2.in" }
  durations: { enter: [0.35, 0.6], hold_min: 1.2 }
  camera: { push_in_max: 1.15 }
rhythm:                 # ours. from references when measured
  shot_length: [1.2, 3.5]
  cuts_per_10s: [3, 6]
  source: measured | interview | default
format: { aspect: "16:9", length: [20, 35], fps: 30 }
never:                  # ours. hard bans, each one checkable or at least concrete
  - "Inter or Space Grotesk as display face"
  - "zoom-blur transitions"
signature: "<the one recurring element that makes this brand recognisable>"
---
```

Prose sections, in this order: `## What this brand is` · `## Voice` (copy rules, language, banned words) · `## Do` · `## Don't` · `## References` (what was taken from each reference and what was not; mark **measured** vs **guessed**) · `## Learned` (rules added by the learn skill, each with the video it came from).

Rules: every value traceable to a source (capture, screenshot, reference, interview answer) or marked `default`. No invented brand values.

## 4. `verify` report (`<video-project>/.cve/verify-report.json`)

```json
{
  "schema": 1,
  "ok": false,
  "project": "<abs path>",
  "mp4": "<abs path or null>",
  "startedAt": "ISO", "durationMs": 0,
  "tools": { "ffmpeg": "9.0.2", "hyperframes": "0.9.67" },
  "layers": {
    "hfCheck": { "status": "pass|fail|skipped|error", "reason": "", "summary": { "<section>": { "ok": true, "errors": 0, "warnings": 0 } }, "findings": [] },
    "mp4":     { "status": "pass|fail|skipped|error", "reason": "", "checks": [ { "id": "first-frame", "status": "pass|fail|warn|skipped|error", "message": "", "at": 0.0, "data": {} } ] }
  },
  "contactSheet": "<abs path or null>",
  "skipped": ["<id>: <reason>"]
}
```

`ok` is true only if every required layer has `status: "pass"` and no check is `fail`/`error`. `warn` does not fail. Exit code follows §1.

Layer 1 = `hyperframes check --json` run in the project with the studio's local binary. Parse the JSON, not the exit code alone (HyperFrames' exit code and `ok` can disagree; trust `ok` and section `errorCount`).

Layer 2 checks on the rendered MP4 (ffprobe/ffmpeg only):

| id | rule | severity |
|---|---|---|
| `probe` | file readable, has video stream; record w/h/fps/duration/audio | error if unreadable |
| `duration` | duration matches root `data-duration` of `index.html` within 1 frame; frame count = duration × fps ±1 | fail |
| `first-frame` | frame 0 is not blank/near-black/near-uniform (platforms use it as the thumbnail) | fail |
| `blank-stretch` | black or near-uniform stretch: 0.5–1 s warn (can be an intended beat), ≥ 1 s fail; final 0.5 s ignored | warn / fail |
| `near-empty` | content coverage (share of pixels differing from the background luma by > 12) under 0.4 % for ≥ 0.2 s, outside the first 0.1 s / last 0.5 s (background plus a tiny label) | warn |
| `frozen-stretch` | mid-video: warn 2–3 s, fail ≥ 3 s. A still that runs to the end (end card): fail only ≥ 5 s | warn / fail |
| `audio-present` | if the composition contains `<audio>` or `data-has-audio="true"`, the MP4 has an audio stream | fail |
| `loudness` | sparse audio (< 40 % of time above −50 dB): true peak −6…−1 dBTP ("effects too quiet" / "may clip"); otherwise integrated −16…−12 LUFS and true peak ≤ −1 dBTP. `data` carries LUFS, LRA, true peak, non-silent share and the rule used (note: only comparable on ffmpeg 8.0.1) | warn |
| `contact-sheet` | write `.cve/contact-sheet.png` (one frame per second, tiled) for the critic and the human | — |

## 5. `refs` output (`<out>/`)

`analysis.json` `{ schema, source, duration, fps, width, height, cuts:[t…], shots:[{start,end,len}], shot_length:{min,median,max}, cuts_per_10s, palette:[{hex,share}] (k-means-free: from downscaled frames, top 6 by frequency), motion_energy:[per-second mean frame diff] }`, `frames/` (one PNG every 0.5 s, 480 px wide), `contact-sheet.png`, `GRAMMAR.md` (human-readable summary; every number marked measured). URL input is accepted only if `yt-dlp` is on PATH; otherwise exit 2 with a clear message. Reference content is never copied into a brand, only its grammar.

## 6. `music`

The user is never asked to supply music; the tool finds or makes it. `create-video-engine music --mood "<words>" --duration <seconds> --out <video-project-dir> [--bpm <n>] [--offline] [--json]` (`--duration` 3–3600, `--bpm` 40–200; bad usage exits 64, missing ffmpeg/ffprobe exits 2).

Output: `<dir>/assets/music/track.wav` (44.1 kHz 16-bit stereo, exactly `--duration` ±0.05 s, 0.4 s fade-in, 1.5 s fade-out, made with ffmpeg; looped if the source is shorter) and one line appended to `<dir>/CREDITS.md` (title, creator, licence, source URL, attribution; also for the generated route: "generated by create-video-engine, no licence restrictions"). `--json` prints `{ ok, route: "openverse"|"generated", file, duration, bpm (null for openverse), credit: { title, creator, licence, source, attribution }, candidates_considered }` (`candidates_considered` = results Openverse returned, before filtering).

Route 1, Openverse (skipped with `--offline`; any network or download failure silently falls through to route 2, the command still succeeds): anonymous `GET https://api.openverse.org/v1/audio/?q=<mood>&license=cc0,by&category=music&page_size=20`, User-Agent `create-video-engine`, 10 s timeout; nothing but the mood words is sent. A multi-word phrase often matches nothing, so up to three single words are tried afterwards. Accepted: licence `cc0` or `by` only; filetype mp3/mp32/ogg/oga/wav/flac (Jamendo reports `mp32`); duration ≥ min(`--duration`, 30 s); https URL on jamendo.com, freesound.org or wikimedia.org (and subdomains), also after redirects; known size ≤ 25 MB. Ranked cc0 first, then mood words in title/tags, then closeness to the target length. The download goes to a temp file, is size-capped, probed with ffprobe, and only ever passed to ffmpeg/ffprobe as input. For CC BY the credit line carries the `attribution` text Openverse returns (legal requirement).

Route 2, generated: deterministic (seeded from mood + duration) pure-JS pad plus sparse pluck over a four-chord progression; mood words choose mode and tempo (calm/warm/quiet: major 70–85 BPM; energetic: 100–118; serious/dark: minor), normalised to about −16 LUFS with one measured gain correction. Inoffensive, not impressive.
