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
│   ├── refs/index.mjs      export async function runRefs(argv)  → exit code
│   ├── crop/index.mjs      export async function runCrop(argv)  → exit code
│   └── catalog/index.mjs   export async function runCatalog(argv) → exit code
├── catalog/                parts catalog: catalog/<kind>/<id>/part.json (see catalog/README.md)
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
| `music --score <cues.json> --out <video-project-dir> [--json]` (or `--mood … --duration …` for a bed without cues) | score music to the edit's beat grid (§6) |
| `crop <image> --out <file.png> [--auto] [--rect x,y,w,h] [--status-bar] [--json]` | crop a store screenshot to the real app screen (no caption, no device frame); `--auto` exits 1 when no confident rectangle is found, and leaves an already full-bleed image unchanged |
| `catalog check [--dir <d>] [--json]` · `catalog list` | validate the parts cards (exit 1 on invalid cards) · print id, kind, title |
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

Music is **scored with the edit**, not laid under it. A video's music is composed from its timing: a tempo is chosen first, every scene cut lands on a beat, and the sound cues are notes in the music's key on the same grid, through one shared reverb. The user is never asked to supply music.

```
create-video-engine music --score <cues.json> --out <video-project-dir> [--json]
create-video-engine music --mood "<words>" --duration <seconds> --out <video-project-dir> [--bpm <n>] [--source openverse] [--offline] [--json]
```

Bad usage (unreadable or invalid cues.json, `--duration` outside 3–3600, `--bpm` outside 40–200, `--score` with `--source`) exits 64; missing ffmpeg/ffprobe exits 2. Output for every route: `<dir>/assets/music/track.wav` (44.1 kHz 16-bit stereo, exactly the duration ±1 sample) and one line appended to `<dir>/CREDITS.md`.

### Scored route (`--score`)

`cues.json`:
```json
{ "duration": 20.0, "bpm": 84, "beats_per_bar": 4, "key": "G", "mode": "major", "palette": "nylon", "energy": 0.4, "seed": 11,
  "cues": [ {"beat": 6, "kind": "cut"}, {"beat": 2, "kind": "highlight"}, {"beat": 18.5, "kind": "impact"},
            {"beat": 12, "kind": "type", "beats": 2}, {"beat": 22.5, "kind": "tick"}, {"beat": 25, "kind": "end"} ] }
```
`duration` 3–3600 s (required; `--duration` is used only if the file has none), `bpm` 40–200, `beats_per_bar` 2–12 (default 4), `key` C…B with `#` or `b`, `mode` major|minor, `palette` nylon|felt-piano|marimba|kalimba|soft-synth, `energy` 0–1, `seed` integer. Missing key/mode/palette/energy/bpm are derived from `--mood` (calm/quiet/warm: major, 70–85 BPM; serious/dark: minor; playful: marimba or kalimba; energetic: 0.7, 100–118 BPM), otherwise G major, nylon, 0.35. A cue's `beat` is a number ≥ 0 and must fall before `duration`; the sound lands exactly at `beat × 60 / bpm` seconds.

Palettes: `nylon` Karplus-Strong pluck; `felt-piano` sine + 2–3 partials, soft hammer attack, felt decay; `marimba` sine + 4th partial, fast decay; `kalimba` sine + inharmonic partial, short; `soft-synth` two detuned saws, one-pole low-pass, slow attack.

Energy: below 0.2 a pad and sparse plucks, no drums; 0.2–0.6 adds bass, felt kick on 1 and 3, brushes, an eighth-note arpeggio and a sparse pentatonic melody; above 0.6 the arpeggio runs on every eighth, kick on every beat, brighter plucks. Drums and arpeggio stop at an `end` cue.

Harmony: one chord per bar, a progression picked by seed from five per mode (major I–vi–IV–V, I–V–vi–IV, I–iii–IV–V, vi–IV–I–V, I–IV–vi–V; minor i–VI–III–VII, i–iv–VII–III, i–VII–VI–VII, i–iv–VI–v, VI–VII–i–v; 7th and 6th chords). The last bar, and every bar from an `end` cue on, is the tonic chord.

Cue kinds, all pitched to the chord sounding at that beat: `cut` soft bell on a chord tone an octave up; `highlight` short high tick; `impact` one gentle felt thump plus a low bell (never a bass boom); `confirm` two-note rising pair (second note half a beat later); `type` very soft muted plucks on 16ths for `beats` (default 1); `tick` single tick, consecutive ticks less than two beats apart rise through the chord; `end` long bell on the tonic.

Mix: one comb-filter reverb shared by bed and cues; cues about 4 dB above the bed; soft knee limiter (ceiling about −2 dBFS, true peak ≤ −1 dBTP); integrated loudness −16 LUFS measured with ffmpeg ebur128 and set with one gain (a second correction only if the limiter moved it); 30 ms fade-in, 1.2 s fade-out. Deterministic: the same file and seed give identical bytes. A 30 s score renders in about a second.

Outputs: `<dir>/assets/music/score.json` is the resolved score: `{ duration, bpm, beat_seconds, beats_per_bar, bar_seconds, key, mode, palette, energy, seed, progression (the four chords), bars (chord per bar), cues: [{ beat, kind, beats?, time (seconds), bar, chord }] }`; compare the video's cut times with `cues[].time`. CREDITS line: "scored by create-video-engine, no licence restrictions". `--json` prints `{ ok, route: "scored", file, duration, bpm, key, mode, palette, cues: n }`.

### Without `--score`

Default route `generated`: the same scorer with no cues, from `--mood`, `--duration` and `--bpm` (also writes `score.json`). `--json` prints `{ ok, route: "generated", file, duration, bpm, credit, candidates_considered: 0 }`. It is a bed only; use `--score` whenever the video has cuts.

`--source openverse` (no longer the default: a found track cannot follow the cuts; skipped with `--offline`; any network or download failure silently falls back to the generated route and the command still succeeds): anonymous `GET https://api.openverse.org/v1/audio/?q=<mood>&license=cc0,by&category=music&page_size=20`, User-Agent `create-video-engine`, 10 s timeout; nothing but the mood words is sent. A multi-word phrase often matches nothing, so up to three single words are tried afterwards. Accepted: licence `cc0` or `by` only; filetype mp3/mp32/ogg/oga/wav/flac; duration ≥ min(`--duration`, 30 s); https URL on jamendo.com, freesound.org or wikimedia.org (and subdomains), also after redirects; known size ≤ 25 MB. Ranked cc0 first, then mood words in title/tags, then closeness to the target length. The download goes to a temp file, is size-capped, probed with ffprobe, and only ever passed to ffmpeg/ffprobe as input; it is looped or trimmed to `--duration` (0.4 s fade-in, 1.5 s fade-out). For CC BY the credit line carries the `attribution` text Openverse returns (legal requirement). `--json` has `route: "openverse"`, `bpm: null`, `credit`, `candidates_considered` (results returned before filtering).
