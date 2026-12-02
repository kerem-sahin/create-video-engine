# ui-sfx

Quiet interface sounds for videos that show a product being used. Every sound needs something on screen that causes it.

1. While you build, write `<dir>/sfx.json` with the moments: the press mark landing on a control, each typed field, a toast arriving.

```json
{ "duration": 28.7,
  "events": [
    { "t": 1.20, "sound": "tap" },
    { "t": 3.00, "type": "Ayşe Demir", "cps": 12, "enter": true },
    { "t": 6.40, "sound": "notify" } ] }
```

   - `sound`: `tap` (a press), `key` (one key), `enter`, `tick` (a small toggle or check), `pop` (something appears), `notify` (a toast or success message), `whoosh` (a whole screen moving; use rarely).
   - `type`: the exact text that appears on screen, starting at `t`, at the same speed the composition types it (`cps`, characters per second). One key sound per character; `"enter": true` adds the enter key at the end.
   - `gain`: optional dB on top of the sound's own level.

2. `node parts/ui-sfx/sfx-track.mjs <dir>/sfx.json --out <dir>/assets/sfx.wav`

3. Add the line it prints to `index.html` (a root `<audio>` at 0), render and run verify. Effects-only sound is judged by its peak (-6 to -1 dBTP) and a short-term cap; if verify says it is too quiet or too loud, run step 2 with `--peak` one or two dB higher or lower.

Keep it a few kinds and quiet: the sound confirms what the eye sees, it does not perform. The product's own sound (its real bell or tick) wins over these.
