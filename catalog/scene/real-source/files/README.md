# real-source

Real code and real command output on screen. Nothing is typed by hand, so nothing can be wrong.

```
node parts/real-source/record.mjs <dir>/recordings/check.json --cwd <project> -- ./check "aaaa"
```

`record.mjs` runs the command and keeps what it printed, errors too. `--show "<command>"` shortens what the viewer sees; keep it true. It refuses output with a home path, an e-mail address or a key.

Write the video's `index.html` from a small `<dir>/build.mjs`:

```js
import { sources, css } from "<studio>/parts/real-source/source-scenes.mjs";
const s = sources(new URL(".", import.meta.url).pathname);
const rule = s.code({ id: "rule", file: "<project>/ContentQuality.swift", find: "Set(word).count == 1",
  marks: [{ text: "Set(word).count == 1", at: 22.6 }, { text: "word.count >= 4", at: 33 }] });
const run = s.terminal({ id: "run", recording: "recordings/check.json", at: 4, marks: [{ text: "not meaningful", at: 7, until: 9 }] });
// put rule.html / run.html in your scenes, rule.tl / run.tl in the timeline script (after `const tl = ...`), css in <style>
s.write();   // sources.json: lets verify know where the numbers on screen come from
```

- `find` picks the first shown line by its text; `lines` how many follow. The text must be on exactly one line: if the source changed, the build stops instead of showing the wrong line.
- `marks` frame exact text at composition seconds; the rest steps back. `until` releases it, else the next mark takes over. A mark is a thin frame by default; the brand decides: e.g. an underline that appears at once is `.src-box{inset:auto 0 -.1em;border-width:0 0 .08em;border-radius:0}` and `fade: 0.01`.
- `terminal` types the command, then the output appears. `done` is when it is all up: start reading time there. On frame 0 use `perChar: 0`: the command is already typed.
- Panel, size, colours and place are yours. Colours and fonts come from `assets/brand.css` (`frame-vars.mjs` in the `captions` part): `--c-ink --c-muted --c-accent --f-mono`, optional `--c-ok --c-error --c-warn --c-info`.
- An id is used once; a second use stops the build.
