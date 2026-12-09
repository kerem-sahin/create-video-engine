# Errors and fixes

When a message from `create-video-engine` or one of its parts carries a code like `[CVE-E-FFMPEG]`, the fix is under that code here. A code keeps its meaning across versions.

Something not listed, or the fix did not work? Run `npx create-video-engine doctor --report` inside your studio and paste its output into a [new issue](https://github.com/kerem-sahin/create-video-engine/issues/new/choose). The report hides your user name and home folder.

## CVE-E-NODE

**Node.js is older than 22.** The engine and HyperFrames need Node 22 or newer.

- Check: `node --version`.
- Fix: install the current LTS from [nodejs.org](https://nodejs.org) (or `brew install node` on a Mac), open a new terminal, run `npx create-video-engine doctor` again.

## CVE-E-FFMPEG

**ffmpeg or ffprobe is missing or does not run.** Every render, cut and check goes through them.

- Mac: `brew install ffmpeg` (needs [Homebrew](https://brew.sh)). Linux: your package manager (`sudo apt install ffmpeg`). Windows: not supported yet.
- Installed but still not found: open a new terminal so `PATH` is read again; `which ffmpeg` should print a path.
- "found but could not run": reinstall (`brew reinstall ffmpeg`).
- Version 8 is what the loudness numbers were measured with; another version works, `doctor` only warns.

## CVE-E-HF-MISSING

**HyperFrames is not installed in this studio.** `init --no-install`, or an `npm install` that did not finish.

- Fix: in the studio folder, `npm install`. Then `npx create-video-engine doctor`.

## CVE-E-HF-DOCTOR

**HyperFrames' own check gave no answer** (it crashed, or printed something that is not its usual report).

- Run `npx hyperframes doctor` in the studio folder and read what it says.
- Often a broken install: delete the studio's `node_modules` folder and run `npm install` again.

## CVE-E-CHROME

**The browser HyperFrames renders with is missing.** HyperFrames draws every frame in a headless Chrome.

- Fix: `npx hyperframes browser ensure` in the studio folder (finds Chrome or downloads the one HyperFrames uses; `--force` when an earlier download broke), then `doctor` again.
- Behind a company proxy or offline the download fails: try on another network.

## CVE-E-NPM-INSTALL

**npm install failed while creating the studio.** The studio's files are there; only the HyperFrames install is missing.

- The last lines of npm's error are printed above the code. Most often: no network, or a proxy (`npm config get proxy`), or a full disk.
- Fix the cause, then in the studio folder: `npm install`, and `npx create-video-engine doctor`.

## CVE-E-NO-STUDIO

**No studio here.** `add`, `remove` and `upgrade` work on a studio: a folder with `studio.json`, made by `init`.

- Fix: `cd` into your studio folder (or pass `--studio <folder>`). No studio yet: `npx create-video-engine init my-studio`.

## CVE-E-STUDIO-JSON

**studio.json cannot be read**: it is not valid JSON, usually after a hand edit.

- Fix: undo the last edit (`git diff studio.json` shows it, `git checkout studio.json` restores it). The message names the line JSON stopped at.

## CVE-E-MP4

**The video file is missing or cannot be read.** `verify --mp4` points at a file that is not there, or at a broken render.

- A path with spaces needs quotes: `--mp4 "renders/my video.mp4"`.
- A render that stopped half way leaves a short, broken file: render again, then verify.

## CVE-E-YTDLP

**A reference URL needs yt-dlp.** `refs` can analyse a local video file without it; a link needs [yt-dlp](https://github.com/yt-dlp/yt-dlp) to fetch it.

- Fix: `brew install yt-dlp`, or download the video yourself and pass the file.
- Only analyse videos you may watch; `refs` keeps grammar (cuts, timing, layout), never the content.

## CVE-W-HDR

**An HDR (iPhone) clip was converted without tone mapping.** A warning, not an error: the clip is usable, but faces and skin look pale and grey.

- On a Mac the `normalize` step tone-maps HDR with Apple's own converter. It needs Xcode or its command line tools (`xcode-select --install`) and macOS 15 or later.
- Not a Mac: record in SDR instead (iPhone: Settings → Camera → Formats → turn off HDR Video), or convert the clip on a Mac first.
- `--hdr matrix` gives this flat result on purpose; leave it out to get tone mapping back.

## Problems without a code

- **Render fails offline**: rendering loads GSAP and Google Fonts from the network. Connect and render again.
- **Captions stay on screen after their time in the render but not in snapshots**: a hand-written caption file without a hide at each group's end. `verify` names it (`subcomp-clips`); `build-captions` writes the hide for you.
- **`verify` exits 2**: something it needed could not run (a missing tool, an unreadable file); the report says which, often with one of the codes above.
