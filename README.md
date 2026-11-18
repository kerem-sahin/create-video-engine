# create-video-engine

> Pre-release. Interfaces may change.

Sets up a personal video studio on top of [HeyGen HyperFrames](https://github.com/heygen-com/hyperframes). You describe a brand, your agent learns its taste, makes videos in HTML, and checks every render before handing it over.

## Requirements

Node 22 or newer, `ffmpeg` and `ffprobe` (8.x recommended). Chrome is needed by HyperFrames for rendering.

## Install and use

```
npx create-video-engine init my-studio
cd my-studio
```

Open the folder in your agent (Claude Code, Codex, ...) and say: "set up my first brand".

## Commands

- `doctor [--json]`: check the environment (inside a studio it also runs the pinned HyperFrames doctor).
- `init <dir> [--no-install] [--json]`: create a studio and install the pinned HyperFrames (0.9.67) locally.
- `verify <project> [--mp4 <file>] [--json] [--no-hf-check]`: verify a video project and its render.
- `refs <video-file> --out <dir> [--json]`: analyse a reference video into grammar notes.

Exit codes: 0 ok, 1 checks found errors, 2 could not run, 64 bad usage.

No telemetry. No runtime dependencies.
