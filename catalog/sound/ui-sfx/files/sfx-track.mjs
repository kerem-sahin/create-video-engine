#!/usr/bin/env node
// Builds one quiet sound-effects track (WAV) from a list of moments: a tap, a toast, and typing
// with one key sound per character. The composition plays it as a root <audio> at 0.
//
//   node parts/ui-sfx/sfx-track.mjs <dir>/sfx.json --out <dir>/assets/sfx.wav [--peak -4]
//
// sfx.json:
//   { "duration": 28.7,
//     "events": [
//       { "t": 1.20, "sound": "tap" },
//       { "t": 3.00, "type": "Ayşe Demir", "cps": 12, "enter": true },
//       { "t": 6.40, "sound": "notify", "gain": -2 } ] }
//
// Sounds: key (a random one of the key-* files), enter, tap, tick, pop, notify, whoosh.
// "type" puts a key sound on every character from t at cps characters per second (default 12),
// spaces included, with small timing and level changes so it never sounds like a machine.
// "gain" is in dB on top of the sound's own level. The whole track is then scaled so its peak
// sits at --peak dBFS (default -4: measured through a HyperFrames render, short effects come out
// about the same, so the video lands near -4 dBTP, inside verify's -6..-1 for effects-only sound).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SOUNDS = join(here, 'sounds');
const LEVEL = { key: -12, enter: -8, tap: -6, tick: -10, pop: -8, notify: -9, whoosh: -12 };

function die(msg, code = 1) { console.error(msg); process.exit(code); }

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const input = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const out = opt('--out');
const peak = Number(opt('--peak', '-4'));
if (!input || !out) die('usage: sfx-track.mjs <sfx.json> --out <file.wav> [--peak -4]', 64);
if (!Number.isFinite(peak) || peak > -1) die('--peak must be a number at or below -1 (dBFS)', 64);

let spec;
try { spec = JSON.parse(readFileSync(input, 'utf8')); } catch (e) { die(`cannot read ${input}: ${e.message}`); }
const duration = Number(spec.duration);
if (!(duration > 0)) die('sfx.json needs "duration" (the video length in seconds)');
if (!Array.isArray(spec.events) || !spec.events.length) die('sfx.json needs a non-empty "events" list');

const keyFiles = readdirSync(SOUNDS).filter((f) => /^key-\d+\.wav$/.test(f)).sort();
const fileFor = (s) => (s === 'key' ? null : join(SOUNDS, `${s}.wav`));

// deterministic jitter, so the same sfx.json always gives the same track
let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

const hits = []; // { t, file, gain }
let lastKey = -1;
spec.events.forEach((ev, n) => {
  const where = `events[${n}]`;
  const t = Number(ev.t);
  if (!Number.isFinite(t) || t < 0 || t >= duration) die(`${where}: "t" must be a time inside the video (0..${duration})`);
  const extra = Number(ev.gain ?? 0);
  if (!Number.isFinite(extra)) die(`${where}: "gain" must be a number (dB)`);
  if (typeof ev.type === 'string') {
    const cps = Number(ev.cps ?? 12);
    if (!(cps > 0 && cps <= 30)) die(`${where}: "cps" must be between 0 and 30 characters per second`);
    const chars = [...ev.type];
    chars.forEach((ch, i) => {
      let k; do { k = Math.floor(rnd() * keyFiles.length); } while (keyFiles.length > 1 && k === lastKey);
      lastKey = k;
      const at = t + i / cps + (i ? (rnd() - 0.5) * 0.35 / cps : 0);
      hits.push({ t: at, file: join(SOUNDS, keyFiles[k]), gain: LEVEL.key + extra + (ch === ' ' ? -2 : 0) + (rnd() - 0.5) * 3 });
    });
    if (ev.enter) hits.push({ t: t + chars.length / cps + 0.12, file: fileFor('enter'), gain: LEVEL.enter + extra });
    return;
  }
  const s = ev.sound;
  if (!(s in LEVEL)) die(`${where}: "sound" must be one of ${Object.keys(LEVEL).join(', ')} (or use "type")`);
  const file = s === 'key' ? join(SOUNDS, keyFiles[Math.floor(rnd() * keyFiles.length)]) : fileFor(s);
  hits.push({ t, file, gain: LEVEL[s] + extra });
});
const late = hits.filter((h) => h.t >= duration - 0.02);
if (late.length) die(`${late.length} sound(s) would start after the video ends: shorten the typed text, raise "cps" or start it earlier`);
for (const h of hits) if (!existsSync(h.file)) die(`missing sound file ${h.file}`);

// mix: one input per distinct file, split as often as it is used, delayed and mixed without normalising
const files = [...new Set(hits.map((h) => h.file))];
const uses = files.map((f) => hits.filter((h) => h.file === f));
const graph = [];
const labels = [];
uses.forEach((list, i) => {
  const outs = list.map((_, j) => `s${i}_${j}`);
  graph.push(`[${i}:a]aformat=sample_rates=48000:channel_layouts=mono,asplit=${list.length}${outs.map((o) => `[${o}]`).join('')}`);
  list.forEach((h, j) => {
    const ms = Math.max(0, Math.round(h.t * 1000));
    graph.push(`[${outs[j]}]volume=${h.gain.toFixed(2)}dB,adelay=${ms}:all=1[d${i}_${j}]`);
    labels.push(`[d${i}_${j}]`);
  });
});
graph.push(`${labels.join('')}amix=inputs=${labels.length}:normalize=0:duration=longest,apad=whole_dur=${duration},atrim=0:${duration},aformat=channel_layouts=stereo[mix]`);

mkdirSync(dirname(resolve(out)), { recursive: true });
const tmp = `${out}.tmp.wav`;
const ff = (a) => execFileSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...a], { maxBuffer: 1 << 26 });
ff([...files.flatMap((f) => ['-i', f]), '-filter_complex', graph.join(';'), '-map', '[mix]', '-ar', '48000', '-c:a', 'pcm_s16le', tmp]);
const vd = spawnSync('ffmpeg', ['-hide_banner', '-i', tmp, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
const maxDb = Number(/max_volume: (-?[\d.]+) dB/.exec(vd.stderr ?? '')?.[1]);
if (!Number.isFinite(maxDb)) die('could not measure the mixed track');
const g = peak - maxDb;
ff(['-i', tmp, '-af', `volume=${g.toFixed(2)}dB`, '-c:a', 'pcm_s16le', out]);
rmSync(tmp, { force: true });

const kinds = {};
for (const h of hits) { const k = h.file.includes('/key-') ? 'key' : h.file.split('/').pop().replace('.wav', ''); kinds[k] = (kinds[k] ?? 0) + 1; }
console.log(`wrote ${out}: ${duration} s, ${hits.length} sounds (${Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join(', ')}), peak ${peak} dBFS`);
console.log(`in index.html: <audio id="sfx" src="${out.split('/').slice(-2).join('/')}" data-start="0" data-duration="${duration}" data-track-index="9" data-volume="1"></audio>`);
